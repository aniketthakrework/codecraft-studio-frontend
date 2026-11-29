import { DatePipe } from '@angular/common';
import { Component, effect, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError, toApiError } from '../../../core/api/api-error';
import { ThumbnailView } from '../../../core/api/models';
import { PublishingApi } from '../../../core/api/publishing-api';
import { StatePanel } from '../../../shared/state-panel';

/** Publish tab: the YouTube thumbnail (metadata and the export package join here next). */
@Component({
  selector: 'app-publish-panel',
  imports: [ReactiveFormsModule, DatePipe, StatePanel],
  templateUrl: './publish-panel.html',
  styleUrl: './publish-panel.scss',
})
export class PublishPanel {
  /** Route param `:id`, inherited from the workspace route. */
  readonly id = input.required<string>();

  private readonly api = inject(PublishingApi);

  protected readonly view = signal<ThumbnailView | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly busy = signal(false);
  protected readonly actionError = signal<string | null>(null);
  protected readonly frameId = signal<string | null>(null);
  protected readonly text = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(80)],
  });

  constructor() {
    effect(() => this.load(this.id()));
  }

  protected load(projectId = this.id()): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.thumbnail(projectId).subscribe({
      next: (view) => this.apply(view),
      error: (err: unknown) => {
        this.error.set(toApiError(err));
        this.loading.set(false);
      },
    });
  }

  protected make(): void {
    if (this.text.invalid) {
      this.text.markAsTouched();
      return;
    }
    this.busy.set(true);
    this.actionError.set(null);
    this.api.makeThumbnail(this.id(), this.text.value.trim(), this.frameId()).subscribe({
      next: (view) => {
        this.busy.set(false);
        this.apply(view);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.actionError.set(toApiError(err).message);
      },
    });
  }

  private apply(view: ThumbnailView): void {
    this.view.set(view);
    this.text.setValue(view.thumbnail?.text ?? view.defaultText);
    this.frameId.set(view.thumbnail?.frameAssetId ?? view.candidates[0]?.frameAssetId ?? null);
    this.loading.set(false);
  }
}
