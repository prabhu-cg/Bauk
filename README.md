# Bauk — Your design system, ready for AI.

A free, local-first tool for documenting design-system components and exporting structured Markdown, JSON and YAML that developers and AI coding agents can rely on. No account, no backend, no AI/LLM, no analytics. Everything is stored in your browser (IndexedDB).

**Status: v1.1 — Design System Workspace.** Multiple local projects, a Design System area (overview, principles, components, tokens, accessibility, implementation, AI instructions, export), bulk import, and AI instruction packages (AGENTS.md, SKILL.md, README.md, manifest.json) as a validated ZIP. The V2.0 token engine is not started.

### What v1.1 adds

- **Projects.** Create, edit, duplicate, archive and delete design-system projects; switch from the sidebar. A Bauk 1.0 database is upgraded in place (IndexedDB v1 → v2) with every component kept in the default project.
- **Shared principles and instructions.** Written once per project; components choose the principles they follow. Instructions can be left out of packages without deleting them.
- **Library.** Categories, tags, status filters, component links (belongs to, related to, uses, used within, pairs with) and a dependency list. Links can only point at components in the project; renaming or deleting a component fixes the links to it.
- **Bulk import.** Many Markdown/JSON/YAML files and Bauk ZIPs (backups, documentation packages, design-system packages) with a summary of duplicates, invalid records, items needing review and unsupported information. Duplicates are resolved before anything is saved.
- **Packages.** Profiles: General AI, Coding Agent, Developer Documentation, Complete Design System. Preview the file tree and every file, see the validation result, then download. Files with nothing to say are not created.

`SKILL.md` follows the `name`/`description` front matter of the [Agent Skills specification](https://agentskills.io/specification) (the name matches its folder, `design-system`). The `.agents/skills/` location is a client convention, not part of that specification, and Bauk has not verified a package with any specific agent: check your agent's documentation.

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

## Known limitations

- Free-text fields are plain text; Markdown typed into them is shown/exported verbatim, not rendered.
- Screenshots are not embedded in exports (referenced by ID); the ZIP package and backup include the image files. Max 10 MB per image.
- Markdown import is best-effort: it maps Bauk's own export format and common heading/label conventions; anything else is preserved as notes.
- JSON/YAML import does not carry screenshots (metadata is kept as a note).
- Tokens are manual references. v1.1 adds a name-only catalogue for checking references; values and resolution arrive in V2.0.
- Local only; no multi-device sync (use backup/restore).
- Packages do not include screenshots.
- Principles and instructions are written by hand; Bauk never drafts them.
- Main bundle is ~235 kB gzipped (no route-level code splitting yet).
- Validation checks that documentation exists, not that it is correct. It never certifies accessibility.
- Tested in Chromium. Uses native `<dialog>` and `allow-discrete` transitions (modern Chrome, Safari 17.4+, Firefox 129+).
