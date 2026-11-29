import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, Job, Scene, ScenesView, UpdateSceneRequest } from './models';

@Injectable({ providedIn: 'root' })
export class SceneApi {
  private readonly http = inject(HttpClient);

  private url(projectId: string): string {
    return `${API_BASE}/projects/${projectId}/scenes`;
  }

  get(projectId: string): Observable<ScenesView> {
    return this.http.get<ScenesView>(this.url(projectId));
  }

  /** Plans every scene from the approved script (replaces existing scenes); poll the job. */
  plan(projectId: string, instructions: string | null, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(
      `${this.url(projectId)}/generate`,
      { instructions },
      { headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }) },
    );
  }

  /** Re-plans one scene's visual; its narration is kept. */
  replan(
    projectId: string,
    sceneId: string,
    instructions: string | null,
    idempotencyKey: string,
  ): Observable<Job> {
    return this.http.post<Job>(
      `${this.url(projectId)}/${sceneId}/regenerate`,
      { instructions },
      { headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }) },
    );
  }

  update(projectId: string, sceneId: string, request: UpdateSceneRequest): Observable<Scene> {
    return this.http.put<Scene>(`${this.url(projectId)}/${sceneId}`, request);
  }

  reorder(projectId: string, sceneIds: string[]): Observable<ScenesView> {
    return this.http.put<ScenesView>(`${this.url(projectId)}/order`, { sceneIds });
  }

  delete(projectId: string, sceneId: string): Observable<void> {
    return this.http.delete<void>(`${this.url(projectId)}/${sceneId}`);
  }
}
