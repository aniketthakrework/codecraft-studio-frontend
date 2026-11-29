import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Research, ResearchFact } from '../../../core/api/models';
import { ResearchApi } from '../../../core/api/research-api';
import { ResearchPanel } from './research-panel';

function fact(partial: Partial<ResearchFact>): ResearchFact {
  return {
    id: 'f1',
    claim: 'Default capacity is 16 and load factor 0.75.',
    explanation: '16 buckets, grows at three-quarters full.',
    confidence: 'HIGH',
    verificationStatus: 'PENDING',
    reviewerNote: null,
    sourceId: 's1',
    kind: 'SOURCED',
    version: 0,
    ...partial,
  };
}

function research(partial: Partial<Research> = {}): Research {
  return {
    projectId: 'p1',
    projectStatus: 'RESEARCH_READY',
    summary: 'HashMap stores entries in buckets.',
    outline: ['Intro', 'Hashing', 'Summary'],
    completedAt: '2026-11-29T10:00:00Z',
    activeJobId: null,
    counts: { pending: 2, verified: 0, rejected: 0, sourced: 1, aiExplanations: 1 },
    sources: [
      {
        id: 's1',
        url: 'https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/HashMap.html',
        title: 'HashMap (Java SE 21)',
        sourceType: 'OFFICIAL_DOCS',
        origin: 'AI',
        reason: null,
        linkStatus: 'OK',
        httpStatus: 200,
        fetchedAt: '2026-11-29T10:00:00Z',
        excerptChars: 1200,
        factCount: 1,
      },
      {
        id: 's2',
        url: 'https://www.example-tutorials.com/x',
        title: 'Tutorial',
        sourceType: 'ARTICLE',
        origin: 'AI',
        reason: null,
        linkStatus: 'BLOCKED',
        httpStatus: null,
        fetchedAt: null,
        excerptChars: 0,
        factCount: 0,
      },
    ],
    facts: [
      fact({}),
      fact({
        id: 'f2',
        claim: 'Mutable keys can get lost.',
        sourceId: null,
        kind: 'AI_EXPLANATION',
      }),
    ],
    ...partial,
  };
}

describe('ResearchPanel', () => {
  let api: {
    get: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    reviewFact: ReturnType<typeof vi.fn>;
    addSource: ReturnType<typeof vi.fn>;
    deleteSource: ReturnType<typeof vi.fn>;
  };

  async function render(
    data: Research,
  ): Promise<{ el: HTMLElement; stable: () => Promise<unknown> }> {
    api.get.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [ResearchPanel],
      providers: [provideRouter([]), { provide: ResearchApi, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(ResearchPanel);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = {
      get: vi.fn(),
      start: vi.fn(),
      reviewFact: vi.fn(),
      addSource: vi.fn(),
      deleteSource: vi.fn(),
    };
  });

  it('shows cited facts, AI explanations and source link status', async () => {
    const { el } = await render(research());

    const facts = el.querySelectorAll('.fact');
    expect(facts.length).toBe(2);
    expect(facts[0].querySelector('.cite')?.textContent).toContain('[1] HashMap (Java SE 21)');
    expect(facts[1].querySelector('.cite.ai')?.textContent).toContain('AI explanation');
    expect(el.querySelector('[data-link="BLOCKED"] .link')?.textContent).toContain(
      'Not on allow-list',
    );
    expect(el.textContent).toContain('0 of 2 verified');
  });

  it('verifies a fact and updates the counter', async () => {
    api.reviewFact.mockReturnValue(of(fact({ verificationStatus: 'VERIFIED' })));
    const { el, stable } = await render(research());

    const verify = el.querySelector('.fact .verify') as HTMLButtonElement;
    verify.click();
    await stable();

    expect(api.reviewFact).toHaveBeenCalledWith('p1', 'f1', 'VERIFIED');
    expect(el.textContent).toContain('1 of 2 verified');
    expect(el.querySelector('.fact[data-status="VERIFIED"]')).not.toBeNull();
  });

  it('offers to generate research when there is none yet', async () => {
    const { el } = await render(
      research({
        projectStatus: 'DRAFT',
        facts: [],
        sources: [],
        summary: null,
        completedAt: null,
      }),
    );
    expect(el.textContent).toContain('No research yet');
    const button = el.querySelector('.toolbar .btn-primary') as HTMLButtonElement;
    expect(button.textContent).toContain('Generate research');
    expect(button.disabled).toBe(false);
  });

  it('cannot start research once scripting has begun', async () => {
    const { el } = await render(research({ projectStatus: 'SCRIPT_REVIEW' }));
    expect((el.querySelector('.toolbar .btn-primary') as HTMLButtonElement).disabled).toBe(true);
  });
});
