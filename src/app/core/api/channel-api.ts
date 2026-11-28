import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { API_BASE, Channel, ChannelRequest } from './models';

@Injectable({ providedIn: 'root' })
export class ChannelApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${API_BASE}/channels`;

  list(): Observable<Channel[]> {
    return this.http.get<Channel[]>(this.url);
  }

  update(id: string, request: ChannelRequest): Observable<Channel> {
    return this.http.put<Channel>(`${this.url}/${id}`, request);
  }
}
