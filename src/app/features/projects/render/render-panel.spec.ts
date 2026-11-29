import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { RenderView } from '../../../core/api/models';
import { RenderApi } from '../../../core/api/render-api';
import { RenderPanel } from './render-panel';

function view(partial: Partial<RenderView> = {}): RenderView {
  return {
    projectId: 'p1',
    projectStatus: 'VIDEO_REVIEW',
    activeJobId: null,
    ready: true,
    blockedReason: null,
    checklist: [
      { key: 'script', label: 'Script approved', ok: true, detail: null },
      { key: 'narration', label: 'Narration for every scene', ok: true, detail: null },
      { key: 'ffmpeg', label: 'FFmpeg installed', ok: true, detail: null },
    ],
    settings: { width: 1920, height: 1080, fps: 30, subtitleTrack: true, sceneFadeSeconds: 0.2 },
    music: null,
    video: {
      assetId: 'v1',
      url: '/api/v1/assets/v1/content',
      subtitlesUrl: '/api/v1/assets/s1/content',
      subtitlesVttUrl: '/api/v1/assets/s1/subtitles.vtt',
      fileSize: 52_428_800,
      durationMs: 547_000,
      scenes: 16,
      stale: false,
      renderedAt: '2026-11-29T10:00:00Z',
    },
    ...partial,
  };
}

describe('RenderPanel', () => {
  let api: Record<'get' | 'render' | 'approve', ReturnType<typeof vi.fn>>;

  async function render(data: RenderView) {
    api.get.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [RenderPanel],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: RenderApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(RenderPanel);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = { get: vi.fn(), render: vi.fn(), approve: vi.fn() };
  });

  it('plays the video with a WebVTT subtitle track and shows its details', async () => {
    const { el } = await render(view());
    expect(el.querySelector('video')?.getAttribute('src')).toBe('/api/v1/assets/v1/content');
    expect(el.querySelector('video track')?.getAttribute('src')).toBe(
      '/api/v1/assets/s1/subtitles.vtt',
    );
    expect(el.querySelector('.meta')?.textContent).toContain('9m 07s');
    expect(el.querySelector('.meta')?.textContent).toContain('50.0 MB');
  });

  it('approves a video in review', async () => {
    api.approve.mockReturnValue(of({}));
    const { el } = await render(view());
    const approve = [...el.querySelectorAll('.toolbar button')].find((b) =>
      b.textContent?.includes('Approve'),
    ) as HTMLButtonElement;
    approve.click();
    expect(api.approve).toHaveBeenCalledWith('p1');
  });

  it('lists what is missing and blocks rendering', async () => {
    const { el } = await render(
      view({
        ready: false,
        blockedReason: '3 of 16 scenes need narration',
        projectStatus: 'SCRIPT_APPROVED',
        video: null,
        checklist: [
          { key: 'script', label: 'Script approved', ok: true, detail: null },
          {
            key: 'narration',
            label: 'Narration for every scene',
            ok: false,
            detail: '3 of 16 scenes need narration',
          },
        ],
      }),
    );
    expect(el.querySelector('.checklist li:not(.ok)')?.textContent).toContain('3 of 16 scenes');
    expect(el.querySelector('.checklist a')?.getAttribute('href')).toContain('narration');
    expect((el.querySelector('.toolbar .btn-primary') as HTMLButtonElement).disabled).toBe(true);
    expect(el.textContent).toContain('No video yet');
  });
});
