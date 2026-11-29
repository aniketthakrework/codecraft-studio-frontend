import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, input, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  FormGroup,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ApiError, toApiError } from '../../../core/api/api-error';
import {
  Job,
  ProjectStatus,
  SCRIPT_SECTION_KINDS,
  ScriptFactRef,
  ScriptSectionKind,
  ScriptVersion,
  ScriptView,
} from '../../../core/api/models';
import { ScriptApi } from '../../../core/api/script-api';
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

type SectionForm = FormGroup<{
  kind: FormControl<ScriptSectionKind>;
  heading: FormControl<string>;
  narration: FormControl<string>;
  factIds: FormControl<string[]>;
}>;

const SCRIPTABLE: ProjectStatus[] = [
  'RESEARCH_READY',
  'SCRIPT_REVIEW',
  'SCRIPT_APPROVED',
  'REQUIRES_REVISION',
  'FAILED',
];

/** Script tab: generate from verified facts, edit sections, rewrite one section, approve, history. */
@Component({
  selector: 'app-script-editor',
  imports: [ReactiveFormsModule, DatePipe, RouterLink, JobProgress, StatePanel],
  templateUrl: './script-editor.html',
  styleUrl: './script-editor.scss',
})
export class ScriptEditor {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(ScriptApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ctx = inject(ProjectContext, { optional: true });

  protected readonly humanize = humanize;
  protected readonly formatDuration = formatDuration;
  protected readonly countWords = countWords;
  protected readonly kinds = SCRIPT_SECTION_KINDS;

  protected readonly view = signal<ScriptView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly jobId = signal<string | null>(null);
  protected readonly jobEnded = signal(false);
  protected readonly busy = signal<string | null>(null);
  protected readonly actionError = signal<ApiError | null>(null);
  protected readonly notice = signal<string | null>(null);
  /** An older version opened read-only from the history list. */
  protected readonly viewing = signal<ScriptVersion | null>(null);
  /** 'all' = whole-script instructions panel open; a number = that section's rewrite panel. */
  protected readonly prompting = signal<'all' | number | null>(null);
  protected readonly instructions = new FormControl('', {
    nonNullable: true,
    validators: Validators.maxLength(2000),
  });

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(300)]],
    changeNote: ['', Validators.maxLength(500)],
    sections: this.fb.array<SectionForm>([]),
  });

  /** Form value and dirtiness mirrored into signals for computed stats. */
  private readonly formValue = signal(this.form.getRawValue());
  protected readonly dirty = signal(false);

  protected get sections(): FormArray<SectionForm> {
    return this.form.controls.sections;
  }

  protected readonly current = computed(() => this.view()?.current ?? null);
  protected readonly running = computed(() => !!this.jobId() && !this.jobEnded());

  protected readonly words = computed(() =>
    this.formValue().sections.reduce((sum, s) => sum + countWords(s.narration), 0),
  );
  protected readonly seconds = computed(() =>
    estimateSeconds(this.words(), this.view()?.wordsPerMinute),
  );
  /** Within ±10% of the target length counts as on target. */
  protected readonly lengthTone = computed(() => {
    const target = this.view()?.targetWords ?? 0;
    if (!target) return 'ok';
    const ratio = this.words() / target;
    return ratio < 0.9 ? 'short' : ratio > 1.1 ? 'long' : 'ok';
  });

  /** Facts numbered as the research tab lists them. */
  protected readonly factIndex = computed(() => {
    const map = new Map<string, { n: number; fact: ScriptFactRef }>();
    (this.view()?.facts ?? []).forEach((fact, i) => map.set(fact.id, { n: i + 1, fact }));
    return map;
  });
  protected readonly usedFacts = computed(() => {
    const used = new Set(this.formValue().sections.flatMap((s) => s.factIds));
    return (this.view()?.facts ?? []).filter(
      (f) => f.verificationStatus === 'VERIFIED' && used.has(f.id),
    ).length;
  });

  protected readonly canGenerate = computed(() => {
    const v = this.view();
    return (
      !!v && !this.running() && v.verifiedFactCount > 0 && SCRIPTABLE.includes(v.projectStatus)
    );
  });
  protected readonly canApprove = computed(() => {
    const v = this.view();
    return (
      !!v?.current &&
      v.current.status === 'DRAFT' &&
      v.projectStatus === 'SCRIPT_REVIEW' &&
      !this.dirty() &&
      !this.running()
    );
  });

  constructor() {
    this.form.valueChanges.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => {
      this.formValue.set(this.form.getRawValue());
      this.dirty.set(this.form.dirty);
    });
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
        this.resetForm(view.current);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.loading.set(false);
      },
    });
  }

  /** Whole script (`'all'`) or one section (index). */
  protected generate(target: 'all' | number): void {
    const instructions = this.instructions.value.trim() || null;
    this.run('generate', () =>
      this.api.generate(
        this.id(),
        { sectionIndex: target === 'all' ? null : target, instructions },
        newIdempotencyKey(),
      ),
    );
  }

  protected togglePrompt(target: 'all' | number): void {
    this.instructions.reset();
    this.prompting.set(this.prompting() === target ? null : target);
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED' && job.result) {
      const r = job.result;
      const dropped = Number(r['droppedFactRefs'] ?? 0);
      this.notice.set(
        `Version ${r['versionNumber']} written — ${r['wordCount']} words in ${r['sections']} sections.` +
          (dropped ? ` ${dropped} citation(s) to facts it was not given were dropped.` : ''),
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
    this.form.enable();
  }

  protected save(): void {
    const current = this.current();
    if (!current) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.mutate(
      'save',
      () =>
        this.api.update(this.id(), {
          version: current.version,
          title: v.title.trim(),
          changeNote: v.changeNote.trim() || null,
          sections: v.sections.map((s) => ({
            kind: s.kind,
            heading: s.heading.trim(),
            narration: s.narration.trim(),
            factIds: s.factIds,
          })),
        }),
      (saved) =>
        saved.versionNumber === current.versionNumber
          ? `Saved version ${saved.versionNumber}.`
          : `Saved as version ${saved.versionNumber}; version ${current.versionNumber} is kept in the history.`,
    );
  }

  protected discard(): void {
    this.resetForm(this.current());
  }

  protected approve(): void {
    const current = this.current();
    if (!current) return;
    this.mutate(
      'approve',
      () => this.api.approve(this.id(), current.version),
      (v) => `Version ${v.versionNumber} approved. Scenes come next.`,
    );
  }

  protected open(versionNumber: number): void {
    if (versionNumber === this.current()?.versionNumber) {
      this.viewing.set(null);
      return;
    }
    this.busy.set('open');
    this.api.version(this.id(), versionNumber).subscribe({
      next: (v) => {
        this.viewing.set(v);
        this.busy.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err));
        this.busy.set(null);
      },
    });
  }

  protected restore(versionNumber: number): void {
    this.mutate(
      'restore',
      () => this.api.restore(this.id(), versionNumber),
      (v) => `Version ${versionNumber} restored as version ${v.versionNumber}.`,
    );
  }

  // ---- section editing

  protected move(index: number, delta: -1 | 1): void {
    const target = index + delta;
    if (target < 0 || target >= this.sections.length) return;
    const control = this.sections.at(index);
    this.sections.removeAt(index, { emitEvent: false });
    this.sections.insert(target, control);
    this.sections.markAsDirty();
    this.formValue.set(this.form.getRawValue());
    this.dirty.set(true);
  }

  protected remove(index: number): void {
    this.sections.removeAt(index);
    this.sections.markAsDirty();
    this.dirty.set(true);
  }

  protected addAfter(index: number): void {
    this.sections.insert(index + 1, this.sectionGroup('EXPLANATION', '', '', []));
    this.sections.markAsDirty();
    this.dirty.set(true);
  }

  protected removeFact(index: number, factId: string): void {
    const control = this.sections.at(index).controls.factIds;
    control.setValue(control.value.filter((id) => id !== factId));
    control.markAsDirty();
  }

  protected kindLabel(kind: ScriptSectionKind): string {
    return kind === 'USE_CASE' ? 'Use case' : humanize(kind);
  }

  protected originLabel(v: { origin: string; basedOnVersion?: number | null }): string {
    switch (v.origin) {
      case 'GENERATED':
        return 'AI generated';
      case 'SECTION_REGENERATED':
        return 'Section rewritten';
      case 'EDITED':
        return 'Edited by you';
      default:
        return 'Restored';
    }
  }

  // ---- helpers

  private resetForm(version: ScriptVersion | null): void {
    this.sections.clear({ emitEvent: false });
    for (const s of version?.sections ?? []) {
      this.sections.push(this.sectionGroup(s.kind, s.heading, s.narration, s.factIds), {
        emitEvent: false,
      });
    }
    this.form.reset({ title: version?.title ?? '', changeNote: '' }, { emitEvent: false });
    this.form.markAsPristine();
    this.formValue.set(this.form.getRawValue());
    this.dirty.set(false);
    this.prompting.set(null);
    const locked = this.running() || this.view()?.projectStatus === 'SCRIPT_GENERATING' || !version;
    if (locked) {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
  }

  private sectionGroup(
    kind: ScriptSectionKind,
    heading: string,
    narration: string,
    factIds: string[],
  ): SectionForm {
    return this.fb.group({
      kind: this.fb.control(kind),
      heading: this.fb.control(heading, [Validators.required, Validators.maxLength(200)]),
      narration: this.fb.control(narration, [Validators.required, Validators.maxLength(12000)]),
      factIds: this.fb.control<string[]>(factIds),
    });
  }

  /** Starts a job and shows its progress. */
  private run(key: string, call: () => ReturnType<ScriptApi['generate']>) {
    this.busy.set(key);
    this.actionError.set(null);
    this.notice.set(null);
    return call().subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.prompting.set(null);
        this.viewing.set(null);
        this.form.disable({ emitEvent: false });
        this.busy.set(null);
        this.ctx?.reload(); // header shows SCRIPT_GENERATING
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err));
        this.busy.set(null);
      },
    });
  }

  private mutate(
    key: string,
    call: () => ReturnType<ScriptApi['update']>,
    message: (v: ScriptVersion) => string,
  ): void {
    this.busy.set(key);
    this.actionError.set(null);
    this.notice.set(null);
    call().subscribe({
      next: (v) => {
        this.notice.set(message(v));
        this.viewing.set(null);
        this.busy.set(null);
        this.ctx?.reload();
        this.load();
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err));
        this.busy.set(null);
      },
    });
  }
}
