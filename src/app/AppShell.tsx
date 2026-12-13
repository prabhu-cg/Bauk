import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate, Link } from 'react-router-dom'
import { Icon, Logo } from '@/components/ui/icons'
import { useLibrary } from './store'

/** Belong to the active project. */
const PROJECT_NAV: Array<{ to: string; label: string; icon: string; end?: boolean }> = [
  { to: '/app', label: 'Home', icon: 'home', end: true },
  { to: '/app/design-system', label: 'Design System', icon: 'system' },
  { to: '/app/components', label: 'Components', icon: 'grid' },
  { to: '/app/create', label: 'Create component', icon: 'plus' },
  { to: '/app/import', label: 'Import', icon: 'upload' },
]
/** The same whichever project is active. */
const SHARED_NAV: Array<{ to: string; label: string; icon: string; end?: boolean }> = [
  { to: '/app/samples', label: 'Sample project', icon: 'file' },
  { to: '/app/templates', label: 'Templates', icon: 'layers' },
  { to: '/app/settings', label: 'Settings', icon: 'settings' },
]

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false)
  const loc = useLocation()
  const nav = useNavigate()
  const { prefs, setPrefs, storageError, projects, project, switchProject } = useLibrary()
  useEffect(() => setNavOpen(false), [loc.pathname])
  useEffect(() => {
    if (!navOpen) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setNavOpen(false) }
    document.addEventListener('keydown', k)
    return () => document.removeEventListener('keydown', k)
  }, [navOpen])
  const dark = prefs.theme === 'dark'

  return (
    <div className="min-h-dvh">
      <a href="#main" className="skip-link">Skip to main content</a>

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-60 flex-col border-r hair bg-surface px-3 py-4 transition-transform duration-200 lg:translate-x-0 ${navOpen ? 'translate-x-0' : '-translate-x-full'}`}
        aria-label="Primary"
      >
        <Link to="/app" className="mb-7 flex items-center gap-3 rounded-full px-3 py-1 no-underline" aria-label="Bauk home">
          <Logo size={30} />
          <span className="font-display text-[24px] leading-none text-foreground">Bauk</span>
        </Link>
        <div className="mb-5 px-3">
          <label htmlFor="project-switch" className="t-label mb-1 block text-muted">Project</label>
          <select id="project-switch" className="field" value={loc.pathname.startsWith('/app/projects') ? '__manage' : project.id}
            onChange={(e) => {
              const v = e.target.value
              if (v === '__new') nav('/app/projects?new=1')
              else if (v === '__manage') nav('/app/projects')
              else {
                // Switching projects always starts at Home, so it is clear which project you are about to work in.
                switchProject(v)
                nav('/app')
              }
            }}>
            {projects.filter((p) => !p.archived).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            <option disabled>──────────</option>
            <option value="__new">+ New project…</option>
            <option value="__manage">Manage projects…</option>
          </select>
        </div>
        <nav aria-label="Main">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {PROJECT_NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className="nav-link">
                  <Icon name={n.icon} /> {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mx-3 mt-5 mb-2 border-t hair pt-4">
          <p className="t-label m-0 text-muted" id="shared-nav-label">Shared by all projects</p>
        </div>
        <nav aria-labelledby="shared-nav-label">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {SHARED_NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className="nav-link">
                  <Icon name={n.icon} /> {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto flex flex-col gap-3 px-3">
          <p className="t-caption m-0 text-muted">Stored only in this browser. No account, no AI.</p>
        </div>
      </aside>
      {navOpen && <div className="fixed inset-0 z-20 bg-[var(--scrim)] lg:hidden" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <div className="lg:pl-60">
        <header className="app-header sticky top-0 z-10 flex h-14 items-center gap-3 px-4 sm:px-6 lg:px-8">
          <button type="button" className="btn btn-ghost btn-icon lg:hidden" aria-label="Open navigation" aria-expanded={navOpen} onClick={() => setNavOpen(true)}>
            <Icon name="menu" />
          </button>
          <div className="ml-auto flex items-center gap-1">
            <Link to="/" className="btn btn-ghost btn-sm">About Bauk</Link>
            <button type="button" className="btn btn-ghost btn-icon" aria-pressed={dark} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={() => setPrefs({ ...prefs, theme: dark ? 'light' : 'dark' })}>
              <Icon name={dark ? 'sun' : 'moon'} size={17} />
            </button>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-4 py-8 outline-none sm:px-6 lg:px-8">
          {storageError && (
            <div className="alert alert-danger mb-6" role="alert">
              <Icon name="alert" className="mt-0.5 shrink-0" />
              <div><strong>Local storage is unavailable.</strong> {storageError} Bauk needs IndexedDB to save your work. Private-browsing modes in some browsers block it.</div>
            </div>
          )}
          <Outlet />
        </main>
      </div>
    </div>
  )
}
