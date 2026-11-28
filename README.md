# CodeCraft Studio — Frontend

Angular UI for CodeCraft Studio, the local video-production tool behind **Algo Craft by Aniket**.
Works with [codecraft-studio-backend](https://github.com/aniketthakrework/codecraft-studio-backend).

## Status: Milestone 1 (Foundation) — frontend

| Page | What it does |
|---|---|
| Dashboard | Project counts by lifecycle bucket, pipeline bar, recent projects |
| Projects | List with status filter, paging, edit, delete (drafts only) |
| New / Edit project | Title, format, duration (with spoken-word estimate), language, audience, visual style |
| Channel | Edit the publishing channel (name, URL, YouTube ID, default language) |

## Prerequisites
- Node.js 22.22+, 24.15+ or 26+
- The backend running on `http://localhost:8080` (see the backend README)

## Run locally
```powershell
npm install
npm start          # http://localhost:4200 — /api requests are proxied to localhost:8080
```

## Test and build
```powershell
npm test -- --watch=false
npm run build
```

## Tech
Angular 22 · standalone components · signals · zoneless · Reactive Forms · Vitest
