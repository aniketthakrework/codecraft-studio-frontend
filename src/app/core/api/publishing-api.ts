import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, Music, ThumbnailView } from './models';

/** Background music and thumbnail of a project. */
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
}
