import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { Scene, ScenesView } from '../../../core/api/models';
import { SceneApi } from '../../../core/api/scene-api';
import { SceneBoard } from './scene-board';

function scene(partial: Partial<Scene> = {}): Scene {
  return {
    id: 's1',
    sequenceNumber: 1,
    sectionIndex: 0,
    title: 'Cold open',
    narration: 'You call map dot put and it returns instantly.',
    wordCount: 9,
    durationSeconds: 4,
    visualType: 'PRESENTER',
    visualPrompt: 'Host on camera.',
    codeSnippet: null,
    codeLanguage: null,
    requiredAssets: ['presenter clip'],
    status: 'PLANNED',
    edited: false,
    warnings: [],
    version: 0,
    ...partial,
  };
}

function view(partial: Partial<ScenesView> = {}): ScenesView {
  return {
    projectId: 'p1',
    projectStatus: 'SCRIPT_APPROVED',
    activeJobId: null,
    scriptVersion: 2,
    scriptApproved: true,
    scriptWordCount: 20,
    scenesFromVersion: 2,
    stale: false,
    blockedReason: null,
    targetSeconds: 540,
    totalSeconds: 10,
    sceneWordCount: 20,
    scenes: [
      scene(),
      scene({
        id: 's2',
        sequenceNumber: 2,
        title: 'put, step by step',
        visualType: 'CODE_DEMO',
        codeSnippet: 'map.put("apple", 1);',
        codeLanguage: 'java',
        durationSeconds: 6,
        warnings: ['Over 75 seconds — consider splitting it'],
      }),
    ],
    ...partial,
  };
}

describe('SceneBoard', () => {
  let api: Record<
    'get' | 'plan' | 'replan' | 'update' | 'reorder' | 'delete',
    ReturnType<typeof vi.fn>
  >;

  async function render(data: ScenesView) {
    api.get.mockReturnValue(of(data));
    await TestBed.configureTestingModule({
      imports: [SceneBoard],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: SceneApi, useValue: api },
      ],
    }).compileComponents();
    const fixture = TestBed.createComponent(SceneBoard);
    fixture.componentRef.setInput('id', 'p1');
    await fixture.whenStable();
    return { el: fixture.nativeElement as HTMLElement, stable: () => fixture.whenStable() };
  }

  beforeEach(() => {
    api = {
      get: vi.fn(),
      plan: vi.fn(),
      replan: vi.fn(),
      update: vi.fn(),
      reorder: vi.fn(),
      delete: vi.fn(),
    };
  });

  it('shows the timeline, visuals, code and warnings', async () => {
    const { el } = await render(view());
    expect(el.querySelectorAll('.timeline .seg').length).toBe(2);
    expect(el.querySelectorAll('.scene').length).toBe(2);
    expect(el.querySelector('.scene[data-type="CODE_DEMO"] .code')?.textContent).toContain(
      'map.put("apple", 1);',
    );
    expect(el.querySelector('.warning')?.textContent).toContain('consider splitting');
    expect(el.querySelector('.stats')?.textContent).toContain('2 scenes');
  });

  it('explains why scenes cannot be planned yet', async () => {
    const { el } = await render(
      view({
        scenes: [],
        scenesFromVersion: null,
        scriptApproved: false,
        blockedReason: 'Approve script version 2 before planning scenes',
      }),
    );
    expect(el.textContent).toContain('Approve script version 2');
    expect((el.querySelector('.toolbar .btn-primary') as HTMLButtonElement).disabled).toBe(true);
  });

  it('warns when the script changed after planning', async () => {
    const { el } = await render(view({ stale: true, scriptVersion: 3, scriptApproved: false }));
    expect(el.querySelector('.alert-warn')?.textContent).toContain('Approve it, then re-plan');
  });

  it('moves a scene down by sending the new order', async () => {
    api.reorder.mockReturnValue(of(view()));
    const { el } = await render(view());
    (el.querySelector('[aria-label="Move down"]') as HTMLButtonElement).click();
    expect(api.reorder).toHaveBeenCalledWith('p1', ['s2', 's1']);
  });

  it('edits a scene and saves it with its version', async () => {
    api.update.mockReturnValue(of(scene({ title: 'Opening', edited: true })));
    const { el, stable } = await render(view());

    const editButton = [...el.querySelectorAll('.scene button')].find(
      (b) => b.textContent?.trim() === 'Edit',
    ) as HTMLButtonElement;
    editButton.click();
    await stable();
    const title = el.querySelector('.edit input[formcontrolname="title"]') as HTMLInputElement;
    title.value = 'Opening';
    title.dispatchEvent(new Event('input'));
    (el.querySelector('.edit button[type="submit"]') as HTMLButtonElement).click();
    await stable();

    expect(api.update).toHaveBeenCalledWith(
      'p1',
      's1',
      expect.objectContaining({ version: 0, title: 'Opening', requiredAssets: ['presenter clip'] }),
    );
    expect(el.querySelector('.scene .tag')?.textContent).toContain('Edited');
  });
});
