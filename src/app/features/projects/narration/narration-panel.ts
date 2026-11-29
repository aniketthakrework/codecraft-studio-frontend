import { DecimalPipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { Job, NarrationView, SceneAudio, VoiceProfile } from '../../../core/api/models';
import { VoiceApi } from '../../../core/api/voice-api';
import { formatDuration, newIdempotencyKey } from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';
import { StatePanel } from '../../../shared/state-panel';

/** Narration tab: generate scene audio, listen, regenerate stale scenes, manage voice profiles. */
@Component({
  selector: 'app-narration-panel',
  imports: [ReactiveFormsModule, RouterLink, DecimalPipe, JobProgress, StatePanel],
  templateUrl: './narration-panel.html',
  styleUrl: './narration-panel.scss',
})
export class NarrationPanel {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(VoiceApi);
  private readonly fb = inject(NonNullableFormBuilder);

  protected readonly formatDuration = formatDuration;

  protected readonly view = signal<NarrationView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal<string | null>(null);
  protected readonly actionError = signal<ApiError | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly showProfiles = signal(false);
  /** Profile being edited: an id, 'new', or null. */
  protected readonly editingProfile = signal<string | null>(null);

  protected readonly profileControl = new FormControl<string>('', { nonNullable: true });

  protected readonly profileForm = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(100)]],
    voiceId: ['', Validators.maxLength(100)],
    modelId: ['', Validators.maxLength(100)],
    stability: [0.5],
    similarityBoost: [0.75],
    style: [0],
    speed: [1],
    speakerBoost: [true],
    makeDefault: [false],
  });

  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());
  protected readonly todo = computed(() => {
    const c = this.view()?.counts;
    return c ? c.missing + c.stale : 0;
  });
  protected readonly canGenerate = computed(
    () => !!this.view() && !this.view()!.blockedReason && !this.running(),
  );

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
        if (!view.profiles.some((p) => p.id === this.profileControl.value)) {
          this.profileControl.setValue(view.profiles.find((p) => p.isDefault)?.id ?? '');
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.loading.set(false);
      },
    });
  }

  protected generate(force: boolean): void {
    const v = this.view();
    if (!v) return;
    if (force && !v.providerFree) {
      const words = v.scenes.reduce((sum, s) => sum + s.wordCount, 0);
      if (
        !confirm(
          `Regenerate all ${v.counts.scenes} scenes (about ${words} words)? This is billed by ${v.provider}.`,
        )
      ) {
        return;
      }
    }
    this.startJob(() =>
      this.api.generate(
        this.id(),
        { voiceProfileId: this.profileControl.value || null, force },
        newIdempotencyKey(),
      ),
    );
  }

  protected regenerate(scene: SceneAudio): void {
    this.startJob(() =>
      this.api.regenerateScene(
        this.id(),
        scene.sceneId,
        this.profileControl.value || null,
        newIdempotencyKey(),
      ),
    );
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED' && job.result) {
      const r = job.result;
      this.notice.set(
        `Narrated ${r['generated']} scene(s), ${formatDuration(Math.round(Number(r['durationMs']) / 1000))} of audio.`,
      );
      this.jobId.set(null);
    } else {
      this.jobEnded.set(true);
    }
    this.load();
  }

  protected dismissJob(): void {
    this.jobId.set(null);
    this.jobEnded.set(false);
  }

  protected seconds(ms: number | null): string {
    return ms == null ? '—' : formatDuration(Math.round(ms / 1000));
  }

  // ---- voice profiles

  protected editProfile(profile: VoiceProfile | null): void {
    this.profileForm.reset({
      name: profile?.name ?? '',
      voiceId: profile?.voiceId ?? '',
      modelId: profile?.modelId ?? '',
      stability: profile?.settings.stability ?? 0.5,
      similarityBoost: profile?.settings.similarityBoost ?? 0.75,
      style: profile?.settings.style ?? 0,
      speed: profile?.settings.speed ?? 1,
      speakerBoost: profile?.settings.speakerBoost ?? true,
      makeDefault: profile?.isDefault ?? false,
    });
    this.editingProfile.set(profile?.id ?? 'new');
  }

  protected saveProfile(): void {
    if (this.profileForm.invalid) {
      this.profileForm.markAllAsTouched();
      return;
    }
    const v = this.profileForm.getRawValue();
    const editing = this.editingProfile();
    const existing = this.view()?.profiles.find((p) => p.id === editing);
    const request = {
      name: v.name.trim(),
      voiceId: v.voiceId.trim() || null,
      modelId: v.modelId.trim() || null,
      settings: {
        stability: Number(v.stability),
        similarityBoost: Number(v.similarityBoost),
        style: Number(v.style),
        speed: Number(v.speed),
        speakerBoost: v.speakerBoost,
      },
      makeDefault: v.makeDefault,
      version: existing?.version,
    };
    this.busy.set('profile');
    this.actionError.set(null);
    const call = existing
      ? this.api.updateProfile(existing.id, request)
      : this.api.createProfile(request);
    call.subscribe({
      next: (saved) => {
        this.busy.set(null);
        this.editingProfile.set(null);
        this.profileControl.setValue(saved.id);
        this.notice.set(
          existing
            ? `Saved “${saved.name}”. Scenes narrated with it are now out of date.`
            : `Created “${saved.name}”.`,
        );
        this.load();
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected deleteProfile(profile: VoiceProfile): void {
    if (!confirm(`Delete voice profile “${profile.name}”?`)) return;
    this.busy.set('profile');
    this.api.deleteProfile(profile.id).subscribe({
      next: () => {
        this.busy.set(null);
        this.load();
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  private startJob(call: () => Observable<Job>): void {
    this.busy.set('job');
    this.actionError.set(null);
    this.notice.set(null);
    call().subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.busy.set(null);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  private fail(err: unknown): void {
    this.actionError.set(toApiError(err));
    this.busy.set(null);
  }
}
