import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Sesion } from '../models';

const CLAVE = 'sga.sesion';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly url = `${environment.apiUrl}/auth`;

  // Se guarda el usuario junto al token para abrir la app al instante, sin
  // esperar al servidor. Los permisos reales los valida siempre la API.
  private readonly sesion = signal<Sesion | null>(leerSesion());
  readonly usuario = computed(() => this.sesion()?.usuario ?? null);
  readonly token = computed(() => this.sesion()?.token ?? null);

  login(cedula: string, clave: string) {
    return this.http.post<Sesion>(`${this.url}/login`, { cedula, clave }).pipe(tap((s) => this.guardar(s)));
  }

  cambiarClave(clave_actual: string, clave_nueva: string) {
    return this.http
      .put<Sesion>(`${this.url}/clave`, { clave_actual, clave_nueva })
      .pipe(tap((s) => this.guardar(s)));
  }

  salir() {
    this.sesion.set(null);
    localStorage.removeItem(CLAVE);
    this.router.navigateByUrl('/login');
  }

  rutaInicio(): string {
    const usuario = this.usuario();
    if (!usuario) return '/login';
    if (usuario.debe_cambiar_clave) return '/cambiar-clave';
    return usuario.rol === 'ADMIN' ? '/admin' : '/docente';
  }

  private guardar(sesion: Sesion) {
    this.sesion.set(sesion);
    localStorage.setItem(CLAVE, JSON.stringify(sesion));
  }
}

function leerSesion(): Sesion | null {
  try {
    return JSON.parse(localStorage.getItem(CLAVE) ?? 'null');
  } catch {
    return null;
  }
}
