import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  API_BASE,
  GenerateScriptRequest,
  Job,
  ScriptVersion,
  ScriptView,
  UpdateScriptRequest,
} from './models';

@Injectable({ providedIn: 'root' })
export class ScriptApi {
  private readonly http = inject(HttpClient);

  private url(projectId: string): string {
    return `${API_BASE}/projects/${projectId}/script`;
  }

  get(projectId: string): Observable<ScriptView> {
    return this.http.get<ScriptView>(this.url(projectId));
  }

  version(projectId: string, versionNumber: number): Observable<ScriptVersion> {
    return this.http.get<ScriptVersion>(`${this.url(projectId)}/versions/${versionNumber}`);
  }

  /** Writes a new version (whole script, or one section with `sectionIndex`); poll the job. */
  generate(
    projectId: string,
    request: GenerateScriptRequest,
    idempotencyKey: string,
  ): Observable<Job> {
    const path = request.sectionIndex == null ? 'generate' : 'regenerate';
    return this.http.post<Job>(`${this.url(projectId)}/${path}`, request, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  update(projectId: string, request: UpdateScriptRequest): Observable<ScriptVersion> {
    return this.http.put<ScriptVersion>(this.url(projectId), request);
  }

  approve(projectId: string, version: number): Observable<ScriptVersion> {
    return this.http.post<ScriptVersion>(`${this.url(projectId)}/approve`, { version });
  }

  restore(projectId: string, versionNumber: number): Observable<ScriptVersion> {
    return this.http.post<ScriptVersion>(
      `${this.url(projectId)}/versions/${versionNumber}/restore`,
      null,
    );
  }
}
