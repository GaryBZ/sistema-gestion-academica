import { Injectable, signal } from '@angular/core';

/** Aviso breve en la parte inferior de la pantalla. */
@Injectable({ providedIn: 'root' })
export class ToastService {
  /** Vacío = oculto. */
  readonly mensaje = signal('');
  /** Conserva el texto mientras dura la animación de salida. */
  readonly texto = signal('');
  private temporizador?: ReturnType<typeof setTimeout>;

  mostrar(mensaje: string) {
    this.mensaje.set(mensaje);
    this.texto.set(mensaje);
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.mensaje.set(''), 3500);
  }
}
