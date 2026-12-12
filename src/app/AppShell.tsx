import { useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, Link } from 'react-router-dom'
import { Icon, Logo } from '@/components/ui/icons'
import { useLibrary } from './store'

const NAV = [
  { to: '/', label: 'Home', icon: 'home', end: true },
  { to: '/components', label: 'Components', icon: 'grid' },
  { to: '/create', label: 'Create Component', icon: 'plus' },
  { to: '/import', label: 'Import', icon: 'upload' },
  { to: '/templates', label: 'Templates', icon: 'layers' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
]

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false)
  const loc = useLocation()
  const { prefs, setPrefs, storageError } = useLibrary()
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
        <Link to="/" className="mb-6 flex items-center gap-2.5 rounded-full px-2 py-1 no-underline">
          <Logo />
          <span className="font-display text-[22px] leading-none text-foreground">Bauk</span>
        </Link>
        <nav aria-label="Main">
          <ul className="m-0 flex list-none flex-col gap-1 p-0">
            {NAV.map((n) => (
              <li key={n.to}>
                <NavLink to={n.to} end={n.end} className="nav-link">
                  <Icon name={n.icon} /> {n.label}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="t-caption mt-auto px-3 text-muted">Local-first. Your data never leaves this browser.</p>
      </aside>
      {navOpen && <div className="fixed inset-0 z-20 bg-[var(--scrim)] lg:hidden" onClick={() => setNavOpen(false)} aria-hidden="true" />}

      <div className="lg:pl-60">
        <header className="app-header sticky top-0 z-10 flex h-14 items-center gap-3 border-b hair bg-surface/95 px-4 backdrop-blur-sm sm:px-6">
          <button type="button" className="btn btn-ghost btn-icon lg:hidden" aria-label="Open navigation" aria-expanded={navOpen} onClick={() => setNavOpen(true)}>
            <Icon name="menu" />
          </button>
          <p className="t-caption m-0 hidden text-muted sm:block">Your design system, ready for AI.</p>
          <div className="ml-auto flex items-center gap-1">
            <button type="button" className="btn btn-ghost btn-sm" aria-pressed={dark}
              onClick={() => setPrefs({ ...prefs, theme: dark ? 'light' : 'dark' })}>
              <Icon name={dark ? 'sun' : 'moon'} size={16} />
              <span>{dark ? 'Light' : 'Dark'} theme</span>
            </button>
          </div>
        </header>

        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl px-4 py-8 outline-none sm:px-8">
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
