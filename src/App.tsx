import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  FolderGit2,
  Map as MapIcon,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import { StoreProvider, useStore } from './lib/store'
import { ProjectLibraryProvider, useProjectLibrary } from './lib/projectsStore'
import { ToastProvider } from './components/Ui'
import { Library } from './components/Library'
import { MapView } from './components/MapView'
import { TimelineView } from './components/TimelineView'
import { SearchView } from './components/SearchView'
import { NotebookView } from './components/NotebookView'
import { ProjectsView } from './components/ProjectsView'
import { CreationView } from './components/CreationView'
import { CreationProvider } from './lib/creationStore'

type Route =
  | { name: 'library' }
  | { name: 'notebook'; id: string; page: number }
  | { name: 'map'; notebookId?: string }
  | { name: 'timeline' }
  | { name: 'search'; query?: string }
  | { name: 'projects' }
  | { name: 'creation' }

function parseHash(): Route {
  const raw = window.location.hash.replace(/^#\/?/, '')
  const [pathPart, queryPart] = raw.split('?')
  const parts = pathPart.split('/').filter(Boolean)
  if (!parts.length) return { name: 'library' }
  if (parts[0] === 'carnet' && parts[1]) {
    const page = Number(parts[2] ?? 0)
    return { name: 'notebook', id: parts[1], page: Number.isFinite(page) ? page : 0 }
  }
  if (parts[0] === 'carte') {
    return { name: 'map', notebookId: parts[1] }
  }
  if (parts[0] === 'chronologie') return { name: 'timeline' }
  if (parts[0] === 'projets') return { name: 'projects' }
  if (parts[0] === 'creation') return { name: 'creation' }
  if (parts[0] === 'recherche') {
    const params = new URLSearchParams(queryPart ?? '')
    return { name: 'search', query: params.get('q') ?? undefined }
  }
  return { name: 'library' }
}

function navigate(path: string) {
  const target = path.startsWith('#') ? path : `#${path}`
  if (window.location.hash === target) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    return
  }
  window.location.hash = target
}

function GlobalHeader({ route }: { route: Route }) {
  const store = useStore()
  const { projects } = useProjectLibrary()
  const isSearch = route.name === 'search'
  return (
    <header className="app-header">
      <button type="button" className="brand" onClick={() => navigate('/')}>
        <span className="brand-mark" aria-hidden="true">
          N
        </span>
        <span className="brand-text">
          <strong>Nocturne</strong>
          <small>carnets & projets</small>
        </span>
      </button>
      <nav className="app-nav" aria-label="Navigation principale">
        <button
          type="button"
          className={route.name === 'library' ? 'is-active' : ''}
          onClick={() => navigate('/')}
        >
          <BookOpen size={17} strokeWidth={1.6} />
          <span>Bibliothèque</span>
        </button>
        <button
          type="button"
          className={route.name === 'creation' ? 'is-active' : ''}
          onClick={() => navigate('/creation')}
        >
          <Sparkles size={17} strokeWidth={1.6} />
          <span>Création</span>
        </button>
        <button
          type="button"
          className={route.name === 'map' ? 'is-active' : ''}
          onClick={() => navigate('/carte')}
        >
          <MapIcon size={17} strokeWidth={1.6} />
          <span>Carte</span>
        </button>
        <button
          type="button"
          className={route.name === 'timeline' ? 'is-active' : ''}
          onClick={() => navigate('/chronologie')}
        >
          <CalendarDays size={17} strokeWidth={1.6} />
          <span>Chronologie</span>
        </button>
        <button
          type="button"
          className={route.name === 'projects' ? 'is-active' : ''}
          onClick={() => navigate('/projets')}
        >
          <FolderGit2 size={17} strokeWidth={1.6} />
          <span>Projets</span>
        </button>
      </nav>
      <div className="app-header-actions">
        <span className="app-header-count">
          {route.name === 'projects'
            ? `${projects.length} projets`
            : route.name === 'creation'
              ? 'idées & prompts'
            : `${store.notebooks.length} ${store.notebooks.length > 1 ? 'carnets' : 'carnet'}`}
        </span>
        <button
          type="button"
          className={`icon-button header-search ${isSearch ? 'is-active' : ''}`}
          onClick={() => navigate('/recherche')}
          aria-label="Rechercher dans les carnets"
          title="Rechercher"
        >
          <Search size={19} strokeWidth={1.6} />
        </button>
      </div>
    </header>
  )
}

function Shell() {
  const store = useStore()
  const [route, setRoute] = useState<Route>(() => parseHash())

  useEffect(() => {
    const onHash = () => {
      setRoute(parseHash())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onHash)
    if (!window.location.hash) window.history.replaceState(null, '', '#/')
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    const titles: Record<Route['name'], string> = {
      library: 'Nocturne — Carnets & projets',
      notebook: 'Carnet — Nocturne',
      map: 'Carte des souvenirs — Nocturne',
      timeline: 'Chronologie — Nocturne',
      search: 'Recherche — Nocturne',
      projects: 'Projets — Nocturne',
      creation: 'Création — Nocturne',
    }
    document.title = titles[route.name]
  }, [route.name])

  const banner = store.error ? (
    <div className="storage-banner" role="alert">
      <AlertTriangle size={17} strokeWidth={1.7} />
      <span>{store.error}</span>
      <button type="button" onClick={store.dismissError} aria-label="Fermer l’alerte">
        <X size={15} strokeWidth={1.7} />
      </button>
    </div>
  ) : null

  const content = useMemo(() => {
    if (route.name === 'notebook') {
      return (
        <NotebookView
          key={route.id}
          notebookId={route.id}
          initialPage={route.page}
          onBack={() => navigate('/')}
          onOpenMap={() => navigate(`/carte/${route.id}`)}
          onOpenSearch={() => navigate('/recherche')}
        />
      )
    }
    return (
      <div className="app-shell">
        <GlobalHeader route={route} />
        <div className={`app-content app-content-${route.name}`}>
          {route.name === 'library' ? (
            <Library onOpenNotebook={(id, page) => navigate(`/carnet/${id}/${page ?? 0}`)} />
          ) : null}
          {route.name === 'map' ? (
            <MapView
              initialNotebookId={route.notebookId}
              onOpenNotebook={(id, page) => navigate(`/carnet/${id}/${page ?? 0}`)}
            />
          ) : null}
          {route.name === 'timeline' ? (
            <TimelineView onOpenNotebook={(id, page) => navigate(`/carnet/${id}/${page ?? 0}`)} />
          ) : null}
          {route.name === 'search' ? (
            <SearchView
              initialQuery={route.query}
              onOpenNotebook={(id, page) => navigate(`/carnet/${id}/${page ?? 0}`)}
            />
          ) : null}
          {route.name === 'projects' ? <ProjectsView /> : null}
          {route.name === 'creation' ? (
            <CreationView onOpenNotebook={(id) => navigate(`/carnet/${id}/0`)} />
          ) : null}
        </div>
      </div>
    )
  }, [route])

  return (
    <>
      {banner}
      {content}
    </>
  )
}

export default function App() {
  return (
    <ToastProvider>
      <StoreProvider>
        <ProjectLibraryProvider>
          <CreationProvider>
            <Shell />
          </CreationProvider>
        </ProjectLibraryProvider>
      </StoreProvider>
    </ToastProvider>
  )
}

export { navigate }
