import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { PROJECT_STATUSES, Page, Project, ProjectStatus } from '../../../core/api/models';
import { ProjectApi } from '../../../core/api/project-api';
import { formatDuration, humanize } from '../../../shared/format';
import { StatePanel } from '../../../shared/state-panel';
import { StatusBadge } from '../../../shared/status-badge';

const PAGE_SIZE = 20;

@Component({
  selector: 'app-project-list',
  imports: [RouterLink, DatePipe, StatusBadge, StatePanel],
  templateUrl: './project-list.html',
  styleUrl: './project-list.scss',
})
export class ProjectList {
  private readonly api = inject(ProjectApi);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly statuses = PROJECT_STATUSES;
  protected readonly humanize = humanize;
  protected readonly formatDuration = formatDuration;

  protected readonly status = signal<ProjectStatus | null>(null);
  protected readonly pageIndex = signal(0);
  protected readonly page = signal<Page<Project> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  /** Row awaiting delete confirmation, and the result of the last delete. */
  protected readonly confirmingId = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);

  constructor() {
    this.load();
  }

  protected onStatusChange(value: string): void {
    this.status.set(value ? (value as ProjectStatus) : null);
    this.pageIndex.set(0);
    this.load();
  }

  protected goTo(index: number): void {
    this.pageIndex.set(index);
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list({ status: this.status(), page: this.pageIndex(), size: PAGE_SIZE })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (page) => {
          this.page.set(page);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(toApiError(err));
          this.loading.set(false);
        },
      });
  }

  protected delete(project: Project): void {
    this.actionError.set(null);
    this.api
      .delete(project.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.confirmingId.set(null);
          // step back a page if we just removed the last row on it
          const current = this.page();
          if (current && current.content.length === 1 && this.pageIndex() > 0) {
            this.pageIndex.update((i) => i - 1);
          }
          this.load();
        },
        error: (err: unknown) => {
          this.confirmingId.set(null);
          this.actionError.set(toApiError(err).message);
        },
      });
  }
}
