import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ThumbnailView } from '../../../core/api/models';
import { PublishingApi } from '../../../core/api/publishing-api';
import { PublishPanel } from './publish-panel';

function view(partial: Partial<ThumbnailView> = {}): ThumbnailView {
  return {
    thumbnail: null,
    defaultText: 'How Java HashMap Works Internally',
    candidates: [
      {
        frameAssetId: 'f1',
        url: '/api/v1/assets/f1/content',
        sceneSequence: 2,
        sceneTitle: 'Roadmap',
        kind: 'AI_DIAGRAM',
      },
      {
        frameAssetId: 'f2',
        url: '/api/v1/assets/f2/content',
        sceneSequence: 9,
        sceneTitle: 'put',
        kind: 'CODE_CARD',
      },
    ],
    ...partial,
  };
}

describe('PublishPanel', () => {
  let api: Record<
    'thumbnail' | 'makeThumbnail' | 'metadata' | 'exportInfo',
    ReturnType<typeof vi.fn>
  >;

  async function render(data: ThumbnailView) {
    api.thumbnail.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [PublishPanel],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PublishingApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(PublishPanel);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = { thumbnail: vi.fn(), makeThumbnail: vi.fn(), metadata: vi.fn(), exportInfo: vi.fn() };
    api.metadata.mockReturnValue(
      of({
        projectId: 'p1',
        activeJobId: null,
        metadata: null,
        chapters: [],
        sources: [],
        fullDescription: null,
        warnings: [],
      }),
    );
    api.exportInfo.mockReturnValue(
      of({
        projectId: 'p1',
        projectStatus: 'APPROVED',
        activeJobId: null,
        ready: false,
        blockedReason: 'Make the thumbnail',
        checklist: [],
        latest: null,
      }),
    );
  });

  it('suggests the project title and the best frame', async () => {
    const { el } = await render(view());
    expect(
      (el.querySelector('input[aria-label="Thumbnail headline"]') as HTMLInputElement).value,
    ).toBe('How Java HashMap Works Internally');
    expect(el.querySelector('.frames button.on img')?.getAttribute('src')).toBe(
      '/api/v1/assets/f1/content',
    );
    expect(el.textContent).toContain('No thumbnail yet');
  });

  it('makes a thumbnail with the chosen headline and frame', async () => {
    api.makeThumbnail.mockReturnValue(
      of(
        view({
          thumbnail: {
            assetId: 't1',
            url: '/api/v1/assets/t1/content',
            text: 'HashMap, inside out',
            frameAssetId: 'f2',
            updatedAt: '2026-11-29T10:00:00Z',
          },
        }),
      ),
    );
    const { el, stable } = await render(view());
    const input = el.querySelector('input[aria-label="Thumbnail headline"]') as HTMLInputElement;
    input.value = 'HashMap, inside out';
    input.dispatchEvent(new Event('input'));
    (el.querySelectorAll('.frames button')[2] as HTMLButtonElement).click();
    await stable();
    (el.querySelector('.editor .btn-primary') as HTMLButtonElement).click();
    await stable();

    expect(api.makeThumbnail).toHaveBeenCalledWith('p1', 'HashMap, inside out', 'f2');
    expect(el.querySelector('.preview img')?.getAttribute('src')).toBe('/api/v1/assets/t1/content');
  });
});
