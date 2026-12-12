import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useLibrary } from '@/app/store'
import { Icon, Logo } from '@/components/ui/icons'
import { LevelBadge, StatusBadge } from '@/components/ui/badges'
import { Tabs } from '@/components/ui/Tabs'
import { SECTION_KEYS, SECTION_LABELS } from '@/schema/component'
import { demo, demoCompleteness, demoIssues, demoJson, demoMd, demoYaml } from './demo'
import { useState } from 'react'

const GITHUB = 'https://github.com/prabhu-cg/Bauk'
const GAP = /accessible name/i

/** Code block that marks the one gap the page follows from sheet to sheet. */
function Highlighted({ text }: { text: string }) {
  return <code style={{ background: 'none', padding: 0 }}>{text.split('\n').map((l, i) => (GAP.test(l) ? <mark key={i} className="gap-line">{l}{'\n'}</mark> : l + '\n'))}</code>
}

export function Landing() {
  const { prefs, setPrefs } = useLibrary()
  const dark = prefs.theme === 'dark'
  useEffect(() => { document.title = 'Bauk — Your design system, ready for AI.' }, [])

  return (
    <div className="landing min-h-dvh">
      <a href="#story" className="skip-link" onClick={(e) => { e.preventDefault(); document.getElementById('story')?.focus() }}>Skip to content</a>

      <header className="mx-auto flex h-16 max-w-[1180px] items-center gap-3 px-5 sm:px-8">
        <Link to="/" className="flex items-center gap-3 no-underline" aria-label="Bauk home">
          <Logo size={32} /><span className="font-display text-[26px] leading-none text-foreground">Bauk</span>
        </Link>
        <nav aria-label="Site" className="ml-auto flex items-center gap-1">
          <a href={GITHUB} className="btn btn-ghost btn-sm" target="_blank" rel="noreferrer">GitHub<span className="sr-only"> (opens in a new tab)</span></a>
          <button type="button" className="btn btn-ghost btn-icon" aria-pressed={dark} aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
            onClick={() => setPrefs({ ...prefs, theme: dark ? 'light' : 'dark' })}><Icon name={dark ? 'sun' : 'moon'} size={17} /></button>
          <Link to="/app" className="btn btn-outline btn-sm">Open the app</Link>
        </nav>
      </header>

      <main id="story" tabIndex={-1} className="outline-none">
        {/* ── First leg: the sheet in hand ─────────────────────────── */}
        <section aria-labelledby="hero-h" className="mx-auto grid max-w-[1180px] items-center gap-12 px-5 pb-20 pt-10 sm:px-8 lg:grid-cols-[1.05fr_1fr] lg:pb-28 lg:pt-16">
          <div>
            <h1 id="hero-h" className="landing-display">Your design system, ready for AI.</h1>
            <p className="mt-6 max-w-[34rem] text-[18px] leading-[28px] text-ink">
              Document a component once. Bauk shows what is still missing, then exports a structured spec that developers and coding agents can follow without guessing.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/app/create" className="btn btn-primary btn-lg">Start documenting</Link>
              <Link to="/app/import" className="btn btn-outline btn-lg">Import existing docs</Link>
            </div>
            <p className="t-caption mt-5 mb-0 text-muted">Free. No account. Everything stays in your browser.</p>
          </div>
          <HeroSheet />
        </section>

        {/* ── The relay ────────────────────────────────────────────── */}
        <div className="relay mx-auto max-w-[1180px] px-5 sm:px-8">
          <Leg tag="Document" title="Write down what is true." side="left"
            text={<>Guided sections for anatomy, variants, properties, states, behaviour, accessibility and more. Work in any order, start from a template that suggests names only, or import Markdown, JSON or YAML you already have.<br /><br />Anything you do not know can be marked <strong>unknown</strong>. Anything that does not apply can be marked <strong>not applicable</strong>. Bauk never fills a gap for you.</>}>
            <FormSheet />
          </Leg>

          <Leg tag="Check" title="See the gaps before an agent does." side="right"
            text={<>Deterministic checks list errors, warnings and suggestions: duplicate property names, an enum without values, a missing keyboard note, a broken screenshot reference. These are the real checks run on the example component.<br /><br />They tell you what is undocumented. They do not certify accessibility or readiness, and Bauk never claims they do.</>}>
            <ChecksSheet />
          </Leg>

          <Leg tag="Export" title="One schema. Three open formats." side="left"
            text={<>Every export is generated from the same versioned schema. Copy it or download it. Markdown for humans and prompts, JSON and YAML for tooling. Gaps stay visible in the output as “Not provided”, “Unknown” and “Not applicable”.<br /><br />No proprietary format. Backups are a plain ZIP you can open anywhere.</>}>
            <ExportSheet />
          </Leg>

          <Leg tag="Hand off" title="A marked gap is a question. A silent gap is a guess." side="right" last
            text={<>Give the spec to your team or your coding agent. When the document says “Accessible name: Not provided”, the reader knows to ask. When it says nothing, they invent something plausible.<br /><br />Bauk uses no AI and reads no screenshots. It only structures what you write.</>}>
            <HandoffSheet />
          </Leg>
        </div>

        {/* ── Facts, plainly ───────────────────────────────────────── */}
        <section aria-labelledby="facts-h" className="mx-auto max-w-[1180px] px-5 py-24 sm:px-8">
          <h2 id="facts-h" className="landing-h2 max-w-xl">Built to stay out of your way.</h2>
          <dl className="mt-10 grid gap-x-12 gap-y-0 md:grid-cols-2">
            {[
              ['Free', 'The whole tool. No tiers, no trial.'],
              ['No account', 'Open it and start. Nothing to sign up for.'],
              ['Local-first', 'Components and screenshots are stored in your browser’s IndexedDB. No server holds them.'],
              ['No AI inside', 'No language model, no image analysis. The same input always produces the same output.'],
              ['Open formats', 'Markdown, JSON and YAML out. The same three in. Backup is a ZIP.'],
              ['Versioned schema', 'Every export carries its schema version, so tools know what they are reading.'],
            ].map(([k, v]) => (
              <div key={k} className="border-t hair py-5"><dt className="t-title">{k}</dt><dd className="m-0 mt-1 text-ink">{v}</dd></div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="faq-h" className="mx-auto max-w-[1180px] px-5 pb-24 sm:px-8">
          <h2 id="faq-h" className="landing-h2">Questions</h2>
          <div className="mt-6 max-w-3xl">
            {[
              ['Does Bauk use AI?', 'No. It is a deterministic tool. It never writes or guesses documentation, and it does not interpret screenshots. Screenshots are visual references you describe yourself.'],
              ['Where is my data?', 'In your browser, on your device. Use Settings to export a backup ZIP or clear everything. Clearing your browser data also clears Bauk, so keep a backup.'],
              ['Does it make my component accessible?', 'No. The accessibility section is a place to document intent, and the checks only confirm that documentation exists. Test with real assistive technology.'],
              ['Can I bring my existing docs?', 'Yes. Import Markdown, JSON or YAML. You preview what was recognised before anything is saved, and anything that could not be mapped is kept as a note, not dropped.'],
            ].map(([q, a]) => (
              <details key={q} className="faq group border-t hair py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] font-semibold text-foreground [&::-webkit-details-marker]:hidden">
                  {q}<Icon name="plus" size={16} className="shrink-0 text-muted transition-transform group-open:rotate-45" />
                </summary>
                <p className="mt-2 mb-0 max-w-2xl text-ink">{a}</p>
              </details>
            ))}
            <div className="border-t hair" />
          </div>
        </section>

        {/* ── Close ───────────────────────────────────────────────── */}
        <section aria-labelledby="close-h" className="border-t hair bg-[var(--secondary)]">
          <div className="mx-auto flex max-w-[1180px] flex-col items-start gap-8 px-5 py-20 sm:px-8 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-6">
              <Logo size={88} />
              <div>
                <h2 id="close-h" className="landing-h2">Document your first component.</h2>
                <p className="mt-2 mb-0 text-ink">It takes a template and a few honest sentences.</p>
              </div>
            </div>
            <Link to="/app/create" className="btn btn-primary btn-lg shrink-0">Start documenting</Link>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-[1180px] flex-wrap items-center gap-x-6 gap-y-2 px-5 py-8 text-muted sm:px-8">
        <span className="font-display text-[18px] text-foreground">Bauk</span>
        <span className="t-caption">v1.0 · Component Studio</span>
        <a className="t-caption ml-auto" href={GITHUB} target="_blank" rel="noreferrer">Source on GitHub<span className="sr-only"> (opens in a new tab)</span></a>
        <Link className="t-caption" to="/app">Open the app</Link>
      </footer>
    </div>
  )
}

/* ──────────────── relay plumbing ──────────────── */
function Leg({ tag, title, text, side, children }: { tag: string; title: string; text: ReactNode; side: 'left' | 'right'; last?: boolean; children: ReactNode }) {
  return (
    <section aria-labelledby={`leg-${tag}`} className="leg relative grid grid-cols-1 gap-8 pb-20 lg:grid-cols-2 lg:gap-24" data-side={side}>
      <span className="leg-node" aria-hidden="true" />
      <div className={`leg-text min-w-0 ${side === 'right' ? 'lg:order-2' : ''}`}>
        <h2 id={`leg-${tag}`} className="landing-h2">{title}</h2>
        <p className="mt-4 mb-0 max-w-[30rem] text-[16px] leading-[26px] text-ink">{text}</p>
      </div>
      <div className={`leg-sheet min-w-0 ${side === 'right' ? 'lg:order-1' : ''}`}>{children}</div>
    </section>
  )
}

const Caption = ({ children }: { children: ReactNode }) => <p className="t-caption m-0 border-t hair px-5 py-2.5 text-muted">{children}</p>

/* ──────────────── sheets: real output of the real exporter/validator ──────────────── */
function HeroSheet() {
  const gap = demoIssues.find((i) => i.code === 'a11y.name')
  return (
    <div className="hero-stack" aria-label="Example: a Button spec as Bauk shows it">
      <div className="hero-back sheet" aria-hidden="true" />
      <div className="hero-front sheet">
        <div className="flex items-start justify-between gap-3 px-6 pt-6">
          <div>
            <p className="m-0 font-display text-[30px] leading-[36px] text-foreground">{demo.name}</p>
            <p className="t-caption m-0 mt-1 text-muted">{demo.description}</p>
          </div>
          <span className="badge badge-gold">Draft</span>
        </div>
        <ul className="m-0 mt-4 list-none px-6 pb-4">
          {SECTION_KEYS.map((k) => (
            <li key={k} className="flex items-center justify-between gap-3 border-t hair py-[7px]">
              <span className="text-foreground">{SECTION_LABELS[k]}</span><StatusBadge status={demoCompleteness.bySection[k]} />
            </li>
          ))}
        </ul>
        <div className="gap-line mx-6 mb-6 flex items-start gap-3 rounded-xl px-4 py-3">
          <Icon name="alert" size={16} className="mt-0.5 shrink-0 text-ochre" />
          <p className="t-caption m-0 text-foreground"><strong>Gap:</strong> {gap?.message ?? 'Accessible name is not documented.'}</p>
        </div>
        <Caption>Synthetic example. {demoCompleteness.provided} of {demoCompleteness.total} sections provided, computed by Bauk.</Caption>
      </div>
    </div>
  )
}

function FormSheet() {
  const f = (label: string, value: string, wide?: boolean) => (
    <div className={wide ? 'col-span-2' : ''}><p className="label">{label}</p><div className="field !min-h-0 !whitespace-pre-line !py-2 !text-foreground">{value}</div></div>
  )
  return (
    <div className="sheet" aria-label="Illustration of the Properties editor" role="img">
      <div className="flex items-center justify-between border-b hair px-5 py-3"><p className="t-title m-0">Properties</p><span className="badge badge-success">Provided</span></div>
      <div className="grid grid-cols-2 gap-4 p-5" aria-hidden="true">
        {f('Name', 'variant')}{f('Type', 'Enum')}{f('Default value', 'primary')}{f('Required', 'Optional')}
        {f('Description', 'Visual weight of the button.', true)}{f('Allowed values', 'primary\nsecondary\ndestructive', true)}
      </div>
      <Caption>Illustration of the editor, using the example component.</Caption>
    </div>
  )
}

function ChecksSheet() {
  // lead with the gap that the hero sheet called out, so the eye follows it through the relay
  const shown = [...demoIssues].sort((a, b) => Number(GAP.test(b.message)) - Number(GAP.test(a.message))).slice(0, 6)
  return (
    <div className="sheet">
      <div className="flex items-center justify-between border-b hair px-5 py-3">
        <p className="t-title m-0">Checks</p>
        <p className="t-caption tnum m-0 text-muted">{demoIssues.filter((i) => i.level === 'error').length} errors · {demoIssues.filter((i) => i.level === 'warning').length} warnings · {demoIssues.filter((i) => i.level === 'suggestion').length} suggestions</p>
      </div>
      <ul className="m-0 list-none divide-y divide-[var(--border)] p-0">
        {shown.map((i, k) => (<li key={k} className={`flex items-start gap-3 px-5 py-3 ${GAP.test(i.message) ? 'gap-line' : ''}`}><LevelBadge level={i.level} /><span className="t-caption pt-px text-foreground">{i.message}</span></li>))}
      </ul>
      <Caption>Showing {shown.length} of {demoIssues.length}. Run by Bauk on the example component.</Caption>
    </div>
  )
}

function ExportSheet() {
  const [fmt, setFmt] = useState<'md' | 'json' | 'yaml'>('md')
  const text = fmt === 'md' ? demoMd : fmt === 'json' ? demoJson : demoYaml
  return (
    <div className="sheet overflow-hidden">
      <Tabs label="Export format" value={fmt} onChange={setFmt} tabs={[{ id: 'md', label: 'Markdown' }, { id: 'json', label: 'JSON' }, { id: 'yaml', label: 'YAML' }]}>
        <pre className="code !whitespace-pre-wrap !break-words !rounded-none !border-0 !border-t max-h-[22rem]" tabIndex={0} aria-label={`Example ${fmt === 'md' ? 'Markdown' : fmt.toUpperCase()} export`}><Highlighted text={text} /></pre>
      </Tabs>
      <Caption>Generated by Bauk from the example component.</Caption>
    </div>
  )
}

function HandoffSheet() {
  const lines = demoMd.split('\n')
  const start = lines.findIndex((l) => l.startsWith('## Accessibility'))
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '))
  const excerpt = lines.slice(start, end).filter((l) => l.trim() !== '' && !l.startsWith('_Documented')).slice(0, 8).join('\n')
  return (
    <div className="sheet">
      <div className="border-b hair px-5 py-3"><p className="t-title m-0">Prompt to your coding agent</p></div>
      <div className="px-5 py-4">
        <p className="t-caption m-0 text-muted">Illustration</p>
        <p className="mt-1 mb-3 text-foreground">Implement the Button component from <code>button.md</code>. Follow the spec exactly and list anything it does not specify.</p>
        <pre className="code !whitespace-pre-wrap !text-[12px]" tabIndex={0} aria-label="Excerpt of the Markdown export"><Highlighted text={excerpt} /></pre>
        <p className="t-caption mt-3 mb-0 text-foreground"><Icon name="info" size={13} className="mr-1 inline text-info" />Accessibility is not fully documented, and the spec says where. That is a question to ask, not a blank to fill.</p>
      </div>
      <Caption>Excerpt of the real Markdown export. No agent was run for this illustration.</Caption>
    </div>
  )
}
