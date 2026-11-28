import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  API_BASE,
  AudienceLevel,
  CreateTopicRequest,
  GenerateTopicsRequest,
  Job,
  Page,
  Project,
  Topic,
  TopicCategory,
  TopicStatus,
} from './models';

export interface TopicQuery {
  category?: TopicCategory | null;
  difficulty?: AudienceLevel | null;
  status?: TopicStatus | null;
  q?: string | null;
  page?: number;
  size?: number;
}

@Injectable({ providedIn: 'root' })
export class TopicApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/topics`;

  list(query: TopicQuery = {}): Observable<Page<Topic>> {
    let params = new HttpParams()
      .set('page', query.page ?? 0)
      .set('size', query.size ?? 24)
      .set('sort', 'createdAt,desc');
    for (const key of ['category', 'difficulty', 'status', 'q'] as const) {
      const value = query[key];
      if (value) {
        params = params.set(key, value);
      }
    }
    return this.http.get<Page<Topic>>(this.url, { params });
  }

  /** Queues AI generation; poll the returned job. The key makes double-submits harmless. */
  generate(request: GenerateTopicsRequest, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(`${this.url}/generate`, request, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  create(request: CreateTopicRequest): Observable<Topic> {
    return this.http.post<Topic>(this.url, request);
  }

  /** Creates a DRAFT project from the topic. */
  select(id: string): Observable<Project> {
    return this.http.post<Project>(`${this.url}/${id}/select`, null);
  }

  archive(id: string): Observable<Topic> {
    return this.http.post<Topic>(`${this.url}/${id}/archive`, null);
  }

  restore(id: string): Observable<Topic> {
    return this.http.post<Topic>(`${this.url}/${id}/restore`, null);
  }
}
