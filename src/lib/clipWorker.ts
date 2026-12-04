/// <reference lib="webworker" />
// IA visuelle de Nocturne : CLIP (ViT-B/32) exécuté sur l'appareil, dans un worker.
// Transforme une image en vecteur de 512 nombres : deux images qui se ressemblent
// (sujet, ambiance, lumière, composition) ont des vecteurs proches.
import {
  AutoProcessor,
  AutoTokenizer,
  CLIPTextModelWithProjection,
  CLIPVisionModelWithProjection,
  type PreTrainedTokenizer,
  RawImage,
  env,
  type Processor,
  type PreTrainedModel,
} from '@huggingface/transformers'

const MODEL = 'Xenova/clip-vit-base-patch32'

env.allowLocalModels = false
env.useBrowserCache = true

type Request =
  | { type: 'load'; id: number }
  | { type: 'embed'; id: number; images: Blob[] }
  | { type: 'text'; id: number; texts: string[] }

let forceWasm = false
let onGpu = false
let ready: Promise<{ processor: Processor; model: PreTrainedModel }> | null = null

function load(id: number) {
  if (!ready) {
    const files = new Map<string, { loaded: number; total: number }>()
    const progress_callback = (event: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (event.status !== 'progress' || !event.file) return
      files.set(event.file, { loaded: event.loaded ?? 0, total: event.total ?? 0 })
      let loaded = 0
      let total = 0
      for (const value of files.values()) {
        loaded += value.loaded
        total += value.total
      }
      self.postMessage({ type: 'progress', id, loaded, total })
    }
    ready = (async () => {
      const processor = await AutoProcessor.from_pretrained(MODEL, { progress_callback })
      // WebGPU (iPad récent, Chrome) : bien plus rapide. Sinon WebAssembly quantifié.
      const gpu = (
        self.navigator as Navigator & {
          gpu?: { requestAdapter: () => Promise<{ features: Set<string> } | null> }
        }
      ).gpu
      if (gpu && !forceWasm) {
        try {
          const adapter = await gpu.requestAdapter()
          if (adapter?.features.has('shader-f16')) {
            const model = await CLIPVisionModelWithProjection.from_pretrained(MODEL, {
              dtype: 'q4f16',
              device: 'webgpu',
              progress_callback,
            })
            onGpu = true
            return { processor, model }
          }
        } catch {
          // Repli WebAssembly ci-dessous.
        }
      }
      const model = await CLIPVisionModelWithProjection.from_pretrained(MODEL, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback,
      })
      return { processor, model }
    })()
    ready.catch(() => {
      ready = null
    })
  }
  return ready
}

// Encodeur texte : chargé seulement quand l'utilisateur donne des mots,
// pour que l'IA comprenne exactement ce qu'il cherche (« site web moderne »…).
let textReady: Promise<{ tokenizer: PreTrainedTokenizer; model: PreTrainedModel }> | null = null

function loadText(id: number) {
  if (!textReady) {
    const progress_callback = (event: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (event.status !== 'progress' || !event.file) return
      self.postMessage({ type: 'progress', id, loaded: event.loaded ?? 0, total: event.total ?? 0 })
    }
    textReady = (async () => {
      const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { progress_callback })
      const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, {
        dtype: 'q8',
        device: 'wasm',
        progress_callback,
      })
      return { tokenizer, model }
    })()
    textReady.catch(() => {
      textReady = null
    })
  }
  return textReady
}

function normalizeRows(data: Float32Array, rows: number, dim: number): Float32Array[] {
  const out: Float32Array[] = []
  for (let row = 0; row < rows; row++) {
    const slice = data.subarray(row * dim, (row + 1) * dim)
    let norm = 0
    for (let k = 0; k < dim; k++) norm += slice[k] * slice[k]
    norm = Math.sqrt(norm) || 1
    out.push(Float32Array.from(slice, (value) => value / norm))
  }
  return out
}

async function embedTexts(id: number, texts: string[]): Promise<Float32Array[]> {
  const { tokenizer, model } = await loadText(id)
  const inputs = tokenizer(texts, { padding: true, truncation: true })
  const { text_embeds } = await model(inputs)
  return normalizeRows(text_embeds.data as Float32Array, texts.length, text_embeds.dims[1] as number)
}

let chain: Promise<unknown> = Promise.resolve()

// Une seule inférence à la fois : la session ONNX n'est pas réentrante.
function embed(images: Blob[]): Promise<(Float32Array | null)[]> {
  const next = chain.then(async () => {
    try {
      return await embedNow(images)
    } catch (error) {
      if (!onGpu) throw error
      // WebGPU a échoué en cours de route : on bascule sur WebAssembly.
      forceWasm = true
      onGpu = false
      ready = null
      return embedNow(images)
    }
  })
  chain = next.catch(() => {})
  return next
}

async function embedNow(images: Blob[]): Promise<(Float32Array | null)[]> {
  const { processor, model } = await load(0)
  const decoded = await Promise.all(
    images.map((blob) => RawImage.fromBlob(blob).catch(() => null)),
  )
  const valid = decoded.filter((image): image is RawImage => Boolean(image))
  const vectors: Float32Array[] = []
  if (valid.length) {
    const inputs = await processor(valid)
    const { image_embeds } = await model(inputs)
    const data = image_embeds.data as Float32Array
    const dim = image_embeds.dims[1] as number
    for (let row = 0; row < valid.length; row++) {
      const slice = data.subarray(row * dim, (row + 1) * dim)
      let norm = 0
      for (let k = 0; k < dim; k++) norm += slice[k] * slice[k]
      norm = Math.sqrt(norm) || 1
      vectors.push(Float32Array.from(slice, (value) => value / norm))
    }
  }
  let cursor = 0
  return decoded.map((image) => (image ? vectors[cursor++] : null))
}

self.onmessage = async (event: MessageEvent<Request>) => {
  const request = event.data
  try {
    if (request.type === 'load') {
      await load(request.id)
      self.postMessage({ type: 'done', id: request.id })
    } else if (request.type === 'text') {
      const vectors = await embedTexts(request.id, request.texts)
      self.postMessage({ type: 'done', id: request.id, vectors })
    } else {
      const vectors = await embed(request.images)
      self.postMessage({ type: 'done', id: request.id, vectors })
    }
  } catch (error) {
    self.postMessage({ type: 'error', id: request.id, message: (error as Error).message })
  }
}
