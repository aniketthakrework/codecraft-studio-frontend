import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { ApiError, toApiError } from '../../core/api/api-error';
import {
  AUDIENCE_LEVELS,
  AudienceLevel,
  Job,
  Page,
  TOPIC_CATEGORIES,
  TOPIC_STATUSES,
  Topic,
  TopicCategory,
  TopicStatus,
} from '../../core/api/models';
import { TopicApi } from '../../core/api/topic-api';
import { humanize } from '../../shared/format';
import { StatePanel } from '../../shared/state-panel';
import { TopicCard } from './topic-card';
import { TopicForm } from './topic-form';
import { TopicGenerator } from './topic-generator';

const PAGE_SIZE = 24;

/** Topic Explorer: browse, generate, add and pick video topics. */
@Component({
  selector: 'app-topic-explorer',
  imports: [StatePanel, TopicCard, TopicGenerator, TopicForm],
  templateUrl: './topic-explorer.html',
  styleUrl: './topic-explorer.scss',
})
export class TopicExplorer {
  private readonly api = inject(TopicApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly search$ = new Subject<string>();

  protected readonly categories = TOPIC_CATEGORIES;
  protected readonly audiences = AUDIENCE_LEVELS;
  protected readonly statuses = TOPIC_STATUSES;
  protected readonly humanize = humanize;

  protected readonly category = signal<TopicCategory | null>(null);
  protected readonly difficulty = signal<AudienceLevel | null>(null);
  protected readonly status = signal<TopicStatus | null>('IDEA');
  protected readonly query = signal('');
  protected readonly pageIndex = signal(0);

  protected readonly page = signal<Page<Topic> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);

  protected readonly panel = signal<'generate' | 'add' | null>(null);
  protected readonly notice = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly busyId = signal<string | null>(null);

  constructor() {
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((q) => {
        this.query.set(q);
        this.pageIndex.set(0);
        this.load();
      });
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api
      .list({
        category: this.category(),
        difficulty: this.difficulty(),
        status: this.status(),
        q: this.query().trim() || null,
        page: this.pageIndex(),
        size: PAGE_SIZE,
      })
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

  protected onSearch(value: string): void {
    this.search$.next(value);
  }

  protected setFilter(kind: 'category' | 'difficulty' | 'status', value: string): void {
    const v = value || null;
    if (kind === 'category') this.category.set(v as TopicCategory | null);
    if (kind === 'difficulty') this.difficulty.set(v as AudienceLevel | null);
    if (kind === 'status') this.status.set(v as TopicStatus | null);
    this.pageIndex.set(0);
    this.load();
  }

  protected goTo(index: number): void {
    this.pageIndex.set(index);
    this.load();
  }

  protected togglePanel(panel: 'generate' | 'add'): void {
    this.panel.update((current) => (current === panel ? null : panel));
  }

  protected onGenerated(job: Job): void {
    if (job.status !== 'SUCCEEDED' || !job.result) {
      return; // the progress panel shows the failure
    }
    const created = Number(job.result['created'] ?? 0);
    const skipped = Number(job.result['skippedDuplicates'] ?? 0);
    this.notice.set(
      created === 0
        ? `No new ideas — all ${skipped} were already in your list.`
        : `Added ${created} new idea${created === 1 ? '' : 's'}` +
            (skipped ? ` (${skipped} duplicate${skipped === 1 ? '' : 's'} skipped).` : '.'),
    );
    this.status.set('IDEA');
    this.pageIndex.set(0);
    this.load();
  }

  protected onCreated(topic: Topic): void {
    this.panel.set(null);
    this.notice.set(`Added “${topic.title}”.`);
    this.status.set('IDEA');
    this.pageIndex.set(0);
    this.load();
  }

  protected use(topic: Topic): void {
    this.busyId.set(topic.id);
    this.actionError.set(null);
    this.api.select(topic.id).subscribe({
      next: (project) => this.router.navigate(['/projects', project.id, 'research']),
      error: (err: unknown) => {
        this.busyId.set(null);
        this.actionError.set(toApiError(err).message);
      },
    });
  }

  protected setArchived(topic: Topic, archived: boolean): void {
    this.busyId.set(topic.id);
    this.actionError.set(null);
    (archived ? this.api.archive(topic.id) : this.api.restore(topic.id)).subscribe({
      next: () => {
        this.busyId.set(null);
        this.load();
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.actionError.set(toApiError(err).message);
      },
    });
  }
}
