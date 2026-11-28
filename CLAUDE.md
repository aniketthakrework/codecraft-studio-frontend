# CLAUDE.md — CodeCraft Studio frontend

Angular UI for CodeCraft Studio. Product plan and milestones live in the backend repo's `PLAN.md`
(`codecraft-studio-backend`). The backend API is the source of truth for data shapes.

## Stack
- Angular 22 (standalone components, zoneless change detection, signals), TypeScript 6
- Reactive Forms, HttpClient (`withFetch`), lazy-loaded routes
- Vitest + jsdom via `ng test`; Prettier (`.prettierrc`)
- No UI component library — theme and primitives in `src/styles.scss`

## Commands
```
npm start                     # ng serve on http://localhost:4200, proxies /api → localhost:8080
npm test -- --watch=false     # unit tests
npm run build                 # production build into dist/
npx prettier --write src      # format
```
The backend (`codecraft-studio-backend`) must be running for live data.

## Structure (`src/app`) — organised by feature
- `core/api/` — `models.ts` (types mirroring backend DTOs), one `*-api.ts` service per resource, `api-error.ts`
  (normalises RFC 9457 problem details into `ApiError`)
- `shared/` — reusable UI (`StatusBadge`, `StatePanel` for loading/empty/error) and pure helpers (`format.ts`)
- `features/<feature>/` — routed pages: `dashboard`, `projects/project-list`, `projects/project-form`,
  `channel-settings`
- File naming follows the current Angular style guide: `dashboard.ts` / `dashboard.html` / `dashboard.scss`,
  class `Dashboard` (no `.component` suffix).

## Conventions
- Components never call `HttpClient` directly — go through `core/api` services.
- State in components is held in signals; subscriptions use `takeUntilDestroyed`.
- Every data view handles loading, empty and error states (`StatePanel`).
- Server validation errors (`errors` map in the problem detail) are applied to matching form controls.
- Updates send the entity `version`; on 409 offer “Reload latest”.
- When the backend DTOs change, update `core/api/models.ts` in the same change.
- Keep component styles small (budget: 6 kB warn); shared styling belongs in `styles.scss`.

## Rules
- Never put API keys or secrets in frontend code — AI providers are called only by the backend.
