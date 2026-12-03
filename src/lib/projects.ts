import {
  PROJECTS,
  PROJECT_CATEGORIES,
  type Project,
  type ProjectCategory,
} from '../data/projects'
import { normalize } from './utils'

export const PROJECTS_CACHE_KEY = 'nocturne.projects.v2'
export const PROJECTS_OVERRIDES_KEY = 'nocturne.projectCategories.v1'
export const PROJECTS_SYNCED_KEY = 'nocturne.projectsSyncedAt.v1'
const SYNC_TTL = 60_000

export type CategoryOverrides = Record<string, ProjectCategory>

export interface GithubRepo {
  name: string
  description: string | null
  homepage: string | null
  html_url: string
  language: string | null
  topics: string[]
  updated_at: string
  created_at: string
  private: boolean
  archived: boolean
  fork: boolean
}

interface CachePayload {
  projects: Project[]
  pages: Record<string, string>
  syncedAt: string
}

const KNOWN_BY_ID = new Map(PROJECTS.map((project) => [project.id, project]))

const ACCENTS: Record<ProjectCategory, string[]> = {
  Jeux: ['#7B5D3C', '#8A5138', '#6D5945', '#5F6047'],
  Pédagogie: ['#9B6D3F', '#8A6440', '#76563F', '#8B6A45'],
  Outils: ['#4F4A40', '#5A4A42', '#4E4E45', '#51463C'],
  Explorations: ['#5C6656', '#7C6742', '#6D5F4E', '#59554A'],
}

const CATEGORY_LABEL: Record<ProjectCategory, string> = {
  Jeux: 'Un jeu à ouvrir dans le navigateur.',
  Pédagogie: 'Une expérience pédagogique interactive.',
  Outils: 'Un outil pensé pour le quotidien.',
  Explorations: 'Une exploration visuelle à parcourir.',
}

const KEYWORDS: Record<ProjectCategory, string[]> = {
  Jeux: [
    'jeu',
    'jeux',
    'game',
    'gaming',
    'arcade',
    'runner',
    'tower defense',
    'tour',
    'puzzle',
    'survie',
    'survival',
    'bunker',
    'cluedo',
    'loup-garou',
    'werewolf',
    'enigme',
    'labyrinthe',
    'simulateur',
    'simulation',
    'vol libre',
    'course',
    'metro',
    'city-builder',
    'construction',
    'base spatiale',
    'aventure',
    'donjon',
    'defense',
    'defense-robots',
    'salle de jeux',
  ],
  Pédagogie: [
    'pedagog',
    'ecole',
    'école',
    'classe',
    'eleve',
    'élève',
    'cours',
    'lecon',
    'leçon',
    'professeur',
    'lycee',
    'lycée',
    'college',
    'collège',
    '6e',
    '5e',
    '4e',
    '3e',
    'seconde',
    'troisieme',
    'troisième',
    'histoire',
    'geographie',
    'géographie',
    'emc',
    'education',
    'éducation',
    'revision',
    'révision',
    'seance',
    'séance',
    'enquete',
    'enquête',
    'apprentissage',
    'scolaire',
    'ecoledirecte',
    'kleo',
    'historia',
    'regie',
    'régie',
  ],
  Outils: [
    'outil',
    'tool',
    'hub',
    'dashboard',
    'launcher',
    'lanceur',
    'raccourci',
    'export',
    'remote',
    'flow',
    'android',
    'apk',
    'alarme',
    'reveil',
    'réveil',
    'gestion',
    'productivite',
    'productivité',
    'configuration',
    'assistant',
    'generateur',
    'générateur',
    'editeur',
    'éditeur',
    'openchamber',
    'whisperflow',
    'nexus',
    'mes-apps',
  ],
  Explorations: [
    'voyage',
    'carte',
    'map',
    'explore',
    'exploration',
    'decouverte',
    'découverte',
    'monde',
    'paysage',
    'photo',
    'geo',
    'géo',
    'lumina',
    'sky',
    'vision',
    'aurore',
    'etoile',
    'étoile',
    'nuit',
    'lumiere',
    'lumière',
    'promenade',
    'flâner',
    'flaner',
    'urbain',
  ],
}

function hash(value: string): number {
  let result = 0
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0
  }
  return result
}

