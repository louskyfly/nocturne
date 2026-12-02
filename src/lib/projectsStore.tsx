import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Project, ProjectCategory } from '../data/projects'
import {
  applyCategoryOverrides,
  loadCachedProjects,
  loadCategoryOverrides,
  saveCachedProjects,
  saveCategoryOverrides,
  shouldSync,
  staticProjects,
  syncGithubProjects,
  type CategoryOverrides,
} from './projects'
import { PROJECTS_SYNCED_AT } from '../data/projects'

interface ProjectLibraryValue {
  projects: Project[]
  overrides: CategoryOverrides
  syncing: boolean
  lastSynced: string
  error: string | null
  sync: (options?: { force?: boolean }) => Promise<void>
  setCategory: (id: string, category: ProjectCategory | null) => void
  resetAllCategories: () => void
}

const ProjectLibraryContext = createContext<ProjectLibraryValue | null>(null)

export function useProjectLibrary(): ProjectLibraryValue {
  const value = useContext(ProjectLibraryContext)
  if (!value) throw new Error('useProjectLibrary doit être utilisé dans ProjectLibraryProvider')
  return value
}

export function ProjectLibraryProvider({ children }: { children: ReactNode }) {
  const cached = useMemo(() => loadCachedProjects(), [])
  const [baseProjects, setBaseProjects] = useState<Project[]>(() => cached?.projects ?? staticProjects())
  const [overrides, setOverrides] = useState<CategoryOverrides>(() => loadCategoryOverrides())
  const [syncedAt, setSyncedAt] = useState(cached?.syncedAt ?? PROJECTS_SYNCED_AT)
  const [syncing, setSyncing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const pagesRef = useRef<Record<string, string>>(cached?.pages ?? {})
  const syncingRef = useRef(false)

  const sync = useCallback(
    async (options?: { force?: boolean }) => {
      if (syncingRef.current) return
      if (!options?.force && !shouldSync(syncedAt)) return
      syncingRef.current = true
      setSyncing(true)
      try {
        const result = await syncGithubProjects(pagesRef.current, (pages) => {
          pagesRef.current = pages
        })
        pagesRef.current = result.pages
        setBaseProjects(result.projects)
        const savedAt = saveCachedProjects(result.projects, result.pages)
        setSyncedAt(savedAt)
        setError(null)
      } catch (caught) {
        const status = (caught as Error & { status?: number }).status
        if (status === 403) {
          console.warn('GitHub rate limit — synchronisation reportée')
        } else {
          console.warn(caught)
        }
        setError('Synchronisation GitHub momentanément indisponible — collection enregistrée affichée.')
      } finally {
        syncingRef.current = false
        setSyncing(false)
      }
    },
    [syncedAt],
  )

  useEffect(() => {
    void sync()
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void sync()
    }, 2 * 60_000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') void sync()
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', onVisible)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', onVisible)
    }
  }, [sync])

  const setCategory = useCallback((id: string, category: ProjectCategory | null) => {
    setOverrides((current) => {
      const next = { ...current }
      if (category) next[id] = category
      else delete next[id]
      saveCategoryOverrides(next)
      return next
    })
  }, [])

  const resetAllCategories = useCallback(() => {
    setOverrides({})
    saveCategoryOverrides({})
  }, [])

  const projects = useMemo(() => applyCategoryOverrides(baseProjects, overrides), [baseProjects, overrides])

  const value = useMemo<ProjectLibraryValue>(
    () => ({
      projects,
      overrides,
      syncing,
      lastSynced: syncedAt,
      error,
      sync,
      setCategory,
      resetAllCategories,
    }),
    [projects, overrides, syncing, syncedAt, error, sync, setCategory, resetAllCategories],
  )

  return <ProjectLibraryContext.Provider value={value}>{children}</ProjectLibraryContext.Provider>
}
