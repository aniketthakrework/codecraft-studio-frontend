import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError, toApiError } from '../../../core/api/api-error';
import {
  Job,
  ProjectStatus,
  Research,
  ResearchFact,
  ResearchSource,
  VerificationStatus,
} from '../../../core/api/models';
import { ResearchApi } from '../../../core/api/research-api';
import { humanize, newIdempotencyKey } from '../../../shared/format';
import { JobProgress } from '../../../shared/job-progress';
import { StatePanel } from '../../../shared/state-panel';
import { ProjectContext } from '../workspace/project-context';

type FactFilter = 'ALL' | VerificationStatus;

const STARTABLE: ProjectStatus[] = ['DRAFT', 'RESEARCH_READY', 'REQUIRES_REVISION', 'FAILED'];

/** Research tab: run grounded research, review facts, curate sources. */
@Component({
  selector: 'app-research-panel',
  imports: [ReactiveFormsModule, DatePipe, JobProgress, StatePanel],
  templateUrl: './research-panel.html',
  styleUrl: './research-panel.scss',
})
export class ResearchPanel {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(ResearchApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly ctx = inject(ProjectContext, { optional: true });

  protected readonly humanize = humanize;
  protected readonly research = signal<Research | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly jobId = signal<string | null>(null);
  /** The shown job finished without success (failed/cancelled): keep it visible until dismissed. */
  protected readonly jobEnded = signal(false);
  protected readonly starting = signal(false);
  protected readonly busyId = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly filter = signal<FactFilter>('ALL');
  protected readonly showAddSource = signal(false);

  protected readonly sourceForm = this.fb.group({
    url: [
      '',
      [Validators.required, Validators.maxLength(2000), Validators.pattern(/^https?:\/\/.+/i)],
    ],
    title: ['', Validators.maxLength(500)],
  });

  /** Sources numbered in list order; facts show which one they cite. */
  protected readonly sourceIndex = computed(() => {
    const map = new Map<string, { n: number; source: ResearchSource }>();
    (this.research()?.sources ?? []).forEach((source, i) =>
      map.set(source.id, { n: i + 1, source }),
    );
    return map;
  });

  protected readonly counts = computed(() => {
    const facts = this.research()?.facts ?? [];
    const by = (s: VerificationStatus) => facts.filter((f) => f.verificationStatus === s).length;
    return {
      total: facts.length,
      PENDING: by('PENDING'),
      VERIFIED: by('VERIFIED'),
      REJECTED: by('REJECTED'),
    };
  });

  protected readonly filters: { key: FactFilter; label: string }[] = [
    { key: 'ALL', label: 'All' },
    { key: 'PENDING', label: 'To review' },
    { key: 'VERIFIED', label: 'Verified' },
    { key: 'REJECTED', label: 'Rejected' },
  ];

  protected countFor(key: FactFilter): number {
    const c = this.counts();
    return key === 'ALL' ? c.total : c[key];
  }

  protected readonly visibleFacts = computed(() => {
    const f = this.filter();
    const facts = this.research()?.facts ?? [];
    return f === 'ALL' ? facts : facts.filter((fact) => fact.verificationStatus === f);
  });

  protected readonly canStart = computed(() => {
    const r = this.research();
    return !!r && (!this.jobId() || this.jobEnded()) && STARTABLE.includes(r.projectStatus);
  });

  protected readonly hasResearch = computed(() => (this.research()?.facts.length ?? 0) > 0);

  constructor() {
    effect(() => this.load(this.id()));
  }

  protected load(projectId = this.id()): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get(projectId).subscribe({
      next: (research) => {
        this.research.set(research);
        // Resume progress display if a run is already going (e.g. after a page reload).
        if (research.activeJobId) {
          this.jobId.set(research.activeJobId);
        }
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.loading.set(false);
      },
    });
  }

  protected start(): void {
    this.starting.set(true);
    this.actionError.set(null);
    this.notice.set(null);
    this.api.start(this.id(), newIdempotencyKey()).subscribe({
      next: (job) => {
        this.jobId.set(job.id);
        this.jobEnded.set(false);
        this.starting.set(false);
        this.ctx?.reload(); // header shows RESEARCHING
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err).message);
        this.starting.set(false);
      },
    });
  }

  protected onFinished(job: Job): void {
    if (job.status === 'SUCCEEDED' && job.result) {
      const r = job.result;
      this.notice.set(
        `Read ${r['sourcesRead']} source(s) and drafted ${r['facts']} fact(s) — ` +
          `${r['sourcedFacts']} cited, ${r['aiExplanations']} AI explanation(s). Review them below.`,
      );
      this.jobId.set(null);
    } else {
      this.jobEnded.set(true); // progress panel shows the error and a Retry button
    }
    this.ctx?.reload();
    this.load();
  }

  protected dismissJob(): void {
    this.jobId.set(null);
    this.jobEnded.set(false);
  }

  protected review(fact: ResearchFact, status: VerificationStatus): void {
    this.busyId.set(fact.id);
    this.actionError.set(null);
    this.api.reviewFact(this.id(), fact.id, status).subscribe({
      next: (updated) => {
        this.research.update((r) =>
          r ? { ...r, facts: r.facts.map((f) => (f.id === updated.id ? updated : f)) } : r,
        );
        this.busyId.set(null);
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err).message);
        this.busyId.set(null);
      },
    });
  }

  protected addSource(): void {
    if (this.sourceForm.invalid) {
      this.sourceForm.markAllAsTouched();
      return;
    }
    const v = this.sourceForm.getRawValue();
    this.busyId.set('new-source');
    this.actionError.set(null);
    this.api.addSource(this.id(), { url: v.url.trim(), title: v.title.trim() || null }).subscribe({
      next: () => {
        this.sourceForm.reset();
        this.showAddSource.set(false);
        this.busyId.set(null);
        this.notice.set('Source added. It will be read on the next research run.');
        this.load();
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err).message);
        this.busyId.set(null);
      },
    });
  }

  protected removeSource(source: ResearchSource): void {
    this.busyId.set(source.id);
    this.actionError.set(null);
    this.api.deleteSource(this.id(), source.id).subscribe({
      next: () => {
        this.busyId.set(null);
        this.load();
      },
      error: (err: unknown) => {
        this.actionError.set(toApiError(err).message);
        this.busyId.set(null);
      },
    });
  }

  protected host(url: string): string {
    try {
      return new URL(url).hostname.replace(/^www\./, '');
    } catch {
      return url;
    }
  }

  protected linkLabel(source: ResearchSource): string {
    switch (source.linkStatus) {
      case 'OK':
        return 'Read';
      case 'BROKEN':
        return source.httpStatus ? `Unreachable (${source.httpStatus})` : 'Unreachable';
      case 'BLOCKED':
        return 'Not on allow-list';
      case 'UNCHECKED':
        return 'Read on next run';
    }
  }
}
