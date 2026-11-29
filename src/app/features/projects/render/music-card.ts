import { Component, effect, inject, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Observable } from 'rxjs';
import { toApiError } from '../../../core/api/api-error';
import { Music } from '../../../core/api/models';
import { PublishingApi } from '../../../core/api/publishing-api';

/** Background music: upload a licensed or original track, set its level, remove it. */
@Component({
  selector: 'app-music-card',
  imports: [ReactiveFormsModule],
  template: `
    <div class="card music">
      <h3>Background music</h3>
      @if (music(); as m) {
        <p class="name">
          <strong>{{ m.originalName }}</strong>
          <span class="faint">{{ m.license || 'No license note' }}</span>
        </p>
        <audio controls preload="none" [src]="m.url" aria-label="Background music"></audio>
        <label>
          Level under narration {{ percent(volume.value) }}
          <input
            type="range"
            min="0"
            max="0.6"
            step="0.05"
            [formControl]="volume"
            (change)="saveVolume()"
          />
        </label>
        <p class="faint hint">The music dips automatically while the narrator speaks.</p>
        <button type="button" class="btn btn-ghost btn-sm" [disabled]="busy()" (click)="remove()">
          Remove music
        </button>
      } @else {
        <p class="faint">Optional. Use only tracks you own or are licensed to use on YouTube.</p>
        <input
          #picker
          type="file"
          accept=".mp3,.m4a,.aac,.wav,.ogg,.flac,audio/*"
          (change)="choose(picker.files)"
          aria-label="Music file"
        />
        <input
          class="input"
          [formControl]="license"
          placeholder="License, e.g. “YouTube Audio Library — Calm Loop”"
          aria-label="Music license"
        />
        <button type="button" class="btn btn-sm" [disabled]="!file() || busy()" (click)="upload()">
          {{ busy() ? 'Uploading…' : 'Add music' }}
        </button>
      }
      @if (error(); as e) {
        <p class="error" role="alert">{{ e }}</p>
      }
    </div>
  `,
  styles: `
    .music {
      display: grid;
      gap: 8px;
      padding: 14px 16px;
      font-size: 13px;
    }
    h3,
    p {
      margin: 0;
    }
    .name {
      display: grid;
    }
    audio {
      width: 100%;
      height: 32px;
    }
    label {
      display: grid;
      gap: 4px;
      color: var(--text-muted);
    }
    .hint {
      font-size: 12px;
    }
    .error {
      color: var(--danger);
    }
    button {
      justify-self: start;
    }
  `,
})
export class MusicCard {
  readonly projectId = input.required<string>();
  readonly music = input<Music | null>(null);
  /** Emitted after any change, so the parent can reload (the render may now be out of date). */
  readonly changed = output<void>();

  private readonly api = inject(PublishingApi);

  protected readonly file = signal<File | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly license = new FormControl('', {
    nonNullable: true,
    validators: Validators.maxLength(500),
  });
  protected readonly volume = new FormControl(0.15, { nonNullable: true });

  constructor() {
    effect(() => this.volume.setValue(this.music()?.volume ?? 0.15, { emitEvent: false }));
  }

  protected percent(v: number): string {
    return `${Math.round(Number(v) * 100)}%`;
  }

  protected choose(files: FileList | null): void {
    this.file.set(files?.item(0) ?? null);
  }

  protected upload(): void {
    const file = this.file();
    if (!file) return;
    this.run(this.api.uploadMusic(this.projectId(), file, this.license.value.trim() || null, 0.15));
  }

  protected saveVolume(): void {
    this.run(this.api.updateMusic(this.projectId(), { volume: Number(this.volume.value) }));
  }

  protected remove(): void {
    this.run(this.api.deleteMusic(this.projectId()));
  }

  private run(call: Observable<unknown>): void {
    this.busy.set(true);
    this.error.set(null);
    call.subscribe({
      next: () => {
        this.busy.set(false);
        this.file.set(null);
        this.license.reset();
        this.changed.emit();
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }
}
