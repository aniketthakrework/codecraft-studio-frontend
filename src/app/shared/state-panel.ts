import { Component, input, output } from '@angular/core';

/** Uniform loading / empty / error states. Project extra actions (e.g. a CTA) via content. */
@Component({
  selector: 'app-state-panel',
  template: `
    <div
      class="state"
      [attr.data-kind]="kind()"
      [attr.role]="kind() === 'error' ? 'alert' : 'status'"
    >
      @if (kind() === 'loading') {
        <span class="spinner" aria-hidden="true"></span>
      }
      <strong>{{ title() }}</strong>
      @if (message()) {
        <p>{{ message() }}</p>
      }
      <div class="actions">
        @if (kind() === 'error') {
          <button type="button" class="btn btn-sm" (click)="retry.emit()">Retry</button>
        }
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 6px;
      padding: 40px 20px;
      text-align: center;
      color: var(--text-muted);
    }
    strong {
      color: var(--text);
      font-weight: 600;
    }
    [data-kind='error'] strong {
      color: var(--danger);
    }
    p {
      margin: 0;
      max-width: 460px;
    }
    .actions {
      display: flex;
      gap: 8px;
      margin-top: 10px;
    }
    .actions:empty {
      display: none;
    }
    .spinner {
      width: 22px;
      height: 22px;
      margin-bottom: 6px;
      border: 2px solid var(--border-strong);
      border-top-color: var(--accent);
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
  `,
})
export class StatePanel {
  readonly kind = input.required<'loading' | 'empty' | 'error'>();
  readonly title = input.required<string>();
  readonly message = input<string>();
  readonly retry = output<void>();
}
