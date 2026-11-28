import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { DashboardApi } from '../../core/api/dashboard-api';
import { DashboardSummary, PROJECT_STATUSES, ProjectStatus } from '../../core/api/models';
import { Dashboard } from './dashboard';

function summary(partial: Partial<Record<ProjectStatus, number>>): DashboardSummary {
  const byStatus = Object.fromEntries(PROJECT_STATUSES.map((s) => [s, partial[s] ?? 0])) as Record<
    ProjectStatus,
    number
  >;
  const total = Object.values(byStatus).reduce((a, b) => a + b, 0);
  return {
    totalProjects: total,
    drafts: byStatus.DRAFT,
    inProduction: byStatus.RENDERING,
    awaitingApproval: byStatus.SCRIPT_REVIEW,
    completed: byStatus.EXPORTED,
    failed: byStatus.FAILED,
    byStatus,
    recentProjects: [
      {
        id: 'p1',
        channelId: 'c1',
        topicId: null,
        title: 'How Java HashMap Works Internally',
        videoFormat: 'LONG_FORM',
        targetDurationSeconds: 540,
        language: 'en',
        audienceLevel: 'JUNIOR',
        visualStyle: 'ANIMATED_EXPLAINER',
        status: 'DRAFT',
        version: 0,
        createdAt: '2026-11-28T10:00:00Z',
        updatedAt: '2026-11-28T10:00:00Z',
      },
    ],
  };
}

async function render(response: Observable<DashboardSummary>): Promise<HTMLElement> {
  await TestBed.configureTestingModule({
    imports: [Dashboard],
    providers: [provideRouter([]), { provide: DashboardApi, useValue: { get: () => response } }],
  }).compileComponents();
  const fixture = TestBed.createComponent(Dashboard);
  await fixture.whenStable();
  return fixture.nativeElement as HTMLElement;
}

describe('Dashboard', () => {
  it('shows tiles, pipeline and recent projects', async () => {
    const el = await render(of(summary({ DRAFT: 2, RENDERING: 1, EXPORTED: 3 })));

    const tiles = Array.from(el.querySelectorAll('.tile')).map((t) => ({
      label: t.querySelector('.tile-label')?.textContent?.trim(),
      value: t.querySelector('.tile-value')?.textContent?.trim(),
    }));
    expect(tiles).toContainEqual({ label: 'Total projects', value: '6' });
    expect(tiles).toContainEqual({ label: 'Drafts', value: '2' });
    expect(el.querySelectorAll('.seg').length).toBe(3);
    expect(el.querySelector('.recent')?.textContent).toContain('How Java HashMap Works Internally');
  });

  it('shows an empty state with a call to action when there are no projects', async () => {
    const empty = { ...summary({}), recentProjects: [] };
    const el = await render(of(empty));
    expect(el.textContent).toContain('No projects yet');
    expect(el.querySelector('a[href="/projects/new"]')).not.toBeNull();
  });

  it('shows an error state when the backend is unreachable', async () => {
    const el = await render(throwError(() => new HttpErrorResponse({ status: 0 })));
    expect(el.textContent).toContain('Backend unreachable');
    expect(el.querySelector('button')?.textContent).toContain('Retry');
  });
});
