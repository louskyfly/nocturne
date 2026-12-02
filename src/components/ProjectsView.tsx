import { useMemo, useState } from 'react'
import {
  ArrowUpRight,
  LayoutGrid,
  List,
  Loader2,
  Lock,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import {
  PROJECT_CATEGORIES,
  type Project,
  type ProjectCategory,
} from '../data/projects'
import { useProjectLibrary } from '../lib/projectsStore'
import { inferCategory } from '../lib/projects'
import { Modal } from './Ui'
import { cx, formatDate, formatUpdated, plural } from '../lib/utils'

type SortMode = 'selection' | 'recent' | 'alpha'
type ViewMode = 'grid' | 'list'

function GithubMark({ size = 16 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 .5C5.65.5.5 5.65.5 12.02c0 5.09 3.29 9.4 7.86 10.93.58.1.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.87-1.54-3.87-1.54-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.71.08-.71 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.23-1.28-5.23-5.7 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.1 11.1 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.43-2.69 5.41-5.25 5.69.41.36.78 1.06.78 2.14 0 1.55-.01 2.79-.01 3.17 0 .31.21.67.8.56A11.53 11.53 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}

function ProjectCover({ project, index }: { project: Project; index: number }) {
  return (
    <span
      className={cx('project-cover', `project-pattern-${project.pattern}`)}
      style={{ ['--project-accent' as string]: project.accent }}
    >
      {project.image ? (
        <img
          className="project-cover-image"
          src={project.image}
          alt=""
          loading="lazy"
          onError={(event) => {
            event.currentTarget.style.display = 'none'
          }}
        />
      ) : null}
      <span className="project-cover-grain" aria-hidden="true" />
      <span className="project-cover-veil" aria-hidden="true" />
      <span className="project-cover-top">
        <span className="project-index">{String(index + 1).padStart(2, '0')}</span>
        <span className="project-category">{project.category}</span>
      </span>
      <span className="project-cover-center">
        <span className="project-cover-title">{project.title}</span>
        <span className="project-cover-tagline">{project.tagline}</span>
      </span>
      <span className="project-cover-bottom">
        <span>{project.language}</span>
        <span className="project-open-mark">
          Ouvrir <ArrowUpRight size={13} strokeWidth={1.7} />
        </span>
      </span>
    </span>
  )
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  return (
    <article className="project-card">
      <a
        className="project-card-link"
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Ouvrir ${project.title}`}
      >
        <ProjectCover project={project} index={index} />
      </a>
      <div className="project-card-body">
        <div className="project-card-heading">
          <h3>{project.title}</h3>
          {project.private ? (
            <span className="project-repo-link project-private" title="Dépôt privé">
              <Lock size={14} strokeWidth={1.7} />
            </span>
          ) : (
            <a
              className="project-repo-link"
              href={project.repo}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Voir le code de ${project.title} sur GitHub`}
              title="Voir le code sur GitHub"
              onClick={(event) => event.stopPropagation()}
            >
              <GithubMark size={15} />
            </a>
          )}
        </div>
        <p>{project.description}</p>
        <div className="project-card-meta">
          <span>{project.category}</span>
          <span className="meta-dot" aria-hidden="true" />
          <span>{project.language}</span>
          <span className="meta-dot" aria-hidden="true" />
          <span>{formatDate(project.updatedAt, 'short')}</span>
          {project.archived ? <span className="project-archived">archivé</span> : null}
        </div>
      </div>
    </article>
  )
}

