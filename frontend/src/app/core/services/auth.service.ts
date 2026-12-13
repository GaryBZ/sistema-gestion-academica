import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Sesion, Usuario, UsuarioDatos } from '../models';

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

  /**
   * Con "Recordarme" la sesión queda guardada en el equipo; sin marcarlo se
   * borra al cerrar el navegador.
   */
  login(cedula: string, clave: string, recordar: boolean) {
    return this.http
      .post<Sesion>(`${this.url}/login`, { cedula, clave, recordar })
      .pipe(tap((s) => this.guardar(s, recordar ? localStorage : sessionStorage)));
  }

  cambiarClave(clave_actual: string, clave_nueva: string) {
    return this.http
      .put<Sesion>(`${this.url}/clave`, { clave_actual, clave_nueva })
      .pipe(tap((s) => this.guardar(s)));
  }

  refrescar() {
    return this.http.get<Usuario>(`${this.url}/me`).pipe(tap((u) => this.actualizarUsuario(u)));
  }

  actualizarPerfil(datos: Pick<UsuarioDatos, 'correo' | 'telefono' | 'titulos'>) {
    return this.http.put<Usuario>(`${this.url}/me`, datos).pipe(tap((u) => this.actualizarUsuario(u)));
  }

  salir() {
    this.sesion.set(null);
    localStorage.removeItem(CLAVE);
    sessionStorage.removeItem(CLAVE);
    this.router.navigateByUrl('/login');
  }

  rutaInicio(): string {
    const usuario = this.usuario();
    if (!usuario) return '/login';
    if (usuario.debe_cambiar_clave) return '/cambiar-clave';
    return usuario.rol === 'ADMIN' ? '/admin' : '/docente';
  }

  private actualizarUsuario(usuario: Usuario) {
    const token = this.token();
    if (token) this.guardar({ token, usuario });
  }

  /** Por defecto se guarda donde ya estaba la sesión. */
  private guardar(sesion: Sesion, lugar = sessionStorage.getItem(CLAVE) ? sessionStorage : localStorage) {
    this.sesion.set(sesion);
    (lugar === localStorage ? sessionStorage : localStorage).removeItem(CLAVE);
    lugar.setItem(CLAVE, JSON.stringify(sesion));
  }
}

function leerSesion(): Sesion | null {
  try {
    return JSON.parse(sessionStorage.getItem(CLAVE) ?? localStorage.getItem(CLAVE) ?? 'null');
  } catch {
    return null;
  }
}
