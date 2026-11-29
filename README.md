# CodeCraft Studio — Frontend

Angular UI for CodeCraft Studio, the local video-production tool behind **Algo Craft by Aniket**.
Works with [codecraft-studio-backend](https://github.com/aniketthakrework/codecraft-studio-backend).

## Status

Milestones 1–5 complete: from topic to an export package ready for manual YouTube upload.

| Page | What it does |
|---|---|
| Dashboard | Project counts by lifecycle bucket, pipeline bar, recent projects, AI spend vs monthly budget |
| Topic Explorer | Generate topic ideas with AI (live job progress), add ideas manually, filter/search, archive, and turn a topic into a project |
| Project workspace | `/projects/:id` with tabs — Overview (details + next step) and Research (run grounded research, verify/reject facts with citations, manage sources) and Script (generate from verified facts, edit sections with live word count vs target, rewrite one section with instructions, approve, browse/restore versions) and Scenes (plan from the approved script, timeline by visual type, edit/reorder/delete scenes, re-plan one scene's visual, stale-script warning) and Narration (generate scene audio, listen in the browser, regenerate out-of-date scenes, manage voice profiles) and Visuals (draw scene frames, gallery with large preview and animation frames, redraw out-of-date scenes) and Render (readiness checklist with links, render job, video player with subtitles, download MP4/SRT, approve, background music) and Publish (thumbnail, AI-written YouTube title/description/tags with chapters and sources, copy buttons, export package with file downloads) |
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
