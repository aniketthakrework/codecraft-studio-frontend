import { Component, effect, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { formatDuration, humanize } from '../../../shared/format';
import { StatePanel } from '../../../shared/state-panel';
import { StatusBadge } from '../../../shared/status-badge';
import { ProjectContext } from './project-context';

/** Project page: header with status, tabs for each production stage. */
@Component({
  selector: 'app-project-workspace',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, StatusBadge, StatePanel],
  providers: [ProjectContext],
  template: `
    <section class="page">
      <a routerLink="/projects" class="back">← Projects</a>
      @if (ctx.loading() && !ctx.project()) {
        <div class="card"><app-state-panel kind="loading" title="Loading project…" /></div>
      } @else if (ctx.error(); as err) {
        <div class="card">
          <app-state-panel
            kind="error"
            [title]="err.title"
            [message]="err.message"
            (retry)="ctx.reload()"
          />
        </div>
      } @else if (ctx.project(); as p) {
        <header class="page-header">
          <div>
            <span class="eyebrow">Project</span>
            <h1>{{ p.title }}</h1>
            <p class="meta">
              <app-status-badge [status]="p.status" />
              <span>{{ p.videoFormat === 'SHORT' ? 'Short' : 'Long-form' }}</span>
              <span>{{ formatDuration(p.targetDurationSeconds) }}</span>
              <span>{{ humanize(p.audienceLevel) }}</span>
            </p>
          </div>
          <a [routerLink]="['/projects', p.id, 'edit']" class="btn">Edit details</a>
        </header>

        <nav class="tabs" aria-label="Project stages">
          <a routerLink="overview" routerLinkActive="active">Overview</a>
          <a routerLink="research" routerLinkActive="active">Research</a>
          <a routerLink="script" routerLinkActive="active">Script</a>
          <a routerLink="scenes" routerLinkActive="active">Scenes</a>
          <a routerLink="narration" routerLinkActive="active">Narration</a>
          <a routerLink="visuals" routerLinkActive="active">Visuals</a>
          <a routerLink="render" routerLinkActive="active">Render</a>
          <a routerLink="publish" routerLinkActive="active">Publish</a>
        </nav>

        <router-outlet />
      }
    </section>
  `,
  styles: `
    .back {
      display: inline-block;
      margin-bottom: 10px;
      font-size: 13px;
      color: var(--text-muted);
    }
    .meta {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 13px;
    }
    .tabs {
      display: flex;
      gap: 4px;
      margin-bottom: 20px;
      border-bottom: 1px solid var(--border);
    }
    .tabs a,
    .tabs .soon {
      padding: 8px 14px;
      margin-bottom: -1px;
      border-bottom: 2px solid transparent;
      color: var(--text-muted);
      font-weight: 500;
    }
    .tabs a:hover {
      color: var(--text);
      text-decoration: none;
    }
    .tabs a.active {
      color: var(--accent);
      border-bottom-color: var(--accent);
    }
    .tabs .soon {
      color: var(--text-faint);
      cursor: default;
    }
  `,
})
export class ProjectWorkspace {
  /** Route param `:id`. */
  readonly id = input.required<string>();

  protected readonly ctx = inject(ProjectContext);
  protected readonly humanize = humanize;
  protected readonly formatDuration = formatDuration;

  constructor() {
    effect(() => this.ctx.load(this.id()));
  }
}
