import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { MetadataView } from '../../../core/api/models';
import { PublishingApi } from '../../../core/api/publishing-api';
import { ExportCard } from './export-card';
import { MetadataCard } from './metadata-card';

function metadataView(partial: Partial<MetadataView> = {}): MetadataView {
  return {
    projectId: 'p1',
    activeJobId: null,
    metadata: {
      title: 'How Java HashMap Works Internally',
      titleOptions: [
        'How Java HashMap Works Internally',
        'What Really Happens When You Call put()',
      ],
      description: 'Learn how HashMap works.',
      tags: ['java hashmap', 'hashmap internals'],
      hashtags: ['#Java', '#HashMap'],
      includeChapters: true,
      includeSources: true,
      edited: false,
      updatedAt: '2026-11-29T10:00:00Z',
      version: 3,
    },
    chapters: [{ time: '0:00', startMs: 0, title: 'Hook' }],
    sources: [],
    fullDescription: 'Learn how HashMap works.\n\nChapters\n0:00 Hook\n\n#Java #HashMap',
    warnings: ['No chapters: YouTube needs at least 3 chapters of 10 seconds or more'],
    ...partial,
  };
}

describe('MetadataCard', () => {
  let api: Record<
    'metadata' | 'generateMetadata' | 'updateMetadata' | 'exportInfo' | 'createExport',
    ReturnType<typeof vi.fn>
  >;

  beforeEach(() => {
    api = {
      metadata: vi.fn(),
      generateMetadata: vi.fn(),
      updateMetadata: vi.fn(),
      exportInfo: vi.fn(),
      createExport: vi.fn(),
    };
  });

  async function render<T>(type: Type<T>) {
    await TestBed.configureTestingModule({
      imports: [type],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: PublishingApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(type);
    fixture.componentRef.setInput('projectId', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  it('shows title options, the full description and warnings', async () => {
    api.metadata.mockReturnValue(of(metadataView()));
    const { el } = await render(MetadataCard);
    expect((el.querySelector('input[aria-label="Video title"]') as HTMLInputElement).value).toBe(
      'How Java HashMap Works Internally',
    );
    expect(el.querySelectorAll('.option').length).toBe(2);
    expect(el.querySelector('.full pre')?.textContent).toContain('0:00 Hook');
    expect(el.querySelector('.warning')?.textContent).toContain('3 chapters');
  });

  it('picks another title and saves tags and hashtags with the version', async () => {
    api.metadata.mockReturnValue(of(metadataView()));
    api.updateMetadata.mockReturnValue(of(metadataView()));
    const { el, stable } = await render(MetadataCard);

    (el.querySelectorAll('.option')[1] as HTMLButtonElement).click();
    const hashtags = el.querySelector('input[aria-label="Hashtags"]') as HTMLInputElement;
    hashtags.value = '#Java HashMap';
    hashtags.dispatchEvent(new Event('input'));
    await stable();
    (el.querySelector('form button[type="submit"]') as HTMLButtonElement).click();

    expect(api.updateMetadata).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({
        version: 3,
        title: 'What Really Happens When You Call put()',
        tags: ['java hashmap', 'hashmap internals'],
        hashtags: ['#Java', '#HashMap'],
      }),
    );
  });

  it('offers to write metadata when there is none', async () => {
    api.metadata.mockReturnValue(
      of(metadataView({ metadata: null, fullDescription: null, warnings: [] })),
    );
    api.generateMetadata.mockReturnValue(of({ id: 'job1', status: 'QUEUED' }));
    const { el } = await render(MetadataCard);
    const button = el.querySelector('.head button') as HTMLButtonElement;
    expect(button.textContent).toContain('Write with AI');
    button.click();
    expect(api.generateMetadata).toHaveBeenCalledWith('p1', expect.any(String));
  });

  it('lists the exported files with download links', async () => {
    api.exportInfo.mockReturnValue(
      of({
        projectId: 'p1',
        projectStatus: 'EXPORTED',
        activeJobId: null,
        ready: true,
        blockedReason: null,
        checklist: [
          { key: 'video', label: 'Video rendered and up to date', ok: true, detail: null },
        ],
        latest: {
          id: 'e1',
          folder: 'C:\\codecraft-workspace\\exports\\how-java-hashmap-20261129-1045',
          files: [
            {
              name: 'final-video.mp4',
              size: 52_428_800,
              url: '/api/v1/projects/p1/export/files/final-video.mp4',
            },
            { name: 'title.txt', size: 48, url: '/api/v1/projects/p1/export/files/title.txt' },
          ],
          createdAt: '2026-11-29T10:45:00Z',
        },
      }),
    );
    const { el } = await render(ExportCard);
    expect(el.querySelectorAll('.files li').length).toBe(2);
    expect(el.querySelector('.files a')?.getAttribute('href')).toContain('final-video.mp4');
    expect(el.querySelector('.folder')?.textContent).toContain('exports');
    expect(el.querySelector('.head button')?.textContent).toContain('Export again');
  });
});
