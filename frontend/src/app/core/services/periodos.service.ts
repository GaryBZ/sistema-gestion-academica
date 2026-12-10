import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Periodo, PeriodoDatos } from '../models';

@Injectable({ providedIn: 'root' })
export class PeriodosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/periodos`;

  /** Periodo activo, compartido por el menú y las pantallas. */
  readonly actual = signal<Periodo | null>(null);

  listar() {
    return this.http.get<Periodo[]>(this.url);
  }
  activo() {
    return this.http.get<Periodo | null>(`${this.url}/activo`).pipe(tap((p) => this.actual.set(p)));
  }
  guardar(id: number | null, datos: PeriodoDatos) {
    const peticion = id
      ? this.http.put<Periodo>(`${this.url}/${id}`, datos)
      : this.http.post<Periodo>(this.url, datos);
    return peticion.pipe(tap((p) => this.sincronizar(p)));
  }
  activar(id: number) {
    return this.http.post<Periodo>(`${this.url}/${id}/activar`, {}).pipe(tap((p) => this.sincronizar(p)));
  }

  private sincronizar(p: Periodo) {
    if (p.estado === 'ACTIVO') this.actual.set(p);
  }
}
