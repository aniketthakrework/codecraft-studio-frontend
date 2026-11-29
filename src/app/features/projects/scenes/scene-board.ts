import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import {
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Observable, startWith } from 'rxjs';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { Job, Scene, ScenesView, VISUAL_TYPES, VisualType } from '../../../core/api/models';
import { SceneApi } from '../../../core/api/scene-api';
import {
  countWords,
  estimateSeconds,
  formatDuration,
  humanize,
  newIdempotencyKey,
} from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';
import { StatePanel } from '../../../shared/state-panel';
import { ProjectContext } from '../workspace/project-context';

const VISUAL_LABELS: Record<VisualType, string> = {
  PRESENTER: 'Presenter',
  ANIMATION: 'Animation',
  DIAGRAM: 'Diagram',
  CODE_DEMO: 'Code demo',
  IMAGE: 'Image',
  VIDEO_CLIP: 'Video clip',
};

/** Scenes tab: plan scenes from the approved script, edit, reorder and re-plan one scene. */
@Component({
  selector: 'app-scene-board',
  imports: [ReactiveFormsModule, RouterLink, JobProgress, StatePanel],
  templateUrl: './scene-board.html',
  styleUrl: './scene-board.scss',
})
export class SceneBoard {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(SceneApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ctx = inject(ProjectContext, { optional: true });

  protected readonly formatDuration = formatDuration;
  protected readonly visualTypes = VISUAL_TYPES;
  protected readonly visualLabel = (t: VisualType) => VISUAL_LABELS[t];

  protected readonly view = signal<ScenesView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal<string | null>(null);
  protected readonly actionError = signal<ApiError | null>(null);
  protected readonly notice = signal<string | null>(null);
  /** 'all' = plan panel open; a scene id = that scene's re-plan panel. */
  protected readonly prompting = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly selectedId = signal<string | null>(null);

  protected readonly instructions = new FormControl('', {
    nonNullable: true,
    validators: Validators.maxLength(2000),
  });

  protected readonly editForm = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    visualType: this.fb.control<VisualType>('DIAGRAM'),
    narration: ['', [Validators.required, Validators.maxLength(4000)]],
    visualPrompt: ['', [Validators.required, Validators.maxLength(4000)]],
    codeSnippet: ['', Validators.maxLength(8000)],
    codeLanguage: ['', Validators.maxLength(30)],
    requiredAssets: [''],
  });
  private readonly editNarration = toSignal(
    this.editForm.controls.narration.valueChanges.pipe(startWith('')) as Observable<string>,
    { initialValue: '' },
  );
  private readonly editType = toSignal(
    this.editForm.controls.visualType.valueChanges as Observable<VisualType>,
    { initialValue: 'DIAGRAM' as VisualType },
  );
  protected readonly editWords = computed(() => countWords(this.editNarration()));
  protected readonly editSeconds = computed(() => Math.max(2, estimateSeconds(this.editWords())));
  protected readonly showCode = computed(
    () => this.editType() === 'CODE_DEMO' || !!this.editForm.controls.codeSnippet.value,
  );

  protected readonly scenes = computed(() => this.view()?.scenes ?? []);
  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());
  protected readonly canPlan = computed(
    () => !!this.view() && !this.view()!.blockedReason && !this.running(),
  );
  protected readonly lengthTone = computed(() => {
    const v = this.view();
    if (!v || !v.targetSeconds || !v.scenes.length) return 'ok';
    const ratio = v.totalSeconds / v.targetSeconds;
    return ratio < 0.9 ? 'short' : ratio > 1.1 ? 'long' : 'ok';
  });
  protected readonly typeCounts = computed(() =>
    VISUAL_TYPES.map((type) => ({
      type,
      count: this.scenes().filter((s) => s.visualType === type).length,
    })).filter((t) => t.count > 0),
  );
  protected readonly editedCount = computed(() => this.scenes().filter((s) => s.edited).length);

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

  protected togglePrompt(target: string): void {
    this.instructions.reset();
    this.prompting.set(this.prompting() === target ? null : target);
  }

  protected plan(): void {
    this.startJob(() =>
      this.api.plan(this.id(), this.instructions.value.trim() || null, newIdempotencyKey()),
    );
  }

  protected replan(scene: Scene): void {
    this.startJob(() =>
      this.api.replan(
        this.id(),
        scene.id,
        this.instructions.value.trim() || null,
        newIdempotencyKey(),
      ),
    );
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED' && job.result) {
      const r = job.result;
      this.notice.set(
        r['sceneId']
          ? `Scene ${r['sequenceNumber']} re-planned as ${humanize(String(r['visualType']))}.`
          : `Planned ${r['scenes']} scenes, ${formatDuration(Number(r['totalSeconds']))} in total.`,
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

  protected select(scene: Scene): void {
    this.selectedId.set(scene.id);
    document.getElementById('scene-' + scene.id)?.scrollIntoView?.({ behavior: 'smooth' });
  }

  protected edit(scene: Scene): void {
    this.prompting.set(null);
    this.editForm.reset({
      title: scene.title,
      visualType: scene.visualType,
      narration: scene.narration,
      visualPrompt: scene.visualPrompt,
      codeSnippet: scene.codeSnippet ?? '',
      codeLanguage: scene.codeLanguage ?? '',
      requiredAssets: scene.requiredAssets.join('\n'),
    });
    this.editingId.set(scene.id);
  }

  protected save(scene: Scene): void {
    if (this.editForm.invalid) {
      this.editForm.markAllAsTouched();
      return;
    }
    const v = this.editForm.getRawValue();
    this.busy.set(scene.id);
    this.actionError.set(null);
    this.api
      .update(this.id(), scene.id, {
        version: scene.version,
        title: v.title.trim(),
        visualType: v.visualType,
        narration: v.narration.trim(),
        visualPrompt: v.visualPrompt.trim(),
        codeSnippet: v.codeSnippet.trim() || null,
        codeLanguage: v.codeLanguage.trim() || null,
        requiredAssets: v.requiredAssets
          .split('\n')
          .map((a) => a.trim())
          .filter((a) => a.length > 0),
      })
      .subscribe({
        next: (updated) => {
          this.replaceScene(updated);
          this.editingId.set(null);
          this.busy.set(null);
        },
        error: (err: unknown) => this.fail(err),
      });
  }

  protected move(index: number, delta: -1 | 1): void {
    const ids = this.scenes().map((s) => s.id);
    const target = index + delta;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    this.busy.set('order');
    this.actionError.set(null);
    this.api.reorder(this.id(), ids).subscribe({
      next: (view) => {
        this.view.set(view);
        this.busy.set(null);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  protected remove(scene: Scene): void {
    if (!confirm(`Delete scene ${scene.sequenceNumber} “${scene.title}”?`)) return;
    this.busy.set(scene.id);
    this.actionError.set(null);
    this.api.delete(this.id(), scene.id).subscribe({
      next: () => {
        this.busy.set(null);
        this.load();
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  /** Segment width in the timeline, as a share of the total duration. */
  protected share(scene: Scene): number {
    const total = this.view()?.totalSeconds || 1;
    return (scene.durationSeconds / total) * 100;
  }

  private startJob(call: () => Observable<Job>): void {
    if (
      this.prompting() === 'all' &&
      this.scenes().length &&
      !confirm(
        `Re-planning replaces all ${this.scenes().length} scenes` +
          (this.editedCount() ? `, including ${this.editedCount()} you edited.` : '.'),
      )
    ) {
      return;
    }
    this.busy.set('job');
    this.actionError.set(null);
    this.notice.set(null);
    call().subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.prompting.set(null);
        this.editingId.set(null);
        this.busy.set(null);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  private replaceScene(updated: Scene): void {
    this.view.update((v) => {
      if (!v) return v;
      const scenes = v.scenes.map((s) => (s.id === updated.id ? updated : s));
      return {
        ...v,
        scenes,
        totalSeconds: scenes.reduce((sum, s) => sum + s.durationSeconds, 0),
        sceneWordCount: scenes.reduce((sum, s) => sum + s.wordCount, 0),
      };
    });
  }

  private fail(err: unknown): void {
    this.actionError.set(toApiError(err));
    this.busy.set(null);
  }
}
