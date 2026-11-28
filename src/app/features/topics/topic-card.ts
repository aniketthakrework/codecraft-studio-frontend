import { Component, computed, input, output } from '@angular/core';
import { Topic } from '../../core/api/models';
import { categoryLabel, humanize } from '../../shared/format';

/** One topic idea with its actions. Stateless: the explorer performs the calls. */
@Component({
  selector: 'app-topic-card',
  template: `
    <article class="card topic" [class.dim]="topic().status === 'ARCHIVED'">
      <header class="meta">
        <span class="pill" [attr.data-cat]="topic().category">{{ category() }}</span>
        @if (topic().difficultyLevel; as level) {
          <span class="faint">{{ humanize(level) }}</span>
        }
        <span
          class="source mono"
          [title]="topic().source === 'AI' ? 'AI generated' : 'Added manually'"
        >
          {{ topic().source === 'AI' ? 'AI' : 'Manual' }}
        </span>
      </header>

      <h3>{{ topic().title }}</h3>
      @if (topic().description) {
        <p class="hook">{{ topic().description }}</p>
      }

      @if (topic().keyPoints.length) {
        <ol class="points">
          @for (point of topic().keyPoints; track $index) {
            <li>{{ point }}</li>
          }
        </ol>
      }

      @if (topic().rationale) {
        <details>
          <summary>Why it matters</summary>
          <p>{{ topic().rationale }}</p>
        </details>
      }

      <footer>
        @switch (topic().status) {
          @case ('IDEA') {
            <button
              type="button"
              class="btn btn-ghost btn-sm"
              [disabled]="busy()"
              (click)="archive.emit()"
            >
              Archive
            </button>
            <button
              type="button"
              class="btn btn-primary btn-sm"
              [disabled]="busy()"
              (click)="use.emit()"
            >
              {{ busy() ? 'Creating…' : 'Use this topic' }}
            </button>
          }
          @case ('SELECTED') {
            <span class="taken">In production</span>
          }
          @case ('ARCHIVED') {
            <button type="button" class="btn btn-sm" [disabled]="busy()" (click)="restore.emit()">
              Restore
            </button>
          }
        }
      </footer>
    </article>
  `,
  styles: `
    .topic {
      display: flex;
      flex-direction: column;
      gap: 10px;
      height: 100%;
      padding: 18px;
    }
    .dim {
      opacity: 0.6;
    }
    .meta {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
    }
    .pill {
      padding: 2px 8px;
      border-radius: 999px;
      font-weight: 500;
      color: var(--accent);
      background: var(--accent-soft);
    }
    [data-cat='SOFTWARE_ARCHITECTURE'] {
      color: var(--info);
      background: color-mix(in srgb, var(--info) 14%, transparent);
    }
    [data-cat='SOFTWARE_CRAFTSMANSHIP'] {
      color: var(--success);
      background: color-mix(in srgb, var(--success) 14%, transparent);
    }
    [data-cat='MODERN_DEVELOPMENT'] {
      color: var(--warn);
      background: color-mix(in srgb, var(--warn) 14%, transparent);
    }
    .source {
      margin-left: auto;
      font-size: 11px;
      color: var(--text-faint);
    }
    h3 {
      font-size: 15px;
      line-height: 1.35;
    }
    .hook {
      margin: 0;
      color: var(--text-muted);
    }
    .points {
      margin: 0;
      padding-left: 18px;
      font-size: 13px;
      color: var(--text-muted);
    }
    .points li + li {
      margin-top: 3px;
    }
    details {
      font-size: 13px;
      color: var(--text-muted);
    }
    summary {
      cursor: pointer;
      color: var(--text-faint);
    }
    details p {
      margin: 6px 0 0;
    }
    footer {
      display: flex;
      justify-content: flex-end;
      align-items: center;
      gap: 8px;
      margin-top: auto;
      padding-top: 6px;
    }
    .taken {
      font-size: 12px;
      color: var(--info);
    }
  `,
})
export class TopicCard {
  readonly topic = input.required<Topic>();
  readonly busy = input(false);
  readonly use = output<void>();
  readonly archive = output<void>();
  readonly restore = output<void>();

  protected readonly humanize = humanize;
  protected readonly category = computed(() => categoryLabel(this.topic().category));
}
