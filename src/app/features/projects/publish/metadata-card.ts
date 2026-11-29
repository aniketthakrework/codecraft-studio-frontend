import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { Job, MetadataView } from '../../../core/api/models';
import { PublishingApi } from '../../../core/api/publishing-api';
import { newIdempotencyKey } from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';

/** YouTube title, description, tags and hashtags: generate with AI, edit, copy. */
@Component({
  selector: 'app-metadata-card',
  imports: [ReactiveFormsModule, JobProgress],
  templateUrl: './metadata-card.html',
  styleUrl: './metadata-card.scss',
})
export class MetadataCard {
  readonly projectId = input.required<string>();

  private readonly api = inject(PublishingApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly view = signal<MetadataView | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly copied = signal<string | null>(null);

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(100)]],
    description: ['', [Validators.required, Validators.maxLength(4000)]],
    tags: [''],
    hashtags: [''],
    includeChapters: [true],
    includeSources: [true],
  });

  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());

  constructor() {
    effect(() => this.load(this.projectId()));
  }

  protected load(projectId = this.projectId()): void {
    this.api.metadata(projectId).subscribe({
      next: (view) => {
        this.view.set(view);
        if (view.activeJobId) {
          this.jobId.set(view.activeJobId);
          this.jobEnded.set(false);
        }
        const m = view.metadata;
        if (m) {
          this.form.reset({
            title: m.title,
            description: m.description,
            tags: m.tags.join(', '),
            hashtags: m.hashtags.join(' '),
            includeChapters: m.includeChapters,
            includeSources: m.includeSources,
          });
        }
      },
      error: (err: unknown) => this.error.set(toApiError(err)),
    });
  }

  protected generate(): void {
    const m = this.view()?.metadata;
    if (m?.edited && !confirm('Rewrite the metadata with AI? Your edits will be replaced.')) {
      return;
    }
    this.busy.set(true);
    this.error.set(null);
    this.api.generateMetadata(this.projectId(), newIdempotencyKey()).subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.busy.set(false);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED') {
      this.jobId.set(null);
    } else {
      this.jobEnded.set(true);
    }
    this.load();
  }

  protected pickTitle(title: string): void {
    this.form.controls.title.setValue(title);
    this.form.controls.title.markAsDirty();
  }

  protected save(): void {
    const m = this.view()?.metadata;
    if (!m) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.busy.set(true);
    this.error.set(null);
    this.api
      .updateMetadata(this.projectId(), {
        version: m.version,
        title: v.title.trim(),
        description: v.description.trim(),
        tags: v.tags
          .split(',')
          .map((t) => t.trim())
          .filter((t) => t),
        hashtags: v.hashtags
          .split(/\s+/)
          .map((h) => h.trim())
          .filter((h) => h)
          .map((h) => (h.startsWith('#') ? h : '#' + h)),
        includeChapters: v.includeChapters,
        includeSources: v.includeSources,
      })
      .subscribe({
        next: () => {
          this.busy.set(false);
          this.load();
        },
        error: (err: unknown) => this.fail(err),
      });
  }

  protected async copy(label: string, text: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      this.copied.set(label);
      setTimeout(() => this.copied.set(null), 1500);
    } catch {
      this.copied.set(null);
    }
  }

  protected tagChars(): number {
    return this.form.controls.tags.value.length;
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.error.set(toApiError(err));
  }
}
