import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ProjectApi } from './project-api';

describe('ProjectApi', () => {
  let api: ProjectApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ProjectApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists projects sorted by most recent update, with optional status filter', () => {
    api.list({ status: 'DRAFT', page: 2, size: 10 }).subscribe();

    const req = http.expectOne((r) => r.url === '/api/v1/projects');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('DRAFT');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('size')).toBe('10');
    expect(req.request.params.get('sort')).toBe('updatedAt,desc');
    req.flush({ content: [], page: 2, size: 10, totalElements: 0, totalPages: 0 });
  });

  it('omits the status filter when not set', () => {
    api.list().subscribe();
    const req = http.expectOne((r) => r.url === '/api/v1/projects');
    expect(req.request.params.has('status')).toBe(false);
    req.flush({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 });
  });

  it('sends updates with PUT to the project URL', () => {
    api
      .update('p1', {
        topicId: null,
        title: 'T',
        videoFormat: 'LONG_FORM',
        targetDurationSeconds: 540,
        language: 'en',
        audienceLevel: 'JUNIOR',
        visualStyle: 'MIXED',
        version: 3,
      })
      .subscribe();

    const req = http.expectOne('/api/v1/projects/p1');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body.version).toBe(3);
    req.flush({});
  });
});
