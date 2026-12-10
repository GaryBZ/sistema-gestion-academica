import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { Icono } from '../../shared/components/icono/icono';

@Component({
  selector: 'app-navbar',
  imports: [RouterLink, Icono],
  host: { class: 'sticky top-0 z-20' },
  template: `
    <header class="flex h-16 items-center justify-between gap-4 bg-nav-bg px-4 text-white md:border-b md:border-line md:bg-surface md:px-8 md:text-ink-900">
      <div class="flex items-center gap-2.5 md:invisible">
        <img src="brand/isotipo.webp" alt="" class="h-10 w-auto" />
        <span class="display">6 de Agosto</span>
      </div>
      @if (auth.usuario(); as u) {
        <div class="flex items-center gap-1 md:gap-2">
          <div class="mr-1 hidden text-right sm:block">
            <div class="text-sm leading-tight font-semibold">{{ u.nombres }} {{ u.apellidos }}</div>
            <div class="text-xs opacity-70">{{ u.cargo || (u.rol === 'ADMIN' ? 'Administración' : 'Docente') }}</div>
          </div>
          <a routerLink="/cambiar-clave" class="grid size-10 place-items-center rounded-md hover:bg-black/10"
            title="Cambiar contraseña" aria-label="Cambiar contraseña"><app-icono nombre="clave" [tamano]="20" /></a>
          <button type="button" class="grid size-10 cursor-pointer place-items-center rounded-md hover:bg-black/10"
            title="Cerrar sesión" aria-label="Cerrar sesión" (click)="auth.salir()">
            <app-icono nombre="salir" [tamano]="20" />
          </button>
        </div>
      }
    </header>
  `,
})
export class Navbar {
  protected readonly auth = inject(AuthService);
}