export function prettifyRepoName(name: string): string {
  const special: Record<string, string> = {
    'nightdrive-dj-station': 'Nightdrive',
    'reveil-ecoledirecte-android': 'Réveil EcoleDirecte',
    'openchamber-voyage': 'OpenChamber Voyage',
    'openchamber-export': 'OpenChamber Export',
    'whisperflow-remote': 'WhisperFlow Remote',
    'whisperflow-android': 'WhisperFlow Android',
    'nexus-personal-hub': 'Nexus',
    'mes-apps': 'Mes Apps',
    'geo-carte': 'Géo Carte',
    'photo-map': 'Photo Map',
    'seconde-plateforme': 'Seconde — Délégués',
    'enquete-cites-grecques': 'Sur la piste de Théodoros',
    'enquete-regimes-totalitaires': 'Régimes totalitaires',
    'mystere-en-egypte': 'Mystère en Égypte',
    'base-spatiale': 'Base Spatiale',
    'le-dernier-bunker': 'Le Dernier Bunker',
    'salle-de-jeux': 'Salle de Jeux',
    'mecanique-9': 'Mécanique 9',
    'defense-robots': 'Défense Robots',
    'metro-rush': 'Métro Rush',
    'loup-garou': 'Loup-Garou',
    'vol-libre': 'Vol Libre',
    'historia-studio': 'Historia Studio',
    'reveil-ecoledirecte': 'Réveil EcoleDirecte',
  }
  if (special[name]) return special[name]
  return name
    .replace(/[-_]+/g, ' ')
    .split(' ')
    .filter(Boolean)
    .map((word) => (word.length <= 2 ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ')
}

export function inferCategory(
  fields: {
    id: string
    title: string
    description: string
    topics: string[]
    language?: string
  },
  hint?: ProjectCategory,
): ProjectCategory {
  const text = normalize(
    [fields.id, fields.title, fields.description, ...fields.topics, fields.language ?? ''].join(' '),
  )
  let best: ProjectCategory = hint ?? 'Explorations'
  let bestScore = 0

  for (const category of PROJECT_CATEGORIES) {
    let score = 0
    for (const keyword of KEYWORDS[category]) {
      if (text.includes(normalize(keyword))) score += keyword.includes(' ') ? 3 : 1.5
    }
    if (hint === category) score += 2.2
    if (score > bestScore) {
      bestScore = score
      best = category
    }
  }

  return best
}

export function accentFor(id: string, category: ProjectCategory): string {
  const palette = ACCENTS[category]
  return palette[hash(id) % palette.length]
}

export function applyCategoryOverrides(
  projects: Project[],
  overrides: CategoryOverrides,
): Project[] {
  return projects.map((project) =>
    overrides[project.id]
      ? { ...project, category: overrides[project.id], autoCategory: project.autoCategory ?? project.category }
      : { ...project, autoCategory: project.autoCategory ?? project.category },
  )
}

export function loadCachedProjects(): { projects: Project[]; syncedAt: string; pages: Record<string, string> } | null {
  try {
    const raw = localStorage.getItem(PROJECTS_CACHE_KEY)
    if (!raw) return null
    const payload = JSON.parse(raw) as CachePayload
    if (!Array.isArray(payload.projects) || !payload.projects.length) return null
    const projects = payload.projects.map((project) => {
      const known = KNOWN_BY_ID.get(project.id)
      if (!known) return project
      return {
        ...project,
        title: known.title,
        tagline: known.tagline,
        description: known.description,
        accent: known.accent,
        pattern: known.pattern,
        image: known.image ?? project.image,
        topics: project.topics?.length ? project.topics : known.topics,
        category: project.autoCategory ?? project.category,
      }
    })
    return {
      projects,
      syncedAt: payload.syncedAt,
      pages: payload.pages ?? {},
    }
  } catch {
    return null
  }
}

export function saveCachedProjects(projects: Project[], pages: Record<string, string>): string {
  const syncedAt = new Date().toISOString()
  try {
    localStorage.setItem(
      PROJECTS_CACHE_KEY,
      JSON.stringify({ projects, pages, syncedAt } satisfies CachePayload),
    )
  } catch {
    // Le cache est un confort : l’application continue avec les données en mémoire.
  }
  return syncedAt
}

export function loadCategoryOverrides(): CategoryOverrides {
  try {
    const raw = localStorage.getItem(PROJECTS_OVERRIDES_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, string>
    const clean: CategoryOverrides = {}
    for (const [id, value] of Object.entries(parsed)) {
      if (PROJECT_CATEGORIES.includes(value as ProjectCategory)) {
        clean[id] = value as ProjectCategory
      }
    }
    return clean
  } catch {
    return {}
  }
}

export function saveCategoryOverrides(overrides: CategoryOverrides): void {
  try {
    localStorage.setItem(PROJECTS_OVERRIDES_KEY, JSON.stringify(overrides))
  } catch {
    // Ignore les limitations de stockage.
  }
}

export function shouldSync(syncedAt?: string | null): boolean {
  if (!syncedAt) return true
  return Date.now() - new Date(syncedAt).getTime() > SYNC_TTL
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
    },
  })
  if (!response.ok) {
    const error = new Error(`GitHub ${response.status}`)
    ;(error as Error & { status?: number }).status = response.status
    throw error
  }
  return (await response.json()) as T
}

async function fetchUserRepos(): Promise<GithubRepo[]> {
  return fetchJson<GithubRepo[]>(
    'https://api.github.com/users/louskyfly/repos?per_page=100&sort=updated&type=owner',
  )
}

