import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Calendario, MarcaCalendario } from '../models';

@Injectable({ providedIn: 'root' })
export class CalendarioService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/calendario`;

  obtener(periodo_id: number) {
    return this.http.get<Calendario>(this.url, { params: { periodo_id } });
  }
  /** Devuelve el calendario ya actualizado. */
  marcar(marca: MarcaCalendario) {
    return this.http.put<Calendario>(this.url, marca);
  }
}
