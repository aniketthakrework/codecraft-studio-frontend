import { DatePipe } from '@angular/common';
import { Component, DestroyRef, OnInit, computed, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable, forkJoin, of } from 'rxjs';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { ChannelApi } from '../../../core/api/channel-api';
import {
  AUDIENCE_LEVELS,
  AudienceLevel,
  Channel,
  Project,
  VIDEO_FORMATS,
  VISUAL_STYLES,
  VideoFormat,
  VisualStyle,
} from '../../../core/api/models';
import { ProjectApi } from '../../../core/api/project-api';
import { WORDS_PER_MINUTE, estimateSpokenWords, humanize } from '../../../shared/format';
import { StatePanel } from '../../../shared/state-panel';
import { StatusBadge } from '../../../shared/status-badge';

const LANGUAGE_PATTERN = /^[a-z]{2}(-[A-Z]{2})?$/;
const LOCKED_STATUSES = new Set(['EXPORTED', 'CANCELLED']);

/** Backend field name → form control name, where they differ. */
const SERVER_FIELD_MAP: Record<string, string> = { targetDurationSeconds: 'durationMinutes' };

@Component({
  selector: 'app-project-form',
  imports: [ReactiveFormsModule, RouterLink, DatePipe, StatePanel, StatusBadge],
  templateUrl: './project-form.html',
  styleUrl: './project-form.scss',
})
export class ProjectForm implements OnInit {
  /** Route param `:id` (bound via withComponentInputBinding); absent when creating. */
  readonly id = input<string>();

  private readonly fb = inject(NonNullableFormBuilder);
  private readonly projectApi = inject(ProjectApi);
  private readonly channelApi = inject(ChannelApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly formats = VIDEO_FORMATS;
  protected readonly audiences = AUDIENCE_LEVELS;
  protected readonly styles = VISUAL_STYLES;
  protected readonly humanize = humanize;
  protected readonly wpm = WORDS_PER_MINUTE;

  protected readonly form = this.fb.group({
    channelId: ['', Validators.required],
    title: ['', [Validators.required, Validators.maxLength(255)]],
    videoFormat: this.fb.control<VideoFormat>('LONG_FORM'),
    durationMinutes: [9, [Validators.required, Validators.min(0.5), Validators.max(120)]],
    language: ['en', [Validators.required, Validators.pattern(LANGUAGE_PATTERN)]],
    audienceLevel: this.fb.control<AudienceLevel>('INTERMEDIATE'),
    visualStyle: this.fb.control<VisualStyle>('MIXED'),
  });

  protected readonly isEdit = computed(() => !!this.id());
  protected readonly project = signal<Project | null>(null);
  protected readonly channels = signal<Channel[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<ApiError | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<ApiError | null>(null);
  protected readonly locked = computed(() => {
    const p = this.project();
    return !!p && LOCKED_STATUSES.has(p.status);
  });

  private readonly durationMinutes = toSignal(this.form.controls.durationMinutes.valueChanges, {
    initialValue: this.form.controls.durationMinutes.value,
  });
  protected readonly wordEstimate = computed(() =>
    estimateSpokenWords(Math.round((this.durationMinutes() || 0) * 60)),
  );

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.saveError.set(null);
    const id = this.id();
    const project$: Observable<Project | null> = id ? this.projectApi.get(id) : of(null);

    forkJoin({ channels: this.channelApi.list(), project: project$ })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ channels, project }) => {
          this.channels.set(channels);
          this.project.set(project);
          if (project) {
            this.populate(project);
          } else if (channels.length > 0) {
            this.form.patchValue({
              channelId: channels[0].id,
              language: channels[0].defaultLanguage,
            });
          }
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(toApiError(err));
          this.loading.set(false);
        },
      });
  }

  /** Suggest a sensible duration when switching between long-form and Shorts. */
  protected onFormatChange(): void {
    const { videoFormat, durationMinutes } = this.form.getRawValue();
    if (videoFormat === 'SHORT' && durationMinutes > 1) {
      this.form.controls.durationMinutes.setValue(1);
    } else if (videoFormat === 'LONG_FORM' && durationMinutes < 3) {
      this.form.controls.durationMinutes.setValue(9);
    }
  }

  protected submit(): void {
    if (this.form.invalid || this.locked()) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const targetDurationSeconds = Math.round(v.durationMinutes * 60);
    const existing = this.project();

    const request$ = existing
      ? this.projectApi.update(existing.id, {
          topicId: existing.topicId,
          title: v.title.trim(),
          videoFormat: v.videoFormat,
          targetDurationSeconds,
          language: v.language,
          audienceLevel: v.audienceLevel,
          visualStyle: v.visualStyle,
          version: existing.version,
        })
      : this.projectApi.create({
          channelId: v.channelId,
          title: v.title.trim(),
          videoFormat: v.videoFormat,
          targetDurationSeconds,
          language: v.language,
          audienceLevel: v.audienceLevel,
          visualStyle: v.visualStyle,
        });

    this.saving.set(true);
    this.saveError.set(null);
    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (saved) => this.router.navigate(['/projects', saved.id]),
      error: (err: unknown) => {
        const apiError = toApiError(err);
        this.applyServerErrors(apiError.fieldErrors);
        this.saveError.set(apiError);
        this.saving.set(false);
      },
    });
  }

  protected errorFor(name: string): string | null {
    const control: AbstractControl | null = this.form.get(name);
    if (!control?.touched || !control.errors) {
      return null;
    }
    const e = control.errors;
    if (e['server']) return e['server'];
    if (e['required']) return 'Required';
    if (e['maxlength']) return `At most ${e['maxlength'].requiredLength} characters`;
    if (e['min']) return `Must be at least ${e['min'].min}`;
    if (e['max']) return `Must be at most ${e['max'].max}`;
    if (e['pattern']) return 'Use a language code such as en or en-US';
    return 'Invalid value';
  }

  private populate(p: Project): void {
    this.form.reset({
      channelId: p.channelId,
      title: p.title,
      videoFormat: p.videoFormat,
      durationMinutes: p.targetDurationSeconds / 60,
      language: p.language,
      audienceLevel: p.audienceLevel,
      visualStyle: p.visualStyle,
    });
    this.form.controls.channelId.disable(); // channel is fixed after creation
    if (LOCKED_STATUSES.has(p.status)) {
      this.form.disable();
    }
  }

  private applyServerErrors(fieldErrors: Record<string, string>): void {
    for (const [field, message] of Object.entries(fieldErrors)) {
      const control = this.form.get(SERVER_FIELD_MAP[field] ?? field);
      if (control) {
        control.setErrors({ server: message });
        control.markAsTouched();
      }
    }
  }
}
