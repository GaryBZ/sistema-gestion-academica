import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Clase, HoraClase, Nivel } from '../models';

@Injectable({ providedIn: 'root' })
export class HorariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/horarios`;
  private readonly urlHoras = `${environment.apiUrl}/horas`;

  /** Horas de clase de EGB y Bachillerato. */
  horas() {
    return this.http.get<HoraClase[]>(this.urlHoras);
  }
  /** Al docente le devuelve solo sus clases. */
  listar() {
    return this.http.get<Clase[]>(this.url);
  }
  asignar(datos: { curso_id: number; dia_semana: number; horas: number[]; asignatura_id: number; docente_id: number }) {
    return this.http.post<void>(this.url, datos);
  }
  /** Reemplaza las horas de la lista; crea las materias que falten. */
  importar(clases: { curso_id: number; dia_semana: number; hora: number; asignatura: string; docente_id: number }[]) {
    return this.http.post<void>(`${this.url}/importar`, { clases });
  }
  quitar(id: number) {
    return this.http.delete<void>(`${this.url}/${id}`);
  }
  guardarHoras(nivel: Nivel, horas: { hora_inicio: string; hora_fin: string }[]) {
    return this.http.put<HoraClase[]>(this.urlHoras, { nivel, horas });
  }
}
