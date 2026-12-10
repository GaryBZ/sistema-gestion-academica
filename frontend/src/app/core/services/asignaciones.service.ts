import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Asignacion, Asignatura } from '../models';

@Injectable({ providedIn: 'root' })
export class AsignacionesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/asignaciones`;

  asignaturas() {
    return this.http.get<Asignatura[]>(`${environment.apiUrl}/asignaturas`);
  }
  crearAsignatura(nombre: string) {
    return this.http.post<Asignatura>(`${environment.apiUrl}/asignaturas`, { nombre });
  }
  /** Qué docente dicta cada materia en un curso. */
  porCurso(curso_id: number) {
    return this.http.get<{ asignatura_id: number; docente_id: number }[]>(this.url, { params: { curso_id } });
  }
  listar(docente_id: number) {
    return this.http.get<Asignacion[]>(this.url, { params: { docente_id } });
  }
  crear(docente_id: number, asignatura_id: number, curso_ids: number[]) {
    return this.http.post<Asignacion[]>(this.url, { docente_id, asignatura_id, curso_ids });
  }
  quitar(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
}
