// Précalcule les embeddings texte CLIP du vocabulaire visuel (scripts/concepts.mjs).
// Sortie : public/ai/concepts.json (libellés) + public/ai/concepts.bin (Float32, normalisés).
import { AutoTokenizer, CLIPTextModelWithProjection } from '@huggingface/transformers'
import { mkdirSync, writeFileSync } from 'node:fs'
import { CATEGORIES } from './concepts.mjs'

const MODEL = 'Xenova/clip-vit-base-patch32'
const tokenizer = await AutoTokenizer.from_pretrained(MODEL)
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { dtype: 'fp32' })

const concepts = []
for (const [category, { prompt, items }] of Object.entries(CATEGORIES)) {
  for (const [fr, en, custom] of items) concepts.push({ category, fr, en, prompt: custom ?? prompt(en) })
}
const dim = 512
const out = new Float32Array(concepts.length * dim)
const batch = 32
for (let start = 0; start < concepts.length; start += batch) {
  const slice = concepts.slice(start, start + batch)
  const inputs = tokenizer(slice.map((c) => c.prompt), { padding: true, truncation: true })
  const { text_embeds } = await model(inputs)
  const data = text_embeds.data
  slice.forEach((_, row) => {
    let norm = 0
    for (let k = 0; k < dim; k++) norm += data[row * dim + k] ** 2
    norm = Math.sqrt(norm) || 1
    for (let k = 0; k < dim; k++) out[(start + row) * dim + k] = data[row * dim + k] / norm
  })
}
mkdirSync('public/ai', { recursive: true })
writeFileSync('public/ai/concepts.bin', Buffer.from(out.buffer))
writeFileSync(
  'public/ai/concepts.json',
  JSON.stringify({ model: MODEL, dim, concepts: concepts.map(({ category, fr, en }) => ({ category, fr, en })) }),
)
console.log(`${concepts.length} concepts → public/ai/concepts.bin`)
