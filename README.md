# Bauk — Your design system, ready for AI.

A free, local-first tool for documenting design-system components and exporting structured Markdown, JSON and YAML that developers and AI coding agents can rely on. No account, no backend, no AI/LLM, no analytics. Everything is stored in your browser (IndexedDB).

**Status: v1.0 — Component Studio.** (v1.1 and v2.0 / Design System Studio are not started.)

## Commands

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # typecheck + static build to dist/
npm run preview    # serve dist/ on :4173
npm test           # Vitest unit + React Testing Library
npx playwright install chromium   # once
npm run e2e        # Playwright (builds and previews automatically)
```

## Structure

```
src/
  schema/    component.ts (canonical Zod schema), migrate.ts, templates.ts, validate.ts
  storage/   db.ts (IndexedDB), prefs.ts (localStorage)
  io/        export.ts (md/json/yaml), import.ts (md/json/yaml), backup.ts (ZIP)
  components/ui, components/editor   primitives + the 13-section guided editor
  features/  pages (Home, Components, Component, Import, Settings, Templates)
  app/       shell, routes, library store
e2e/         Playwright specs
```

## Deploy (static)

- **Vercel**: import the repo; framework Vite; build `npm run build`; output `dist`.
- **GitHub Pages**: build, then publish `dist/`. Asset paths are relative (`base: './'`) and routing is hash-based, so it works under any sub-path with no server config.

## Design decisions

- `schema/component.ts` is the single source of truth; all exports derive from it. Add schema versions via `schema/migrate.ts`.
- Sections are *provided* / *not provided* by derivation, or explicitly *unknown* / *not applicable* by the author. Nothing is auto-filled.
- Imports never discard: unmapped content becomes "Imported notes".
- Backups are plain ZIPs (JSON + original images).

## Known limitations (v1.0)

- Free-text fields are plain text; Markdown typed into them is shown/exported verbatim, not rendered.
- Screenshots are not embedded in exports (referenced by ID); the ZIP package and backup include the image files. Max 10 MB per image.
- Markdown import is best-effort: it maps Bauk's own export format and common heading/label conventions; anything else is preserved as notes.
- JSON/YAML import does not carry screenshots (metadata is kept as a note).
- Tokens are manual references; they are not validated against a token file.
- Single local project; no multi-device sync (use backup/restore).
- Main bundle is ~235 kB gzipped (no route-level code splitting yet).
- Validation checks that documentation exists, not that it is correct. It never certifies accessibility.
- Tested in Chromium. Uses native `<dialog>` and `allow-discrete` transitions (modern Chrome, Safari 17.4+, Firefox 129+).
