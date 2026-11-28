import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  API_BASE,
  CreateProjectRequest,
  Page,
  Project,
  ProjectStatus,
  UpdateProjectRequest,
} from './models';

export interface ProjectQuery {
  status?: ProjectStatus | null;
  page?: number;
  size?: number;
}

@Injectable({ providedIn: 'root' })
export class ProjectApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/projects`;

  list(query: ProjectQuery = {}): Observable<Page<Project>> {
    let params = new HttpParams()
      .set('page', query.page ?? 0)
      .set('size', query.size ?? 20)
      .set('sort', 'updatedAt,desc');
    if (query.status) {
      params = params.set('status', query.status);
    }
    return this.http.get<Page<Project>>(this.url, { params });
  }

  get(id: string): Observable<Project> {
    return this.http.get<Project>(`${this.url}/${id}`);
  }

  create(request: CreateProjectRequest): Observable<Project> {
    return this.http.post<Project>(this.url, request);
  }

  update(id: string, request: UpdateProjectRequest): Observable<Project> {
    return this.http.put<Project>(`${this.url}/${id}`, request);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
