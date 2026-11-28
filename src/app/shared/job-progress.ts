import { Component, InjectionToken, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
  Subject,
  catchError,
  defer,
  map,
  merge,
  of,
  repeat,
  switchMap,
  takeWhile,
  tap,
} from 'rxjs';
import { toApiError } from '../core/api/api-error';
import { JobApi } from '../core/api/job-api';
import { Job, isTerminal } from '../core/api/models';

/** Polling interval for job status; overridable in tests. */
export const JOB_POLL_INTERVAL_MS = new InjectionToken<number>('JOB_POLL_INTERVAL_MS', {
  factory: () => 1000,
});

/**
 * Live status of a background job: polls until it finishes, shows progress, retries and errors,
 * and offers cancel / retry. Emits `finished` once with the terminal job.
 */
@Component({
  selector: 'app-job-progress',
  template: `
    <div
      class="job"
      [attr.data-status]="job()?.status ?? 'QUEUED'"
      role="status"
      aria-live="polite"
    >
      <div class="row">
        <strong>{{ label() }}</strong>
        <span class="status mono">{{ statusText() }}</span>
      </div>
      <div
        class="bar"
        role="progressbar"
        aria-valuemin="0"
        aria-valuemax="100"
        [attr.aria-valuenow]="job()?.progress ?? 0"
      >
        <span [style.width.%]="job()?.progress ?? 0"></span>
      </div>
      @if (detail(); as text) {
        <p class="detail">{{ text }}</p>
      }
      @if (job()?.status === 'FAILED' && job()?.errorMessage) {
        <p class="error">{{ job()!.errorMessage }}</p>
      }
      @if (pollError()) {
        <p class="error">{{ pollError() }}</p>
      }
      <div class="actions">
        @if (canCancel()) {
          <button
            type="button"
            class="btn btn-ghost btn-sm"
            [disabled]="job()?.cancelRequested"
            (click)="cancel()"
          >
            {{ job()?.cancelRequested ? 'Cancelling…' : 'Cancel' }}
          </button>
        }
        @if (job()?.status === 'FAILED' || job()?.status === 'CANCELLED') {
          <button type="button" class="btn btn-sm" (click)="retry()">Retry</button>
        }
      </div>
    </div>
  `,
  styles: `
    .job {
      --tone: var(--info);
      padding: 14px 16px;
      border: 1px solid var(--border);
      border-radius: var(--radius);
      background: var(--bg-elev-2);
    }
    [data-status='SUCCEEDED'] {
      --tone: var(--success);
    }
    [data-status='FAILED'] {
      --tone: var(--danger);
    }
    [data-status='CANCELLED'] {
      --tone: var(--text-faint);
    }
    .row {
      display: flex;
      justify-content: space-between;
      gap: 12px;
      margin-bottom: 10px;
    }
    .status {
      font-size: 12px;
      color: var(--tone);
    }
    .bar {
      height: 6px;
      border-radius: 999px;
      background: var(--bg);
      overflow: hidden;
    }
    .bar span {
      display: block;
      height: 100%;
      background: var(--tone);
      transition: width 0.4s ease;
    }
    .detail,
    .error {
      margin: 8px 0 0;
      font-size: 13px;
      color: var(--text-muted);
    }
    .error {
      color: var(--danger);
    }
    .actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 8px;
    }
    .actions:empty {
      display: none;
    }
  `,
})
export class JobProgress {
  readonly jobId = input.required<string>();
  readonly label = input('Working…');
  readonly finished = output<Job>();

  private readonly api = inject(JobApi);
  private readonly interval = inject(JOB_POLL_INTERVAL_MS);
  private readonly restart$ = new Subject<string>();

  protected readonly job = signal<Job | null>(null);
  protected readonly pollError = signal<string | null>(null);

  protected readonly canCancel = computed(() => {
    const status = this.job()?.status;
    return status === 'QUEUED' || status === 'RUNNING';
  });

  protected readonly statusText = computed(() => {
    const j = this.job();
    if (!j) return 'Queued';
    switch (j.status) {
      case 'QUEUED':
        return j.attempts > 0
          ? `Retrying (attempt ${j.attempts + 1} of ${j.maxAttempts})`
          : 'Queued';
      case 'RUNNING':
        return `${j.progress}%`;
      case 'SUCCEEDED':
        return 'Done';
      case 'FAILED':
        return 'Failed';
      case 'CANCELLED':
        return 'Cancelled';
    }
  });

  protected readonly detail = computed(() => {
    const j = this.job();
    if (!j) return 'Waiting for a worker…';
    if (j.status === 'QUEUED' && j.attempts > 0 && j.errorMessage) {
      return `Last attempt failed: ${j.errorMessage}`;
    }
    return j.status === 'RUNNING' || j.status === 'QUEUED' ? j.progressMessage : null;
  });

  constructor() {
    merge(toObservable(this.jobId), this.restart$)
      .pipe(
        switchMap((id) =>
          // Sequential polling: the next request starts only after the previous one returned,
          // so a slow backend never gets overlapping or cancelled requests.
          defer(() => this.api.get(id)).pipe(
            repeat({ delay: this.interval }),
            takeWhile((job) => !isTerminal(job.status), true),
            map((job) => ({ job, error: null as string | null })),
            catchError((err: unknown) => of({ job: null, error: toApiError(err).message })),
          ),
        ),
        tap(({ job, error }) => {
          this.pollError.set(error);
          if (job) {
            this.job.set(job);
            if (isTerminal(job.status)) {
              this.finished.emit(job);
            }
          }
        }),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  protected cancel(): void {
    this.api.cancel(this.jobId()).subscribe({
      next: (job) => this.job.set(job),
      error: (err: unknown) => this.pollError.set(toApiError(err).message),
    });
  }

  protected retry(): void {
    this.api.retry(this.jobId()).subscribe({
      next: (job) => {
        this.job.set(job);
        this.restart$.next(job.id);
      },
      error: (err: unknown) => this.pollError.set(toApiError(err).message),
    });
  }
}
