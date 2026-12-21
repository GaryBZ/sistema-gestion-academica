import { Injectable, signal } from '@angular/core';
import { environment } from '../../../environments/environment';

/** Si el servidor tarda más que esto en contestar, está arrancando. */
const ESPERA_AVISO = 3_000;
const ENTRE_INTENTOS = 2_000;
const POR_INTENTO = 30_000;
const LIMITE = 180_000;

/** Respuestas del alojamiento cuando la API todavía no está en pie. */
export const apiDormida = (status: number) => [502, 503, 504].includes(status);

const pausa = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * El alojamiento gratuito apaga el servidor cuando nadie lo usa y tarda cerca
 * de un minuto en volver. Mientras tanto se muestra la pantalla de arranque.
 */
@Injectable({ providedIn: 'root' })
export class ArranqueService {
  readonly levantando = signal(false);
  private enCurso: Promise<void> | null = null;

  /** Termina cuando el servidor contesta (o no hay conexión). */
  comprobar(): Promise<void> {
    return (this.enCurso ??= this.esperar().finally(() => {
      this.enCurso = null;
      this.levantando.set(false);
    }));
  }

  private async esperar() {
    const limite = Date.now() + LIMITE;
    const aviso = setTimeout(() => this.levantando.set(true), ESPERA_AVISO);
    try {
      while (Date.now() < limite && !(await this.contesta())) {
        this.levantando.set(true);
        await pausa(ENTRE_INTENTOS);
      }
    } finally {
      clearTimeout(aviso);
    }
  }

  private async contesta(): Promise<boolean> {
    try {
      const r = await fetch(`${environment.apiUrl}/health`, { cache: 'no-store', signal: AbortSignal.timeout(POR_INTENTO) });
      return !apiDormida(r.status);
    } catch (e) {
      if ((e as Error).name === 'TimeoutError') return false;
      // Sin conexión: cada pantalla ya muestra su aviso. Si estaba arrancando, se insiste
      return !this.levantando() || !navigator.onLine;
    }
  }
}
