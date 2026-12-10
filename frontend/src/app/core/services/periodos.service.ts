import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Periodo, PeriodoDatos } from '../models';

@Injectable({ providedIn: 'root' })
export class PeriodosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/periodos`;

  listar() {
    return this.http.get<Periodo[]>(this.url);
  }
  activo() {
    return this.http.get<Periodo | null>(`${this.url}/activo`);
  }
  guardar(id: number | null, datos: PeriodoDatos) {
    return id
      ? this.http.put<Periodo>(`${this.url}/${id}`, datos)
      : this.http.post<Periodo>(this.url, datos);
  }
  activar(id: number) {
    return this.http.post<Periodo>(`${this.url}/${id}/activar`, {});
  }
}
