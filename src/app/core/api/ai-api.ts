import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, AiUsage } from './models';

@Injectable({ providedIn: 'root' })
export class AiApi {
  private readonly http = inject(HttpClient);

  usage(): Observable<AiUsage> {
    return this.http.get<AiUsage>(`${API_BASE}/ai/usage`);
  }
}
