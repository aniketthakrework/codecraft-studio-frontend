import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable } from 'rxjs';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { Job, SceneVisual, VisualKind, VisualType, VisualsView } from '../../../core/api/models';
import { VisualApi } from '../../../core/api/visual-api';
import { newIdempotencyKey } from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';
import { StatePanel } from '../../../shared/state-panel';

const KIND_LABELS: Record<VisualKind, string> = {
  CODE_CARD: 'Code card',
  AI_DIAGRAM: 'AI diagram',
  AI_ANIMATION: 'AI animation',
  AI_IMAGE: 'Illustration',
  PLACEHOLDER: 'Placeholder',
};

const TYPE_LABELS: Record<VisualType, string> = {
  PRESENTER: 'Presenter',
  ANIMATION: 'Animation',
  DIAGRAM: 'Diagram',
  CODE_DEMO: 'Code demo',
  IMAGE: 'Image',
  VIDEO_CLIP: 'Video clip',
};

/** Visuals tab: draw scene frames, browse them, open one large, redraw stale scenes. */
@Component({
  selector: 'app-visual-gallery',
  imports: [RouterLink, JobProgress, StatePanel],
  templateUrl: './visual-gallery.html',
  styleUrl: './visual-gallery.scss',
})
export class VisualGallery {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(VisualApi);

  protected readonly kindLabel = (k: VisualKind | null) => (k ? KIND_LABELS[k] : 'Not drawn');
  protected readonly typeLabel = (t: VisualType) => TYPE_LABELS[t];

  protected readonly view = signal<VisualsView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal(false);
  protected readonly actionError = signal<ApiError | null>(null);
  protected readonly notice = signal<string | null>(null);
  /** Scene open in the large preview, and which of its frames is shown. */
  protected readonly openId = signal<string | null>(null);
  protected readonly frameIndex = signal(0);

  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());
  protected readonly todo = computed(() => {
    const c = this.view()?.counts;
    return c ? c.missing + c.stale : 0;
  });
  protected readonly canGenerate = computed(
    () => !!this.view() && !this.view()!.blockedReason && !this.running(),
  );
  protected readonly open = computed(
    () => this.view()?.scenes.find((s) => s.sceneId === this.openId()) ?? null,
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
    if (
      force &&
      v &&
      !confirm(
        `Redraw all ${v.counts.scenes} scenes? AI diagrams and animations are billed per scene.`,
      )
    ) {
      return;
    }
    this.startJob(() => this.api.generate(this.id(), force, newIdempotencyKey()));
  }

  protected regenerate(scene: SceneVisual): void {
    this.startJob(() => this.api.regenerateScene(this.id(), scene.sceneId, newIdempotencyKey()));
  }

  protected show(scene: SceneVisual, frame = 0): void {
    this.openId.set(scene.sceneId);
    this.frameIndex.set(frame);
  }

  protected step(delta: -1 | 1): void {
    const scenes = (this.view()?.scenes ?? []).filter((s) => s.frames.length);
    const i = scenes.findIndex((s) => s.sceneId === this.openId());
    const next = scenes[i + delta];
    if (next) this.show(next);
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED' && job.result) {
      this.notice.set(`Drew ${job.result['scenes']} scene(s), ${job.result['frames']} frame(s).`);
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

  private startJob(call: () => Observable<Job>): void {
    this.busy.set(true);
    this.actionError.set(null);
    this.notice.set(null);
    call().subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.busy.set(false);
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err));
        this.busy.set(false);
      },
    });
  }
}
