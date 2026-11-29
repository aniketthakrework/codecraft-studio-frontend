import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toApiError } from '../../../core/api/api-error';
import { ExportView, Job } from '../../../core/api/models';
import { PublishingApi } from '../../../core/api/publishing-api';
import { newIdempotencyKey } from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';
import { ProjectContext } from '../workspace/project-context';

/** The export package for a manual YouTube upload: checklist, export job and file downloads. */
@Component({
  selector: 'app-export-card',
  imports: [DatePipe, JobProgress],
  template: `
    <div class="card export">
      <div class="head">
        <h3>Export package</h3>
        <button
          type="button"
          class="btn btn-primary btn-sm"
          [disabled]="!view()?.ready || running() || busy()"
          [title]="view()?.blockedReason ?? ''"
          (click)="exportNow()"
        >
          ⬇ {{ view()?.latest ? 'Export again' : 'Export' }}
        </button>
      </div>

      @if (jobId(); as id) {
        <app-job-progress [jobId]="id" label="Exporting" (finished)="onFinished($event)" />
      }
      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }

      @if (view(); as v) {
        <ul class="checks">
          @for (c of v.checklist; track c.key) {
            <li [class.ok]="c.ok">
              <span aria-hidden="true">{{ c.ok ? '✓' : '○' }}</span> {{ c.label }}
              @if (!c.ok && c.detail) {
                <small>{{ c.detail }}</small>
              }
            </li>
          }
        </ul>

        @if (v.latest; as p) {
          <p class="faint">
            Exported {{ p.createdAt | date: 'MMM d, HH:mm' }} to
            <code class="folder">{{ p.folder }}</code>
          </p>
          <ul class="files">
            @for (f of p.files; track f.name) {
              <li>
                <a [href]="f.url" download>{{ f.name }}</a>
                <span class="faint">{{ size(f.size) }}</span>
              </li>
            }
          </ul>
          <p class="faint hint">
            Upload final-video.mp4 and thumbnail.png on YouTube Studio, then paste title.txt,
            description.txt and tags.txt.
          </p>
        }
      }
    </div>
  `,
  styles: `
    .export {
      display: grid;
      gap: 10px;
      padding: 14px 16px;
      font-size: 13px;
    }
    .head {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    h3,
    p {
      margin: 0;
    }
    ul {
      list-style: none;
      margin: 0;
      padding: 0;
    }
    .checks li {
      padding: 4px 0;
      color: var(--text-muted);
    }
    .checks li.ok span {
      color: var(--success);
    }
    .checks small {
      display: block;
      margin-left: 18px;
      color: var(--warn);
    }
    .files li {
      display: flex;
      justify-content: space-between;
      padding: 4px 0;
      border-top: 1px solid var(--border);
    }
    .folder {
      word-break: break-all;
      font-size: 12px;
    }
    .hint {
      font-size: 12px;
    }
    .error {
      color: var(--danger);
    }
  `,
})
export class ExportCard {
  readonly projectId = input.required<string>();

  private readonly api = inject(PublishingApi);
  private readonly ctx = inject(ProjectContext, { optional: true });

  protected readonly view = signal<ExportView | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());

  constructor() {
    effect(() => this.load(this.projectId()));
  }

  /** Called by the parent when metadata or the thumbnail changed. */
  load(projectId = this.projectId()): void {
    this.api.exportInfo(projectId).subscribe({
      next: (view) => {
        this.view.set(view);
        if (view.activeJobId) {
          this.jobId.set(view.activeJobId);
          this.jobEnded.set(false);
        }
      },
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }

  protected exportNow(): void {
    this.busy.set(true);
    this.error.set(null);
    this.api.createExport(this.projectId(), newIdempotencyKey()).subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.busy.set(false);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED') {
      this.jobId.set(null);
    } else {
      this.jobEnded.set(true);
    }
    this.ctx?.reload(); // header shows EXPORTED
    this.load();
  }

  protected size(bytes: number): string {
    return bytes >= 1_048_576
      ? `${(bytes / 1_048_576).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
}
