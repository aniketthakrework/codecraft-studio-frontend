import { DatePipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { AiApi } from '../../core/api/ai-api';
import { ApiError, toApiError } from '../../core/api/api-error';
import { DashboardApi } from '../../core/api/dashboard-api';
import { AiUsage, DashboardSummary, PROJECT_STATUSES, ProjectStatus } from '../../core/api/models';
import { StatusTone, formatDuration, humanize, statusTone } from '../../shared/format';
import { StatePanel } from '../../shared/state-panel';
import { StatusBadge } from '../../shared/status-badge';

interface Tile {
  label: string;
  value: number;
  tone: StatusTone | 'accent';
  hint: string;
}

interface PipelineSegment {
  status: ProjectStatus;
  label: string;
  count: number;
  percent: number;
  tone: StatusTone;
}

@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, StatusBadge, StatePanel],
  templateUrl: './dashboard.html',
  styleUrl: './dashboard.scss',
})
export class Dashboard {
  private readonly api = inject(DashboardApi);
  private readonly aiApi = inject(AiApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly summary = signal<DashboardSummary | null>(null);
  /** Optional: the dashboard still works if usage cannot be loaded. */
  protected readonly aiUsage = signal<AiUsage | null>(null);
  protected readonly aiSpentPercent = computed(() => {
    const u = this.aiUsage();
    if (!u || u.budgetInr <= 0) return 0;
    return Math.min(100, (u.spentInr / u.budgetInr) * 100);
  });
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly formatDuration = formatDuration;

  protected readonly tiles = computed<Tile[]>(() => {
    const s = this.summary();
    if (!s) {
      return [];
    }
    return [
      { label: 'Total projects', value: s.totalProjects, tone: 'accent', hint: 'All time' },
      { label: 'Drafts', value: s.drafts, tone: 'neutral', hint: 'Not started' },
      { label: 'In production', value: s.inProduction, tone: 'info', hint: 'Research → render' },
      {
        label: 'Awaiting approval',
        value: s.awaitingApproval,
        tone: 'warn',
        hint: 'Script or video review',
      },
      { label: 'Completed', value: s.completed, tone: 'success', hint: 'Approved or exported' },
      { label: 'Failed', value: s.failed, tone: 'danger', hint: 'Needs attention' },
    ];
  });

  protected readonly pipeline = computed<PipelineSegment[]>(() => {
    const s = this.summary();
    if (!s || s.totalProjects === 0) {
      return [];
    }
    return PROJECT_STATUSES.filter((status) => (s.byStatus[status] ?? 0) > 0).map((status) => ({
      status,
      label: humanize(status),
      count: s.byStatus[status],
      percent: (s.byStatus[status] / s.totalProjects) * 100,
      tone: statusTone(status),
    }));
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .get()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (summary) => {
          this.summary.set(summary);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(toApiError(err));
          this.loading.set(false);
        },
      });
    this.aiApi
      .usage()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (usage) => this.aiUsage.set(usage),
        error: () => this.aiUsage.set(null),
      });
  }
}
