import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';
import { Usuario, UsuarioDatos } from '../models';

@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiUrl}/usuarios`;

  listar(rol?: 'ADMIN' | 'DOCENTE') {
    return this.http.get<Usuario[]>(this.url, { params: rol ? { rol } : {} });
  }
  guardar(id: number | null, datos: UsuarioDatos) {
    return id
      ? this.http.put<Usuario>(`${this.url}/${id}`, datos)
      : this.http.post<Usuario>(this.url, datos);
  }
  cambiarEstado(id: number, activo: boolean) {
    return this.http.patch<Usuario>(`${this.url}/${id}/estado`, { activo });
  }
  restablecerClave(id: number) {
    return this.http.post<{ mensaje: string }>(`${this.url}/${id}/restablecer-clave`, {});
  }
}
