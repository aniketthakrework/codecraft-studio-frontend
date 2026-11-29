import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, Job, Project, RenderView } from './models';

@Injectable({ providedIn: 'root' })
export class RenderApi {
  private readonly http = inject(HttpClient);

  get(projectId: string): Observable<RenderView> {
    return this.http.get<RenderView>(`${API_BASE}/projects/${projectId}/render`);
  }

  /** Starts a render; poll the returned job. */
  render(projectId: string, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(`${API_BASE}/projects/${projectId}/render`, null, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  /** Approves the rendered video after review. */
  approve(projectId: string): Observable<Project> {
    return this.http.post<Project>(`${API_BASE}/projects/${projectId}/approve`, null);
  }
}