function ProjectRow({ project }: { project: Project }) {
  return (
    <article className="project-row">
      <span className="project-row-accent" style={{ background: project.accent }} />
      <div className="project-row-main">
        <div className="project-row-top">
          <span className="project-category">{project.category}</span>
          <span className="project-row-updated">{formatDate(project.updatedAt, 'short')}</span>
        </div>
        <a
          className="project-row-title"
          href={project.url}
          target="_blank"
          rel="noopener noreferrer"
        >
          {project.title}
          <ArrowUpRight size={15} strokeWidth={1.6} />
        </a>
        <p>{project.description}</p>
      </div>
      <div className="project-row-side">
        <span>{project.language}</span>
        {project.private ? (
          <span className="project-private" title="Dépôt privé">
            <Lock size={14} strokeWidth={1.7} />
          </span>
        ) : (
          <a
            href={project.repo}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Voir le code de ${project.title} sur GitHub`}
          >
            <GithubMark size={15} />
          </a>
        )}
      </div>
    </article>
  )
}

function CategoryModal({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const { projects, overrides, setCategory, resetAllCategories } = useProjectLibrary()
  const [query, setQuery] = useState('')

  const visible = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('fr-FR')
    if (!normalized) return projects
    return projects.filter((project) =>
      `${project.title} ${project.description} ${project.category}`
        .toLocaleLowerCase('fr-FR')
        .includes(normalized),
    )
  }, [projects, query])

  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Classement manuel"
      title="Ranger la bibliothèque"
      width="760px"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={resetAllCategories}>
            <RotateCcw size={15} strokeWidth={1.7} /> Tout remettre en automatique
          </button>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Terminer
          </button>
        </>
      }
    >
      <div className="organizer">
        <p className="organizer-intro">
          Les nouveaux projets sont classés automatiquement selon leur nom, leurs sujets et leur
          description. Vous pouvez fixer une catégorie à la main : ce choix sera conservé pour les
          prochaines synchronisations.
        </p>
        <div className="organizer-search">
          <Search size={15} strokeWidth={1.7} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filtrer les projets…"
            aria-label="Filtrer les projets à classer"
          />
        </div>
        <div className="organizer-list">
          {visible.map((project) => {
            const manual = overrides[project.id]
            const automatic =
              project.autoCategory ??
              inferCategory({
                id: project.id,
                title: project.title,
                description: project.description,
                topics: project.topics,
                language: project.language,
              })
            return (
              <div key={project.id} className="organizer-row">
                <div className="organizer-project">
                  <span className="organizer-dot" style={{ background: project.accent }} />
                  <div>
                    <strong>{project.title}</strong>
                    <small>
                      {manual
                        ? `Manuel · automatique : ${automatic}`
                        : `Automatique · ${automatic}`}
                    </small>
                  </div>
                </div>
                <select
                  className="select organizer-select"
                  value={manual ?? ''}
                  onChange={(event) =>
                    setCategory(
                      project.id,
                      (event.target.value || null) as ProjectCategory | null,
                    )
                  }
                  aria-label={`Catégorie de ${project.title}`}
                >
                  <option value="">Automatique ({automatic})</option>
                  {PROJECT_CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            )
          })}
        </div>
      </div>
    </Modal>
  )
}

export function ProjectsView() {
  const { projects, syncing, lastSynced, error, sync, overrides } = useProjectLibrary()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<ProjectCategory | 'all'>('all')
  const [sort, setSort] = useState<SortMode>('recent')
  const [view, setView] = useState<ViewMode>('grid')
  const [organizeOpen, setOrganizeOpen] = useState(false)

  const counts = useMemo(() => {
    const map = new Map<string, number>()
    projects.forEach((project) => map.set(project.category, (map.get(project.category) ?? 0) + 1))
    return map
  }, [projects])

  const filtered = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase('fr-FR')
    let list = projects.filter((project) => {
      if (category !== 'all' && project.category !== category) return false
      if (!normalized) return true
      return [
        project.title,
        project.tagline,
        project.description,
        project.category,
        project.language,
        ...project.topics,
      ]
        .join(' ')
        .toLocaleLowerCase('fr-FR')
        .includes(normalized)
    })
    if (sort === 'recent') {
      list = [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    } else if (sort === 'alpha') {
      list = [...list].sort((a, b) => a.title.localeCompare(b.title, 'fr-FR'))
    }
    return list
  }, [projects, query, category, sort])

  const languages = useMemo(() => new Set(projects.map((project) => project.language)).size, [projects])
  const manualCount = Object.keys(overrides).length

  return (
    <div className="projects-screen">
      <header className="projects-hero">
        <div className="projects-hero-copy">
          <div className="eyebrow">L’atelier numérique</div>
          <h1>
            Tous les projets,
            <br />
            <em>une seule étagère.</em>
          </h1>
          <p>
            Les expériences, les jeux et les outils construits au fil des mois, rassemblés ici.
            Chaque couverture ouvre directement la version en ligne.
          </p>
          <div className="projects-hero-actions">
            <a
              className="btn btn-primary btn-large"
              href="https://github.com/louskyfly"
              target="_blank"
              rel="noopener noreferrer"
            >
              <GithubMark size={17} /> Voir le GitHub
            </a>
            <span className="projects-sync-note">
              {plural(projects.length, 'projet')} · {languages} langages · actualisé{' '}
              {formatUpdated(lastSynced)}
            </span>
          </div>
          <div className="projects-live-status">
            <span className={cx('live-dot', syncing && 'is-pulsing')} />
            <span title={error ?? undefined}>
              {syncing
                ? 'Synchronisation GitHub…'
                : error
                  ? 'Mise à jour automatique · nouvelle tentative bientôt'
                  : 'Mise à jour automatique activée'}
            </span>
            <button
              type="button"
              className="link-button"
              onClick={() => void sync({ force: true })}
              disabled={syncing}
            >
              {syncing ? (
                <Loader2 size={13} className="spin" />
              ) : (
                <RefreshCw size={13} strokeWidth={1.7} />
              )}
              Synchroniser
            </button>
          </div>
        </div>
        <div className="projects-hero-index">
          <div>
            <strong>{String(projects.length).padStart(2, '0')}</strong>
            <span>projets en ligne</span>
          </div>
          <div className="projects-hero-categories">
            {PROJECT_CATEGORIES.map((item) => (
              <span key={item}>
                {item}
                <em>{String(counts.get(item) ?? 0).padStart(2, '0')}</em>
              </span>
            ))}
          </div>
        </div>
      </header>

      <div className="projects-toolbar">
        <div className="projects-filter">
          <Search size={16} strokeWidth={1.7} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Rechercher un projet, un langage, une idée…"
            aria-label="Rechercher un projet"
          />
        </div>
        <div className="projects-toolbar-actions">
          <button
            type="button"
            className="btn btn-outline btn-small organizer-button"
            onClick={() => setOrganizeOpen(true)}
          >
            <SlidersHorizontal size={15} strokeWidth={1.7} />
            Ranger
            {manualCount ? <span className="organizer-count">{manualCount}</span> : null}
          </button>
          <select
            className="select"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
            aria-label="Trier les projets"
          >
            <option value="recent">Plus récents</option>
            <option value="selection">Sélection</option>
            <option value="alpha">A → Z</option>
          </select>
          <div className="view-toggle" role="group" aria-label="Affichage">
            <button
              type="button"
              className={view === 'grid' ? 'is-active' : ''}
              onClick={() => setView('grid')}
              aria-label="Vue grille"
              title="Vue grille"
            >
              <LayoutGrid size={16} strokeWidth={1.7} />
            </button>
            <button
              type="button"
              className={view === 'list' ? 'is-active' : ''}
              onClick={() => setView('list')}
              aria-label="Vue liste"
              title="Vue liste"
            >
              <List size={17} strokeWidth={1.7} />
            </button>
          </div>
        </div>
      </div>

      <div className="projects-categories">
        <button
          type="button"
          className={cx('chip', category === 'all' && 'is-active')}
          onClick={() => setCategory('all')}
        >
          Tous <span>{projects.length}</span>
        </button>
        {PROJECT_CATEGORIES.map((item) => (
          <button
            key={item}
            type="button"
            className={cx('chip', category === item && 'is-active')}
            onClick={() => setCategory(item)}
          >
            {item} <span>{counts.get(item) ?? 0}</span>
          </button>
        ))}
        <span className="projects-result-count">
          {filtered.length === projects.length
            ? 'La collection complète'
            : `${filtered.length} ${filtered.length > 1 ? 'projets' : 'projet'}`}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="projects-empty">
          <SlidersHorizontal size={24} strokeWidth={1.4} />
          <h3>Aucun projet ne correspond</h3>
          <p>Essayez un autre mot ou revenez à la collection complète.</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setQuery('')
              setCategory('all')
            }}
          >
            Tout afficher
          </button>
        </div>
      ) : view === 'grid' ? (
        <div className="projects-grid">
          {filtered.map((project) => (
            <ProjectCard
              key={project.id}
              project={project}
              index={projects.findIndex((item) => item.id === project.id)}
            />
          ))}
        </div>
      ) : (
        <div className="projects-list">
          {filtered.map((project) => (
            <ProjectRow key={project.id} project={project} />
          ))}
        </div>
      )}

      <footer className="projects-footer">
        <span>Collection personnelle · github.com/louskyfly</span>
        <a
          href="https://github.com/louskyfly?tab=repositories"
          target="_blank"
          rel="noopener noreferrer"
        >
          Parcourir les dépôts <ArrowUpRight size={13} strokeWidth={1.7} />
        </a>
      </footer>

      <CategoryModal open={organizeOpen} onClose={() => setOrganizeOpen(false)} />
    </div>
  )
}
