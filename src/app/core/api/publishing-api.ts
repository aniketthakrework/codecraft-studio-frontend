import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  API_BASE,
  ExportView,
  Job,
  MetadataView,
  Music,
  ThumbnailView,
  UpdateMetadataRequest,
} from './models';

/** Background music, thumbnail, YouTube metadata and export package of a project. */
@Injectable({ providedIn: 'root' })
export class PublishingApi {
  private readonly http = inject(HttpClient);

  private url(projectId: string): string {
    return `${API_BASE}/projects/${projectId}`;
  }

  uploadMusic(
    projectId: string,
    file: File,
    license: string | null,
    volume: number,
  ): Observable<Music> {
    const form = new FormData();
    form.append('file', file);
    if (license) form.append('license', license);
    form.append('volume', String(volume));
    return this.http.post<Music>(`${this.url(projectId)}/music`, form);
  }

  updateMusic(
    projectId: string,
    changes: { volume?: number; license?: string },
  ): Observable<Music> {
    return this.http.patch<Music>(`${this.url(projectId)}/music`, changes);
  }

  deleteMusic(projectId: string): Observable<void> {
    return this.http.delete<void>(`${this.url(projectId)}/music`);
  }

  thumbnail(projectId: string): Observable<ThumbnailView> {
    return this.http.get<ThumbnailView>(`${this.url(projectId)}/thumbnail`);
  }

  makeThumbnail(
    projectId: string,
    text: string,
    frameAssetId: string | null,
  ): Observable<ThumbnailView> {
    return this.http.post<ThumbnailView>(`${this.url(projectId)}/thumbnail`, {
      text,
      frameAssetId,
    });
  }

  metadata(projectId: string): Observable<MetadataView> {
    return this.http.get<MetadataView>(`${this.url(projectId)}/metadata`);
  }

  /** Writes the YouTube metadata with AI; poll the job. */
  generateMetadata(projectId: string, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(`${this.url(projectId)}/metadata/generate`, null, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  updateMetadata(projectId: string, request: UpdateMetadataRequest): Observable<MetadataView> {
    return this.http.put<MetadataView>(`${this.url(projectId)}/metadata`, request);
  }

  exportInfo(projectId: string): Observable<ExportView> {
    return this.http.get<ExportView>(`${this.url(projectId)}/export`);
  }

  /** Builds the export package; poll the job. */
  createExport(projectId: string, idempotencyKey: string): Observable<Job> {
    return this.http.post<Job>(`${this.url(projectId)}/export`, null, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }
}
