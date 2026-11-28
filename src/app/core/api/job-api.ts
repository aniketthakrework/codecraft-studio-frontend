import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, Job } from './models';

@Injectable({ providedIn: 'root' })
export class JobApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/jobs`;

  get(id: string): Observable<Job> {
    return this.http.get<Job>(`${this.url}/${id}`);
  }

  cancel(id: string): Observable<Job> {
    return this.http.post<Job>(`${this.url}/${id}/cancel`, {});
  }

  retry(id: string): Observable<Job> {
    return this.http.post<Job>(`${this.url}/${id}/retry`, {});
  }
}
