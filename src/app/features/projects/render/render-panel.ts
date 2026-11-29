import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { Job, RenderCheck, RenderView } from '../../../core/api/models';
import { RenderApi } from '../../../core/api/render-api';
import { formatDuration, newIdempotencyKey } from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';
import { StatePanel } from '../../../shared/state-panel';
import { MusicCard } from './music-card';
import { ProjectContext } from '../workspace/project-context';

/** Where to go to fix each unmet requirement. */
const FIX_LINKS: Partial<Record<RenderCheck['key'], string>> = {
  script: '../script',
  scenes: '../scenes',
  narration: '../narration',
  visuals: '../visuals',
};

/** Render tab: readiness checklist, render job, video preview with subtitles, approval. */
@Component({
  selector: 'app-render-panel',
  imports: [RouterLink, DatePipe, JobProgress, StatePanel, MusicCard],
  templateUrl: './render-panel.html',
  styleUrl: './render-panel.scss',
})
export class RenderPanel {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(RenderApi);
  private readonly ctx = inject(ProjectContext, { optional: true });

  protected readonly fixLinks = FIX_LINKS;

  protected readonly view = signal<RenderView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal<'render' | 'approve' | null>(null);
  protected readonly actionError = signal<ApiError | null>(null);
  protected readonly notice = signal<string | null>(null);

  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());
  protected readonly canApprove = computed(() => {
    const v = this.view();
    return !!v?.video && !v.video.stale && v.projectStatus === 'VIDEO_REVIEW' && !this.running();
  });

  constructor() {
    effect(() => this.load(this.id()));
  }

  protected load(projectId = this.id()): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get(projectId).subscribe({
      next: (view) => {
        this.view.set(view);
        if (view.activeJobId) {
          this.jobId.set(view.activeJobId);
          this.jobEnded.set(false);
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.loading.set(false);
      },
    });
  }

  protected render(): void {
    this.busy.set('render');
    this.actionError.set(null);
    this.notice.set(null);
    this.api.render(this.id(), newIdempotencyKey()).subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.busy.set(null);
        this.ctx?.reload(); // header shows RENDERING
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected approve(): void {
    this.busy.set('approve');
    this.actionError.set(null);
    this.api.approve(this.id()).subscribe({
      next: () => {
        this.busy.set(null);
        this.notice.set('Video approved. Export and YouTube metadata come next.');
        this.ctx?.reload();
        this.load();
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED' && job.result) {
      this.notice.set(
        `Rendered ${job.result['scenes']} scenes, ${this.duration(Number(job.result['durationMs']))}.`,
      );
      this.jobId.set(null);
    } else {
      this.jobEnded.set(true);
    }
    this.ctx?.reload();
    this.load();
  }

  protected dismissJob(): void {
    this.jobId.set(null);
    this.jobEnded.set(false);
  }

  protected duration(ms: number): string {
    return formatDuration(Math.round(ms / 1000));
  }

  protected size(bytes: number): string {
    return bytes >= 1_048_576
      ? `${(bytes / 1_048_576).toFixed(1)} MB`
      : `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  private fail(err: unknown): void {
    this.actionError.set(toApiError(err));
    this.busy.set(null);
  }
}
