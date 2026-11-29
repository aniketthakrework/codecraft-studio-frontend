import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, Job, VisualsView } from './models';

@Injectable({ providedIn: 'root' })
export class VisualApi {
  private readonly http = inject(HttpClient);

  get(projectId: string): Observable<VisualsView> {
    return this.http.get<VisualsView>(`${API_BASE}/projects/${projectId}/visuals`);
  }

  /** Draws scenes without up-to-date visuals (all with `force`); poll the job. */
  generate(projectId: string, force: boolean, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(
      `${API_BASE}/projects/${projectId}/assets/generate`,
      { force },
      { headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }) },
    );
  }

  regenerateScene(projectId: string, sceneId: string, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(`${API_BASE}/projects/${projectId}/scenes/${sceneId}/visual`, null, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }
}
