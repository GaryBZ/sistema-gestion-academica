import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

/** Barra superior del celular; en pantallas grandes la reemplaza el menú lateral. */
@Component({
  selector: 'app-navbar',
  imports: [RouterLink],
  host: { class: 'sticky top-0 z-20 block' },
  template: `
    <header class="flex h-16 items-center justify-between bg-nav-bg px-4 text-white">
      <a class="flex items-center gap-2.5" routerLink="/">
        <img src="brand/isotipo.webp" alt="" class="h-10 w-auto" />
        <span class="display">6 de Agosto</span>
      </a>
      @if (auth.usuario(); as u) {
        <a routerLink="/mi-cuenta" aria-label="Mi cuenta" class="avatar bg-primary-600! text-white!">
          {{ u.nombres[0] }}{{ u.apellidos[0] }}
        </a>
      }
    </header>
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
}
