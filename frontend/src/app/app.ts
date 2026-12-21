import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ArranqueService } from './core/services/arranque.service';
import { ToastService } from './core/services/toast.service';
import { Arranque } from './shared/components/arranque/arranque';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Arranque],
  template: `
    <router-outlet />
    <div class="toast" [class.show]="toast.mensaje()" role="status" aria-live="polite">{{ toast.texto() }}</div>
    @if (arranque.levantando()) { <app-arranque /> }
  `,
})
export class App {
  protected readonly toast = inject(ToastService);
  protected readonly arranque = inject(ArranqueService);

  constructor() {
    // Despierta al servidor desde que se abre la app, aun en la pantalla de ingreso
    this.arranque.comprobar();
  }
}
