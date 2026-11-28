import { Component, inject, output, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { toApiError } from '../../core/api/api-error';
import {
  AUDIENCE_LEVELS,
  AudienceLevel,
  TOPIC_CATEGORIES,
  Topic,
  TopicCategory,
} from '../../core/api/models';
import { TopicApi } from '../../core/api/topic-api';
import { humanize } from '../../shared/format';

/** Add a topic idea by hand. */
@Component({
  selector: 'app-topic-form',
  imports: [ReactiveFormsModule],
  template: `
    <form class="card" [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <div class="card-header">
        <h2>Add a topic</h2>
        <button type="button" class="btn btn-ghost btn-sm" (click)="closed.emit()">Close</button>
      </div>
      <div class="form-grid">
        <div class="field span-2">
          <label for="t-title">Title</label>
          <input id="t-title" class="input" formControlName="title" />
          @if (errorFor('title'); as msg) {
            <span class="error">{{ msg }}</span>
          }
        </div>
        <div class="field">
          <label for="t-category">Category</label>
          <select id="t-category" class="select" formControlName="category">
            @for (c of categories; track c) {
              <option [value]="c">{{ humanize(c) }}</option>
            }
          </select>
        </div>
        <div class="field">
          <label for="t-level">Difficulty</label>
          <select id="t-level" class="select" formControlName="difficultyLevel">
            @for (a of audiences; track a) {
              <option [value]="a">{{ humanize(a) }}</option>
            }
          </select>
        </div>
        <div class="field span-2">
          <label for="t-hook">Hook (optional)</label>
          <input id="t-hook" class="input" formControlName="description" />
        </div>
        <div class="field span-2">
          <label for="t-points">Key points (optional, one per line)</label>
          <textarea id="t-points" class="textarea" formControlName="keyPoints"></textarea>
          @if (errorFor('keyPoints'); as msg) {
            <span class="error">{{ msg }}</span>
          }
        </div>
      </div>
      @if (error()) {
        <p class="error">{{ error() }}</p>
      }
      <div class="form-actions">
        <button type="submit" class="btn btn-primary" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Add topic' }}
        </button>
      </div>
    </form>
  `,
  styles: `
    .error {
      color: var(--danger);
      font-size: 13px;
    }
  `,
})
export class TopicForm {
  private readonly api = inject(TopicApi);
  private readonly fb = inject(NonNullableFormBuilder);

  readonly created = output<Topic>();
  readonly closed = output<void>();

  protected readonly categories = TOPIC_CATEGORIES;
  protected readonly audiences = AUDIENCE_LEVELS;
  protected readonly humanize = humanize;
  protected readonly saving = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(255)]],
    category: this.fb.control<TopicCategory>('PROGRAMMING_FUNDAMENTALS'),
    difficultyLevel: this.fb.control<AudienceLevel>('INTERMEDIATE'),
    description: ['', Validators.maxLength(500)],
    keyPoints: [''],
  });

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);
    this.api
      .create({
        title: v.title.trim(),
        category: v.category,
        difficultyLevel: v.difficultyLevel,
        description: v.description.trim() || null,
        keyPoints: v.keyPoints
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean),
      })
      .subscribe({
        next: (topic) => {
          this.saving.set(false);
          this.form.reset();
          this.created.emit(topic);
        },
        error: (err: unknown) => {
          const apiError = toApiError(err);
          for (const [field, message] of Object.entries(apiError.fieldErrors)) {
            const control = this.form.get(field.startsWith('keyPoints') ? 'keyPoints' : field);
            control?.setErrors({ server: message });
            control?.markAsTouched();
          }
          this.error.set(apiError.message);
          this.saving.set(false);
        },
      });
  }

  protected errorFor(name: string): string | null {
    const control = this.form.get(name);
    if (!control?.touched || !control.errors) return null;
    if (control.errors['server']) return control.errors['server'];
    if (control.errors['required']) return 'Required';
    if (control.errors['maxlength']) return 'Too long';
    return 'Invalid value';
  }
}
