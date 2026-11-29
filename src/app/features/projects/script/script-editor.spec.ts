import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { ScriptVersion, ScriptView } from '../../../core/api/models';
import { ScriptApi } from '../../../core/api/script-api';
import { ScriptEditor } from './script-editor';

function version(partial: Partial<ScriptVersion> = {}): ScriptVersion {
  return {
    id: 'v1',
    versionNumber: 1,
    status: 'DRAFT',
    origin: 'GENERATED',
    title: 'How Java HashMap Works Internally',
    sections: [
      {
        kind: 'HOOK',
        heading: 'What happens on put',
        narration: 'You call put and it returns instantly.',
        factIds: [],
        wordCount: 7,
        estimatedSeconds: 3,
      },
      {
        kind: 'EXPLANATION',
        heading: 'Buckets',
        narration: 'A HashMap starts with sixteen buckets.',
        factIds: ['f1'],
        wordCount: 6,
        estimatedSeconds: 3,
      },
    ],
    wordCount: 13,
    estimatedSeconds: 6,
    basedOnVersion: null,
    changeNote: 'Generated from 1 verified facts',
    generationJobId: 'j1',
    generationMetadata: {},
    approvedAt: null,
    createdAt: '2026-11-29T10:00:00Z',
    updatedAt: '2026-11-29T10:00:00Z',
    version: 0,
    ...partial,
  };
}

function view(partial: Partial<ScriptView> = {}): ScriptView {
  return {
    projectId: 'p1',
    projectStatus: 'SCRIPT_REVIEW',
    activeJobId: null,
    wordsPerMinute: 130,
    targetWords: 1170,
    targetSeconds: 540,
    verifiedFactCount: 1,
    current: version(),
    versions: [
      {
        versionNumber: 1,
        status: 'DRAFT',
        origin: 'GENERATED',
        wordCount: 13,
        changeNote: null,
        createdAt: '2026-11-29T10:00:00Z',
      },
    ],
    facts: [
      {
        id: 'f1',
        claim: 'Default capacity is 16.',
        verificationStatus: 'VERIFIED',
        sourceId: 's1',
        usedInSections: [1],
      },
    ],
    ...partial,
  };
}

describe('ScriptEditor', () => {
  let api: Record<
    'get' | 'version' | 'generate' | 'update' | 'approve' | 'restore',
    ReturnType<typeof vi.fn>
  >;

  async function render(data: ScriptView) {
    api.get.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [ScriptEditor],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ScriptApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(ScriptEditor);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = {
      get: vi.fn(),
      version: vi.fn(),
      generate: vi.fn(),
      update: vi.fn(),
      approve: vi.fn(),
      restore: vi.fn(),
    };
  });

  it('shows sections, cited facts and length against the target', async () => {
    const { el } = await render(view());
    expect(el.querySelectorAll('.section').length).toBe(2);
    expect(el.querySelector('.fact-chip')?.textContent).toContain('#1');
    expect(el.querySelector('.stats')?.textContent).toContain('13 / 1170 words');
    expect(el.querySelector('.stats [data-tone="short"]')).not.toBeNull();
    expect(el.textContent).toContain('1 of 1 verified facts used');
  });

  it('edits narration, shows the live word count and saves with the version', async () => {
    api.update.mockReturnValue(of(version({ versionNumber: 2, origin: 'EDITED' })));
    const { el, stable } = await render(view());

    const narration = el.querySelector('textarea.narration') as HTMLTextAreaElement;
    narration.value = 'Ever wondered how a HashMap finds your key so fast?';
    narration.dispatchEvent(new Event('input'));
    await stable();

    expect(el.querySelector('.stats')?.textContent).toContain('16 / 1170 words');
    const save = [...el.querySelectorAll('.toolbar button')].find((b) =>
      b.textContent?.includes('Save changes'),
    ) as HTMLButtonElement;
    save.click();
    await stable();

    expect(api.update).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({
        version: 0,
        sections: expect.arrayContaining([
          expect.objectContaining({
            narration: 'Ever wondered how a HashMap finds your key so fast?',
          }),
        ]),
      }),
    );
    expect(el.textContent).toContain('Saved as version 2');
  });

  it('approves a saved draft in review', async () => {
    api.approve.mockReturnValue(of(version({ status: 'APPROVED' })));
    const { el, stable } = await render(view());
    const approve = [...el.querySelectorAll('.toolbar button')].find((b) =>
      b.textContent?.includes('Approve'),
    ) as HTMLButtonElement;
    expect(approve.disabled).toBe(false);
    approve.click();
    await stable();
    expect(api.approve).toHaveBeenCalledWith('p1', 0);
  });

  it('asks for verified facts before the first script', async () => {
    const { el } = await render(
      view({
        current: null,
        versions: [],
        facts: [],
        verifiedFactCount: 0,
        projectStatus: 'RESEARCH_READY',
      }),
    );
    expect(el.textContent).toContain('No script yet');
    expect(el.textContent).toContain('Verify at least one fact first');
    expect(el.querySelector('a[href*="research"]')).not.toBeNull();
  });

  it('rewrites one section with instructions', async () => {
    api.generate.mockReturnValue(of({ id: 'job1', status: 'QUEUED' }));
    api.get.mockReturnValue(of(view()));
    const { el, stable } = await render(view());

    const rewrite = [...el.querySelectorAll('.section button')].filter((b) =>
      b.textContent?.includes('Rewrite'),
    )[1] as HTMLButtonElement;
    rewrite.click();
    await stable();
    const input = el.querySelector('.rewrite input') as HTMLInputElement;
    input.value = 'Add an analogy';
    input.dispatchEvent(new Event('input'));
    (el.querySelector('.rewrite button') as HTMLButtonElement).click();

    expect(api.generate).toHaveBeenCalledWith(
      'p1',
      { sectionIndex: 1, instructions: 'Add an analogy' },
      expect.any(String),
    );
  });
});
