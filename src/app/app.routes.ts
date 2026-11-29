import { Routes } from '@angular/router';

const suffix = ' · CodeCraft Studio';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    title: 'Dashboard' + suffix,
    loadComponent: () => import('./features/dashboard/dashboard').then((m) => m.Dashboard),
  },
  {
    path: 'topics',
    title: 'Topic Explorer' + suffix,
    loadComponent: () => import('./features/topics/topic-explorer').then((m) => m.TopicExplorer),
  },
  {
    path: 'projects',
    title: 'Projects' + suffix,
    loadComponent: () =>
      import('./features/projects/project-list/project-list').then((m) => m.ProjectList),
  },
  {
    path: 'projects/new',
    title: 'New project' + suffix,
    loadComponent: () =>
      import('./features/projects/project-form/project-form').then((m) => m.ProjectForm),
  },
  {
    path: 'projects/:id/edit',
    title: 'Edit project' + suffix,
    loadComponent: () =>
      import('./features/projects/project-form/project-form').then((m) => m.ProjectForm),
  },
  {
    // Project workspace: header + one tab per production stage.
    path: 'projects/:id',
    loadComponent: () =>
      import('./features/projects/workspace/project-workspace').then((m) => m.ProjectWorkspace),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'overview' },
      {
        path: 'overview',
        title: 'Project' + suffix,
        loadComponent: () =>
          import('./features/projects/workspace/project-overview').then((m) => m.ProjectOverview),
      },
      {
        path: 'research',
        title: 'Research' + suffix,
        loadComponent: () =>
          import('./features/projects/research/research-panel').then((m) => m.ResearchPanel),
      },
      {
        path: 'script',
        title: 'Script' + suffix,
        loadComponent: () =>
          import('./features/projects/script/script-editor').then((m) => m.ScriptEditor),
      },
      {
        path: 'scenes',
        title: 'Scenes' + suffix,
        loadComponent: () =>
          import('./features/projects/scenes/scene-board').then((m) => m.SceneBoard),
      },
      {
        path: 'narration',
        title: 'Narration' + suffix,
        loadComponent: () =>
          import('./features/projects/narration/narration-panel').then((m) => m.NarrationPanel),
      },
      {
        path: 'visuals',
        title: 'Visuals' + suffix,
        loadComponent: () =>
          import('./features/projects/visuals/visual-gallery').then((m) => m.VisualGallery),
      },
      {
        path: 'render',
        title: 'Render' + suffix,
        loadComponent: () =>
          import('./features/projects/render/render-panel').then((m) => m.RenderPanel),
      },
      {
        path: 'publish',
        title: 'Publish' + suffix,
        loadComponent: () =>
          import('./features/projects/publish/publish-panel').then((m) => m.PublishPanel),
      },
    ],
  },
  {
    path: 'channel',
    title: 'Channel' + suffix,
    loadComponent: () =>
      import('./features/channel-settings/channel-settings').then((m) => m.ChannelSettings),
  },
  { path: '**', redirectTo: 'dashboard' },
];
