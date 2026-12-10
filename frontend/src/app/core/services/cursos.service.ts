import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Curso, CursoDatos } from '../models';

@Injectable({ providedIn: 'root' })
export class CursosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/cursos`;

  listar(periodo_id: number) {
    return this.http.get<Curso[]>(this.url, { params: { periodo_id } });
  }
  crear(periodo_id: number, datos: CursoDatos) {
    return this.http.post<Curso>(this.url, { periodo_id, ...datos });
  }
  actualizar(id: number, datos: CursoDatos) {
    return this.http.put<Curso>(`${this.url}/${id}`, datos);
  }
  cambiarEstado(id: number, activo: boolean) {
    return this.http.patch<Curso>(`${this.url}/${id}/estado`, { activo });
  }
}
