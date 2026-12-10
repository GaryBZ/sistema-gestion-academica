import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ToastService } from './core/services/toast.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `
    <router-outlet />
    <div class="toast" [class.show]="toast.mensaje()" role="status" aria-live="polite">{{ toast.texto() }}</div>
  `,
})
export class App {
  protected readonly toast = inject(ToastService);
}
