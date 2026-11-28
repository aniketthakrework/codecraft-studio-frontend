import { Component, computed, input } from '@angular/core';
import { ProjectStatus } from '../core/api/models';
import { humanize, statusTone } from './format';

@Component({
  selector: 'app-status-badge',
  template: `<span class="badge" [attr.data-tone]="tone()"><i></i>{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 2px 9px 2px 7px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 500;
      white-space: nowrap;
      color: var(--tone);
      background: color-mix(in srgb, var(--tone) 14%, transparent);
      border: 1px solid color-mix(in srgb, var(--tone) 30%, transparent);
    }
    i {
      width: 6px;
      height: 6px;
      border-radius: 50%;
      background: var(--tone);
    }
    [data-tone='neutral'] {
      --tone: var(--neutral);
    }
    [data-tone='info'] {
      --tone: var(--info);
    }
    [data-tone='warn'] {
      --tone: var(--warn);
    }
    [data-tone='success'] {
      --tone: var(--success);
    }
    [data-tone='danger'] {
      --tone: var(--danger);
    }
    [data-tone='muted'] {
      --tone: var(--text-faint);
    }
  `,
})
export class StatusBadge {
  readonly status = input.required<ProjectStatus>();
  protected readonly tone = computed(() => statusTone(this.status()));
  protected readonly label = computed(() => humanize(this.status()));
}
