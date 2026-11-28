import { Component, inject, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toApiError } from '../../core/api/api-error';
import {
  AUDIENCE_LEVELS,
  AudienceLevel,
  Job,
  TOPIC_CATEGORIES,
  TopicCategory,
} from '../../core/api/models';
import { TopicApi } from '../../core/api/topic-api';
import { humanize, newIdempotencyKey } from '../../shared/format';
import { JobProgress } from '../../shared/job-progress';

/** Form that queues AI topic generation and shows the job's progress. */
@Component({
  selector: 'app-topic-generator',
  imports: [ReactiveFormsModule, JobProgress],
  template: `
    <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="card-header">
        <h2>Generate topic ideas</h2>
        <button type="button" class="btn btn-ghost btn-sm" (click)="closed.emit()">Close</button>
      </div>
      <div class="grid">
        <div class="field">
          <label for="gen-category">Category</label>
          <select id="gen-category" class="select" formControlName="category">
            <option value="">Any (mix)</option>
            @for (c of categories; track c) {
              <option [value]="c">{{ humanize(c) }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="gen-audience">Audience</label>
          <select id="gen-audience" class="select" formControlName="audienceLevel">
            <option value="">Any (mix)</option>
            @for (a of audiences; track a) {
              <option [value]="a">{{ humanize(a) }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="gen-count">How many</label>
          <input
            id="gen-count"
            class="input mono"
            type="number"
            min="1"
            max="10"
            formControlName="count"
          />
        </div>
        <div class="field focus">
          <label for="gen-focus">Focus (optional)</label>
          <input
            id="gen-focus"
            class="input"
            formControlName="focus"
            placeholder="e.g. Java collections internals"
          />
        </div>
      </div>
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      <div class="foot">
        <span class="faint hint">Existing topics are sent along so ideas are not repeated.</span>
        <button type="submit" class="btn btn-primary" [disabled]="submitting() || running()">
          {{ running() ? 'Generating…' : 'Generate ideas' }}
        </button>
      </div>
      @if (jobId(); as id) {
        <app-job-progress
          [jobId]="id"
          label="Generating topic ideas"
          (finished)="onFinished($event)"
        />
      }
    </form>
  `,
  styles: `
    .grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr)) minmax(0, 2fr);
      gap: 14px;
    }
    @media (max-width: 860px) {
      .grid {
        grid-template-columns: 1fr 1fr;
      }
      .focus {
        grid-column: 1 / -1;
      }
    }
    .foot {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      margin: 16px 0;
    }
    .hint {
      font-size: 12px;
    }
    .error {
      color: var(--danger);
      font-size: 13px;
    }
  `,
})
export class TopicGenerator {
  private readonly api = inject(TopicApi);
  private readonly fb = inject(NonNullableFormBuilder);

  /** Emitted when a generation job finishes (any terminal status). */
  readonly generated = output<Job>();
  readonly closed = output<void>();

  protected readonly categories = TOPIC_CATEGORIES;
  protected readonly audiences = AUDIENCE_LEVELS;
  protected readonly humanize = humanize;

  protected readonly form = this.fb.group({
    category: this.fb.control<TopicCategory | ''>(''),
    audienceLevel: this.fb.control<AudienceLevel | ''>(''),
    count: [6, [Validators.required, Validators.min(1), Validators.max(10)]],
    focus: ['', Validators.maxLength(300)],
  });

  protected readonly jobId = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly running = signal(false);
  protected readonly error = signal<string | null>(null);

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error.set('Choose between 1 and 10 ideas.');
      return;
    }
    const v = this.form.getRawValue();
    this.submitting.set(true);
    this.error.set(null);
    this.api
      .generate(
        {
          category: v.category || null,
          audienceLevel: v.audienceLevel || null,
          count: v.count,
          focus: v.focus.trim() || null,
        },
        newIdempotencyKey(),
      )
      .subscribe({
        next: (job) => {
          this.jobId.set(job.id);
          this.running.set(true);
          this.submitting.set(false);
        },
        error: (err: unknown) => {
          this.error.set(toApiError(err).message);
          this.submitting.set(false);
        },
      });
  }

  protected onFinished(job: Job): void {
    this.running.set(false);
    this.generated.emit(job);
  }
}
