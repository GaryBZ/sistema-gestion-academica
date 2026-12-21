import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, finalize, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ArranqueService, apiDormida } from '../services/arranque.service';

const DEMORA = 2_000;

/** Si la API tarda, revisa si está arrancando; si rechazó una consulta por eso, la repite al volver. */
export const arranqueInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);

  const arranque = inject(ArranqueService);
  const demora = setTimeout(() => arranque.comprobar(), DEMORA);
  // Lo que guarda datos no se repite: podría haberse registrado ya
  const repetible = req.method === 'GET' || req.url.endsWith('/auth/login');

  return next(req).pipe(
    finalize(() => clearTimeout(demora)),
    catchError((e: HttpErrorResponse) =>
      repetible && apiDormida(e.status) ? from(arranque.comprobar()).pipe(switchMap(() => next(req))) : throwError(() => e)),
  );
};
