import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { Page, Project, Topic } from '../../core/api/models';
import { TopicApi } from '../../core/api/topic-api';
import { TopicExplorer } from './topic-explorer';

function topic(partial: Partial<Topic>): Topic {
  return {
    id: 't1',
    title: 'How Java HashMap Works Internally',
    description: 'What happens inside the table when you call put().',
    rationale: 'Explains performance and equals/hashCode bugs.',
    keyPoints: ['Hashing', 'Collisions', 'Resizing'],
    category: 'PROGRAMMING_FUNDAMENTALS',
    difficultyLevel: 'JUNIOR',
    status: 'IDEA',
    source: 'AI',
    generationJobId: null,
    version: 0,
    createdAt: '2026-11-28T10:00:00Z',
    updatedAt: '2026-11-28T10:00:00Z',
    ...partial,
  };
}

function page(content: Topic[]): Page<Topic> {
  return { content, page: 0, size: 24, totalElements: content.length, totalPages: 1 };
}

describe('TopicExplorer', () => {
  let api: {
    list: ReturnType<typeof vi.fn>;
    select: ReturnType<typeof vi.fn>;
    archive: ReturnType<typeof vi.fn>;
    restore: ReturnType<typeof vi.fn>;
  };

  async function render(): Promise<HTMLElement> {
    await TestBed.configureTestingModule({
      imports: [TopicExplorer],
      providers: [provideRouter([]), { provide: TopicApi, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(TopicExplorer);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  beforeEach(() => {
    api = {
      list: vi.fn(() =>
        of(page([topic({}), topic({ id: 't2', title: 'Outbox', status: 'SELECTED' })])),
      ),
      select: vi.fn(),
      archive: vi.fn(() => of(topic({ status: 'ARCHIVED' }))),
      restore: vi.fn(),
    };
  });

  it('lists fresh ideas by default with their key points', async () => {
    const el = await render();

    expect(api.list).toHaveBeenCalledWith(expect.objectContaining({ status: 'IDEA', page: 0 }));
    const cards = el.querySelectorAll('app-topic-card');
    expect(cards.length).toBe(2);
    expect(cards[0].textContent).toContain('How Java HashMap Works Internally');
    expect(cards[0].querySelectorAll('.points li').length).toBe(3);
    expect(cards[1].textContent).toContain('In production');
  });

  it('turns a topic into a project and opens it', async () => {
    api.select.mockReturnValue(of({ id: 'p9' } as Project));
    const el = await render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const useButton = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Use this topic'),
    ) as HTMLButtonElement;
    useButton.click();

    expect(api.select).toHaveBeenCalledWith('t1');
    expect(navigate).toHaveBeenCalledWith(['/projects', 'p9', 'research']);
  });

  it('shows the server message when selecting fails', async () => {
    api.select.mockReturnValue(
      throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              title: 'Conflict',
              status: 409,
              detail: 'Only topics in IDEA status can be selected',
            },
          }),
      ),
    );
    const fixture = TestBed.configureTestingModule({
      imports: [TopicExplorer],
      providers: [provideRouter([]), { provide: TopicApi, useValue: api }],
    }).createComponent(TopicExplorer);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;

    (
      Array.from(el.querySelectorAll('button')).find((b) =>
        b.textContent?.includes('Use this topic'),
      ) as HTMLButtonElement
    ).click();
    await fixture.whenStable();

    expect(el.querySelector('.alert-danger')?.textContent).toContain(
      'Only topics in IDEA status can be selected',
    );
  });

  it('offers generation when there are no ideas yet', async () => {
    api.list.mockReturnValue(of(page([])));
    const el = await render();
    expect(el.textContent).toContain('No topic ideas yet');
    expect(el.querySelector('app-state-panel button')?.textContent).toContain('Generate ideas');
  });
});
