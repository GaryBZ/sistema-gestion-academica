import { HttpErrorResponse } from '@angular/common/http';

/** Convierte un error de la API en un texto para el usuario. */
export function mensajeError(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 0) return 'No hay conexión con el servidor. Inténtalo de nuevo';
    if (error.error?.mensaje) return error.error.mensaje;
  }
  return 'Ocurrió un error inesperado';
}
