import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Incidencia, TipoIncidencia } from '../models';

@Injectable({ providedIn: 'root' })
export class IncidenciasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/incidencias`;

  listar(curso_id: number) {
    return this.http.get<Incidencia[]>(this.url, { params: { curso_id } });
  }
  crear(matricula_id: number, tipo: TipoIncidencia, descripcion: string) {
    return this.http.post<void>(this.url, { matricula_id, tipo, descripcion });
  }
  quitar(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
