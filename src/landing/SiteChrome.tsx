import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { Icon, Logo } from '@/components/ui/icons'

const ANCHORS = [['document', 'Document'], ['check', 'Check'], ['export', 'Export'], ['faq', 'FAQ']]

/** The app uses hash routing, so a plain #id link would navigate the router. Scroll instead. */
function jump(id: string) {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' })
}

export function SiteHeader({ anchors = false }: { anchors?: boolean }) {
  const { prefs, setPrefs } = useLibrary()
  const dark = prefs.theme === 'dark'
  return (
    <header className="sticky top-0 z-30 border-b hair bg-background">
      <div className="wrap grid h-16 grid-cols-[1fr_auto] items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
        <Link to="/" className="flex items-center gap-2.5 no-underline" aria-label="Bauk home">
          <Logo size={28} /><span className="font-display text-[24px] leading-none text-foreground">Bauk</span>
        </Link>
        <nav aria-label="Site" className="hidden items-center gap-1 md:flex">
          {anchors && ANCHORS.map(([id, label]) => (
            <button key={id} type="button" className="btn btn-ghost btn-sm" onClick={() => jump(id)}>{label}</button>
          ))}
        </nav>
        <div className="flex items-center justify-end gap-1.5">
          <button type="button" className="btn btn-ghost btn-icon" aria-pressed={dark} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setPrefs({ ...prefs, theme: dark ? 'light' : 'dark' })}><Icon name={dark ? 'sun' : 'moon'} size={17} /></button>
          <Link to="/app" className="btn btn-primary btn-sm">Open the app</Link>
        </div>
      </div>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="border-t hair bg-surface">
      <div className="wrap flex flex-col gap-8 py-10 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="m-0 flex items-center gap-2.5"><Logo size={24} /><span className="font-display text-[20px] leading-none text-foreground">Bauk</span></p>
          <p className="t-caption m-0 mt-2 text-muted">Component documentation your agents can follow</p>
          <p className="t-caption m-0 mt-4 max-w-xs text-muted">Your components are saved in this browser. Nothing is uploaded.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-2">
          <Link className="t-caption text-muted no-underline hover:text-foreground" to="/about">About</Link>
          <Link className="t-caption text-muted no-underline hover:text-foreground" to="/privacy">Privacy policy</Link>
          <Link className="t-caption text-muted no-underline hover:text-foreground" to="/terms">Terms</Link>
        </nav>
      </div>
    </footer>
  )
}
