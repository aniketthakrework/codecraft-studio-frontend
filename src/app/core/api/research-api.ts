import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  API_BASE,
  AddSourceRequest,
  Job,
  Research,
  ResearchFact,
  ResearchSource,
  VerificationStatus,
} from './models';

@Injectable({ providedIn: 'root' })
export class ResearchApi {
  private readonly http = inject(HttpClient);

  private url(projectId: string): string {
    return `${API_BASE}/projects/${projectId}/research`;
  }

  get(projectId: string): Observable<Research> {
    return this.http.get<Research>(this.url(projectId));
  }

  /** Starts or re-runs research; poll the returned job. */
  start(projectId: string, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(this.url(projectId), null, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  addSource(projectId: string, request: AddSourceRequest): Observable<ResearchSource> {
    return this.http.post<ResearchSource>(`${this.url(projectId)}/sources`, request);
  }

  deleteSource(projectId: string, sourceId: string): Observable<void> {
    return this.http.delete<void>(`${this.url(projectId)}/sources/${sourceId}`);
  }

  reviewFact(
    projectId: string,
    factId: string,
    status: VerificationStatus,
    note?: string | null,
  ): Observable<ResearchFact> {
    return this.http.patch<ResearchFact>(`${this.url(projectId)}/facts/${factId}`, {
      status,
      note: note ?? null,
    });
  }
}
