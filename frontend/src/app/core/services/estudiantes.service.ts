import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { CursoImportado, Estudiante, EstudianteDatos, FichaEstudiante, ResultadoImportacion } from '../models';

@Injectable({ providedIn: 'root' })
export class EstudiantesService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/estudiantes`;

  listar(periodo_id: number) {
    return this.http.get<Estudiante[]>(this.url, { params: { periodo_id } });
  }
  ficha(matriculaId: number) {
    return this.http.get<FichaEstudiante>(`${this.url}/${matriculaId}`);
  }
  /** matriculaId null = nuevo. */
  guardar(matriculaId: number | null, datos: EstudianteDatos): Observable<unknown> {
    return matriculaId
      ? this.http.put<void>(`${this.url}/${matriculaId}`, datos)
      : this.http.post<{ matricula_id: number }>(this.url, datos);
  }
  importar(periodo_id: number, cursos: CursoImportado[]) {
    return this.http.post<ResultadoImportacion>(`${this.url}/importar`, { periodo_id, cursos });
  }
}
