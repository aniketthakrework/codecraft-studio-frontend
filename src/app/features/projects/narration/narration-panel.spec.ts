import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { NarrationView, VoiceProfile } from '../../../core/api/models';
import { VoiceApi } from '../../../core/api/voice-api';
import { NarrationPanel } from './narration-panel';

const PROFILE: VoiceProfile = {
  id: 'vp1',
  name: 'Narrator',
  voiceId: null,
  modelId: null,
  settings: { stability: 0.5, similarityBoost: 0.75, style: 0, speed: 1, speakerBoost: true },
  isDefault: true,
  version: 0,
};

function view(partial: Partial<NarrationView> = {}): NarrationView {
  return {
    projectId: 'p1',
    projectStatus: 'SCRIPT_APPROVED',
    activeJobId: null,
    provider: 'fake',
    model: 'fake-tts',
    providerFree: true,
    blockedReason: null,
    profiles: [PROFILE],
    counts: { scenes: 3, ready: 1, stale: 1, missing: 1 },
    totalDurationMs: 61_000,
    estimatedSeconds: 90,
    scenes: [
      {
        sceneId: 's1',
        sequenceNumber: 1,
        title: 'Cold open',
        wordCount: 67,
        estimatedSeconds: 31,
        audio: {
          assetId: 'a1',
          url: '/api/v1/assets/a1/content',
          mimeType: 'audio/wav',
          fileSize: 1000,
          durationMs: 31_000,
          provider: 'fake',
          voiceProfileId: 'vp1',
          voiceProfileName: 'Narrator',
          stale: false,
          createdAt: '2026-11-29T10:00:00Z',
        },
      },
      {
        sceneId: 's2',
        sequenceNumber: 2,
        title: 'Roadmap',
        wordCount: 111,
        estimatedSeconds: 51,
        audio: {
          assetId: 'a2',
          url: '/api/v1/assets/a2/content',
          mimeType: 'audio/wav',
          fileSize: 1000,
          durationMs: 30_000,
          provider: 'fake',
          voiceProfileId: 'vp1',
          voiceProfileName: 'Narrator',
          stale: true,
          createdAt: '2026-11-29T10:00:00Z',
        },
      },
      {
        sceneId: 's3',
        sequenceNumber: 3,
        title: 'Buckets',
        wordCount: 91,
        estimatedSeconds: 42,
        audio: null,
      },
    ],
    ...partial,
  };
}

describe('NarrationPanel', () => {
  let api: Record<
    'get' | 'generate' | 'regenerateScene' | 'createProfile' | 'updateProfile' | 'deleteProfile',
    ReturnType<typeof vi.fn>
  >;

  async function render(data: NarrationView) {
    api.get.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [NarrationPanel],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: VoiceApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(NarrationPanel);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = {
      get: vi.fn(),
      generate: vi.fn(),
      regenerateScene: vi.fn(),
      createProfile: vi.fn(),
      updateProfile: vi.fn(),
      deleteProfile: vi.fn(),
    };
  });

  it('lists scene audio with players, stale badges and the placeholder notice', async () => {
    const { el } = await render(view());
    expect(el.querySelectorAll('audio').length).toBe(2);
    expect(el.querySelector('audio')?.getAttribute('src')).toBe('/api/v1/assets/a1/content');
    expect(el.querySelector('.row.stale .badge-stale')?.textContent).toContain('Out of date');
    expect(el.querySelector('.row.missing')?.textContent).toContain('No audio yet');
    expect(el.querySelector('.alert-info')?.textContent).toContain('placeholder voice');
  });

  it('narrates only the scenes that need it with the chosen profile', async () => {
    api.generate.mockReturnValue(of({ id: 'job1', status: 'QUEUED' }));
    const { el } = await render(view());
    const button = el.querySelector('.toolbar .btn-primary') as HTMLButtonElement;
    expect(button.textContent).toContain('Narrate 2 scenes');
    button.click();
    expect(api.generate).toHaveBeenCalledWith(
      'p1',
      { voiceProfileId: 'vp1', force: false },
      expect.any(String),
    );
  });

  it('explains when narration is not available', async () => {
    const { el } = await render(
      view({
        blockedReason: 'Plan the scenes before generating narration',
        scenes: [],
        counts: { scenes: 0, ready: 0, stale: 0, missing: 0 },
      }),
    );
    expect(el.textContent).toContain('Plan the scenes');
    expect((el.querySelector('.toolbar .btn-primary') as HTMLButtonElement).disabled).toBe(true);
  });
});
