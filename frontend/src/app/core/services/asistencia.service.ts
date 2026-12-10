import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { AsistenciaCurso, ControlDia, Curso, Marca } from '../models';

@Injectable({ providedIn: 'root' })
export class AsistenciaService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/asistencia`;

  /** Todos los cursos para el administrador; para un docente, los que dicta o tutora. */
  cursos() {
    return this.http.get<Curso[]>(`${this.url}/cursos`);
  }
  obtener(curso_id: number) {
    return this.http.get<AsistenciaCurso>(this.url, { params: { curso_id } });
  }
  /** Pone o quita una sola marca. */
  marcar(matricula_id: number, fecha: string, marca: Marca, activa: boolean) {
    return this.http.put<void>(this.url, { matricula_id, fecha, marca, activa });
  }
  control(fecha: string) {
    return this.http.get<ControlDia>(`${this.url}/listas`, { params: { fecha } });
  }
  confirmarLista(curso_id: number, fecha: string) {
    return this.http.post<void>(`${this.url}/listas`, { curso_id, fecha });
  }
}
