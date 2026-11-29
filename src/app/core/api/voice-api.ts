import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  API_BASE,
  GenerateNarrationRequest,
  Job,
  NarrationView,
  VoiceProfile,
  VoiceProfileRequest,
} from './models';

@Injectable({ providedIn: 'root' })
export class VoiceApi {
  private readonly http = inject(HttpClient);

  get(projectId: string): Observable<NarrationView> {
    return this.http.get<NarrationView>(`${API_BASE}/projects/${projectId}/voice`);
  }

  /** Narrates scenes without up-to-date audio (all with `force`); poll the job. */
  generate(
    projectId: string,
    request: GenerateNarrationRequest,
    idempotencyKey: string,
  ): Observable<Job> {
    return this.http.post<Job>(`${API_BASE}/projects/${projectId}/voice/generate`, request, {
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  regenerateScene(
    projectId: string,
    sceneId: string,
    voiceProfileId: string | null,
    idempotencyKey: string,
  ): Observable<Job> {
    let params = new HttpParams();
    if (voiceProfileId) params = params.set('voiceProfileId', voiceProfileId);
    return this.http.post<Job>(`${API_BASE}/projects/${projectId}/scenes/${sceneId}/voice`, null, {
      params,
      headers: new HttpHeaders({ 'Idempotency-Key': idempotencyKey }),
    });
  }

  profiles(): Observable<VoiceProfile[]> {
    return this.http.get<VoiceProfile[]>(`${API_BASE}/voice-profiles`);
  }

  createProfile(request: VoiceProfileRequest): Observable<VoiceProfile> {
    return this.http.post<VoiceProfile>(`${API_BASE}/voice-profiles`, request);
  }

  updateProfile(id: string, request: VoiceProfileRequest): Observable<VoiceProfile> {
    return this.http.put<VoiceProfile>(`${API_BASE}/voice-profiles/${id}`, request);
  }

  deleteProfile(id: string): Observable<void> {
    return this.http.delete<void>(`${API_BASE}/voice-profiles/${id}`);
  }
}
