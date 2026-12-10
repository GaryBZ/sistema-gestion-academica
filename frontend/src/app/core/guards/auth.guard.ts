import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from '../models';
import { AuthService } from '../services/auth.service';

/** Exige sesión y, si la clave sigue siendo la inicial, obliga a cambiarla. */
export const sesionGuard: CanActivateFn = (ruta) => {
  const usuario = inject(AuthService).usuario();
  const router = inject(Router);
  if (!usuario) return router.parseUrl('/login');
  if (usuario.debe_cambiar_clave && ruta.routeConfig?.path !== 'cambiar-clave') {
    return router.parseUrl('/cambiar-clave');
  }
  return true;
};

export const rolGuard =
  (rol: Rol): CanActivateFn =>
  () => {
    const auth = inject(AuthService);
    return auth.usuario()?.rol === rol || inject(Router).parseUrl(auth.rutaInicio());
  };
