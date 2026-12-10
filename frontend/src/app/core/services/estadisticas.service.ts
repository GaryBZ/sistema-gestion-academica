import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { ConteoEstudiante, Estadisticas } from '../models';

@Injectable({ providedIn: 'root' })
export class EstadisticasService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/estadisticas`;

  resumen(periodo_id: number, desde: string, hasta: string) {
    return this.http.get<Estadisticas>(this.url, { params: { periodo_id, desde, hasta } });
  }
  /** Solo los estudiantes con alguna novedad. */
  estudiantes(periodo_id: number, desde: string, hasta: string) {
    return this.http.get<ConteoEstudiante[]>(`${this.url}/estudiantes`, { params: { periodo_id, desde, hasta } });
  }
}