const PAGES_MISS_KEY = 'nocturne.pagesMissing.v1'
const PAGES_MISS_TTL = 24 * 60 * 60 * 1000

function loadPagesMisses(): Record<string, string> {
  try {
    const raw = localStorage.getItem(PAGES_MISS_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as Record<string, string>
    const now = Date.now()
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([, date]) => now - new Date(date).getTime() < PAGES_MISS_TTL,
      ),
    )
  } catch {
    return {}
  }
}

function markPagesMissing(name: string): void {
  try {
    const misses = loadPagesMisses()
    misses[name] = new Date().toISOString()
    localStorage.setItem(PAGES_MISS_KEY, JSON.stringify(misses))
  } catch {
    // Cache facultatif.
  }
}

async function fetchPagesUrl(name: string): Promise<string | null> {
  try {
    const page = await fetchJson<{ html_url?: string }>(
      `https://api.github.com/repos/louskyfly/${name}/pages`,
    )
    return page.html_url ?? null
  } catch (caught) {
    if ((caught as Error & { status?: number }).status === 404) {
      markPagesMissing(name)
    }
    return null
  }
}

function isDeploymentUrl(url?: string | null): boolean {
  if (!url) return false
  return !/^https?:\/\/(www\.)?github\.com\/louskyfly\//i.test(url)
}

export async function syncGithubProjects(
  knownPages: Record<string, string>,
  onPagesDiscovered?: (pages: Record<string, string>) => void,
): Promise<{ projects: Project[]; pages: Record<string, string> }> {
  const repos = await fetchUserRepos()
  const pages = { ...knownPages }
  const misses = loadPagesMisses()
  const apiNames = new Set(repos.map((repo) => repo.name))
  let pageBudget = 6

  const newRepos = repos.filter(
    (repo) =>
      !repo.fork &&
      !KNOWN_BY_ID.has(repo.name) &&
      !misses[repo.name] &&
      !isDeploymentUrl(repo.homepage) &&
      !isDeploymentUrl(pages[repo.name]),
  )

  for (const repo of newRepos) {
    if (pageBudget <= 0) break
    pageBudget -= 1
    const url = await fetchPagesUrl(repo.name)
    if (url) {
      pages[repo.name] = url
      onPagesDiscovered?.(pages)
    }
  }

  const merged: Project[] = []
  const orderedRepos = [...repos].sort((a, b) => {
    const aIndex = PROJECTS.findIndex((project) => project.id === a.name)
    const bIndex = PROJECTS.findIndex((project) => project.id === b.name)
    if (aIndex !== -1 && bIndex !== -1) return aIndex - bIndex
    if (aIndex !== -1) return 1
    if (bIndex !== -1) return -1
    return b.updated_at.localeCompare(a.updated_at)
  })

  for (const repo of orderedRepos) {
    const known = KNOWN_BY_ID.get(repo.name)
    const url = repo.homepage || pages[repo.name] || known?.url
    if (!isDeploymentUrl(url)) continue
    const title = known?.title ?? prettifyRepoName(repo.name)
    const description =
      known?.description ||
      repo.description?.trim() ||
      CATEGORY_LABEL[inferCategory({ id: repo.name, title, description: repo.description ?? '', topics: repo.topics }, known?.category)]
    const baseProject: Project = {
      id: repo.name,
      title,
      tagline: known?.tagline ?? CATEGORY_LABEL[inferCategory({ id: repo.name, title, description, topics: repo.topics }, known?.category)],
      description,
      category: known?.category ?? 'Explorations',
      accent: known?.accent ?? accentFor(repo.name, known?.category ?? 'Explorations'),
      url: url!,
      repo: repo.html_url,
      language: repo.language ?? known?.language ?? 'Web',
      topics: (repo.topics?.length ? repo.topics : known?.topics ?? []).slice(0, 4),
      updatedAt: repo.updated_at.slice(0, 10),
      year: repo.updated_at.slice(0, 4),
      private: repo.private,
      pattern: known?.pattern ?? hash(repo.name) % 4,
      image: known?.image,
      archived: repo.archived,
    }
    const autoCategory = inferCategory(baseProject, known?.category)
    merged.push({
      ...baseProject,
      category: autoCategory,
      autoCategory,
      accent: known?.accent ?? accentFor(repo.name, autoCategory),
      tagline:
        known?.tagline ??
        (baseProject.description ? CATEGORY_LABEL[autoCategory] : CATEGORY_LABEL[autoCategory]),
    })
  }

  // Les dépôts privés ne sont pas visibles par l’API publique :
  // on conserve les projets privés déjà connus (leur déploiement est public).
  for (const project of PROJECTS) {
    if (project.private && !apiNames.has(project.id)) {
      merged.push({
        ...project,
        autoCategory: project.autoCategory ?? project.category,
      })
    }
  }

  return { projects: merged, pages }
}

export function staticProjects(): Project[] {
  return PROJECTS.map((project) => ({
    ...project,
    autoCategory: project.autoCategory ?? project.category,
  }))
}
