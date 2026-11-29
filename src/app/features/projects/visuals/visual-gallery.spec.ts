import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { VisualsView } from '../../../core/api/models';
import { VisualApi } from '../../../core/api/visual-api';
import { VisualGallery } from './visual-gallery';

function view(partial: Partial<VisualsView> = {}): VisualsView {
  const frame = (id: string, at = 0) => ({
    assetId: id,
    url: `/api/v1/assets/${id}/content`,
    partIndex: 0,
    atFraction: at,
    caption: `frame ${id}`,
  });
  return {
    projectId: 'p1',
    projectStatus: 'SCRIPT_APPROVED',
    activeJobId: null,
    imageProvider: 'fake',
    imageProviderFree: true,
    blockedReason: null,
    counts: { scenes: 3, ready: 2, stale: 1, missing: 0, placeholders: 1 },
    scenes: [
      {
        sceneId: 's1',
        sequenceNumber: 1,
        title: 'Cold open',
        visualType: 'PRESENTER',
        visualPrompt: 'Host on camera.',
        kind: 'PLACEHOLDER',
        placeholder: true,
        stale: false,
        generatedAt: '2026-11-29T10:00:00Z',
        frames: [frame('a1')],
      },
      {
        sceneId: 's2',
        sequenceNumber: 2,
        title: 'Spreading the hash',
        visualType: 'ANIMATION',
        visualPrompt: 'XOR the high bits in.',
        kind: 'AI_ANIMATION',
        placeholder: false,
        stale: true,
        generatedAt: '2026-11-29T10:00:00Z',
        frames: [frame('a2'), frame('a3', 0.4), frame('a4', 0.75)],
      },
      {
        sceneId: 's3',
        sequenceNumber: 3,
        title: 'put, step by step',
        visualType: 'CODE_DEMO',
        visualPrompt: 'Code.',
        kind: 'CODE_CARD',
        placeholder: false,
        stale: false,
        generatedAt: '2026-11-29T10:00:00Z',
        frames: [frame('a5')],
      },
    ],
    ...partial,
  };
}

describe('VisualGallery', () => {
  let api: Record<'get' | 'generate' | 'regenerateScene', ReturnType<typeof vi.fn>>;

  async function render(data: VisualsView) {
    api.get.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [VisualGallery],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: VisualApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(VisualGallery);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = { get: vi.fn(), generate: vi.fn(), regenerateScene: vi.fn() };
  });

  it('shows a tile per scene with kind, frame count and stale state', async () => {
    const { el } = await render(view());
    expect(el.querySelectorAll('.tile').length).toBe(3);
    expect(el.querySelector('.tile.stale .count')?.textContent).toContain('3 frames');
    expect(el.querySelector('.tile.placeholder .kind')?.textContent).toContain('Placeholder');
    expect(el.querySelector('.toolbar .btn-primary')?.textContent).toContain('Draw 1 scene');
  });

  it('opens an animation large and switches frames', async () => {
    const { el, stable } = await render(view());
    (el.querySelectorAll('.thumb')[1] as HTMLButtonElement).click();
    await stable();
    expect(el.querySelector('.viewer img.large')?.getAttribute('src')).toBe(
      '/api/v1/assets/a2/content',
    );
    (el.querySelectorAll('.frames button')[2] as HTMLButtonElement).click();
    await stable();
    expect(el.querySelector('.viewer img.large')?.getAttribute('src')).toBe(
      '/api/v1/assets/a4/content',
    );
    expect(el.querySelector('.viewer .caption')?.textContent).toContain('frame a4');
  });

  it('draws only what is missing or stale', async () => {
    api.generate.mockReturnValue(of({ id: 'job1', status: 'QUEUED' }));
    const { el } = await render(view());
    (el.querySelector('.toolbar .btn-primary') as HTMLButtonElement).click();
    expect(api.generate).toHaveBeenCalledWith('p1', false, expect.any(String));
  });
});
