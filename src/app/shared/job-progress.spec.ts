import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Job } from '../core/api/models';
import { JOB_POLL_INTERVAL_MS, JobProgress } from './job-progress';

function job(partial: Partial<Job>): Job {
  return {
    id: 'j1',
    projectId: null,
    type: 'TOPIC_GENERATION',
    status: 'RUNNING',
    progress: 0,
    progressMessage: null,
    attempts: 1,
    maxAttempts: 3,
    cancelRequested: false,
    result: null,
    errorMessage: null,
    runAfter: '2026-11-28T10:00:00Z',
    createdAt: '2026-11-28T10:00:00Z',
    startedAt: null,
    completedAt: null,
    updatedAt: '2026-11-28T10:00:00Z',
    ...partial,
  };
}

describe('JobProgress', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [JobProgress],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: JOB_POLL_INTERVAL_MS, useValue: 5 },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  async function start() {
    const fixture = TestBed.createComponent(JobProgress);
    fixture.componentRef.setInput('jobId', 'j1');
    const finished: Job[] = [];
    fixture.componentInstance.finished.subscribe((j) => finished.push(j));
    await fixture.whenStable();
    return { fixture, finished, el: fixture.nativeElement as HTMLElement };
  }

  async function respond(fixture: { whenStable(): Promise<unknown> }, body: Job) {
    const req = await vi.waitFor(() => http.expectOne('/api/v1/jobs/j1'));
    req.flush(body);
    await fixture.whenStable();
  }

  it('polls until the job finishes, showing progress, then emits once', async () => {
    const { fixture, finished, el } = await start();

    await respond(fixture, job({ progress: 40, progressMessage: 'Generating ideas' }));
    expect(el.textContent).toContain('40%');
    expect(el.textContent).toContain('Generating ideas');
    expect(finished).toHaveLength(0);

    await respond(fixture, job({ status: 'SUCCEEDED', progress: 100 }));
    expect(el.textContent).toContain('Done');
    expect(finished.map((j) => j.status)).toEqual(['SUCCEEDED']);

    await new Promise((r) => setTimeout(r, 30));
    http.expectNone('/api/v1/jobs/j1'); // polling stopped
  });

  it('shows the error and a retry button for a failed job', async () => {
    const { fixture, el } = await start();
    await respond(fixture, job({ status: 'FAILED', errorMessage: 'OpenAI rejected the API key.' }));

    expect(el.textContent).toContain('OpenAI rejected the API key.');
    expect(Array.from(el.querySelectorAll('button')).map((b) => b.textContent?.trim())).toEqual([
      'Retry',
    ]);
  });

  it('explains a pending automatic retry', async () => {
    const { fixture, el } = await start();
    await respond(
      fixture,
      job({ status: 'QUEUED', attempts: 1, errorMessage: 'OpenAI HTTP 429: rate limited' }),
    );
    expect(el.textContent).toContain('Retrying (attempt 2 of 3)');
    expect(el.textContent).toContain('Last attempt failed: OpenAI HTTP 429');
    fixture.destroy();
  });
});
