import { DatePipe } from '@angular/common';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiError, toApiError } from '../../core/api/api-error';
import { ChannelApi } from '../../core/api/channel-api';
import { Channel } from '../../core/api/models';
import { StatePanel } from '../../shared/state-panel';

@Component({
  selector: 'app-channel-settings',
  imports: [ReactiveFormsModule, DatePipe, StatePanel],
  templateUrl: './channel-settings.html',
  styleUrl: './channel-settings.scss',
})
export class ChannelSettings {
  private readonly api = inject(ChannelApi);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly channels = signal<Channel[]>([]);
  protected readonly selected = signal<Channel | null>(null);
  protected readonly loading = signal(true);
  protected readonly loadError = signal<ApiError | null>(null);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<ApiError | null>(null);
  protected readonly saved = signal(false);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(150)]],
    channelUrl: ['', [Validators.maxLength(500), Validators.pattern(/^https?:\/\/.+/)]],
    youtubeChannelId: ['', Validators.maxLength(100)],
    description: ['', Validators.maxLength(5000)],
    defaultLanguage: ['en', [Validators.required, Validators.pattern(/^[a-z]{2}(-[A-Z]{2})?$/)]],
  });

  constructor() {
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.loadError.set(null);
    this.saveError.set(null);
    this.api
      .list()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (channels) => {
          this.channels.set(channels);
          const keep = channels.find((c) => c.id === this.selected()?.id) ?? channels[0] ?? null;
          this.select(keep);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.loadError.set(toApiError(err));
          this.loading.set(false);
        },
      });
  }

  protected onSelect(id: string): void {
    this.select(this.channels().find((c) => c.id === id) ?? null);
  }

  protected save(): void {
    const channel = this.selected();
    if (!channel || this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    this.saving.set(true);
    this.saved.set(false);
    this.saveError.set(null);
    this.api
      .update(channel.id, {
        name: v.name.trim(),
        channelUrl: v.channelUrl.trim() || null,
        youtubeChannelId: v.youtubeChannelId.trim() || null,
        description: v.description.trim() || null,
        defaultLanguage: v.defaultLanguage,
        version: channel.version,
      })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.channels.update((list) => list.map((c) => (c.id === updated.id ? updated : c)));
          this.select(updated);
          this.saved.set(true);
          this.saving.set(false);
        },
        error: (err: unknown) => {
          const apiError = toApiError(err);
          for (const [field, message] of Object.entries(apiError.fieldErrors)) {
            this.form.get(field)?.setErrors({ server: message });
            this.form.get(field)?.markAsTouched();
          }
          this.saveError.set(apiError);
          this.saving.set(false);
        },
      });
  }

  protected errorFor(name: string): string | null {
    const control = this.form.get(name);
    if (!control?.touched || !control.errors) {
      return null;
    }
    const e = control.errors;
    if (e['server']) return e['server'];
    if (e['required']) return 'Required';
    if (e['maxlength']) return `At most ${e['maxlength'].requiredLength} characters`;
    if (e['pattern'])
      return name === 'channelUrl'
        ? 'Must start with http:// or https://'
        : 'Use a code such as en or en-US';
    return 'Invalid value';
  }

  private select(channel: Channel | null): void {
    this.selected.set(channel);
    this.saved.set(false);
    if (channel) {
      this.form.reset({
        name: channel.name,
        channelUrl: channel.channelUrl ?? '',
        youtubeChannelId: channel.youtubeChannelId ?? '',
        description: channel.description ?? '',
        defaultLanguage: channel.defaultLanguage,
      });
    }
  }
}
