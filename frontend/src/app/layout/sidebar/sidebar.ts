import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icono } from '../../shared/components/icono/icono';
import { OpcionMenu } from '../menu';

@Component({
  selector: 'app-sidebar',
  imports: [RouterLink, RouterLinkActive, Icono],
  template: `
    <aside class="sticky top-0 flex h-dvh flex-col gap-5 bg-nav-bg p-4 text-nav-text">
      <div class="flex items-center gap-3 border-b border-nav-line pb-4">
        <img class="w-12" src="brand/isotipo.webp" alt="" width="48" height="59" />
        <div>
          <div class="display text-base leading-tight text-white">Colegio de Bachillerato 6 de Agosto</div>
          <div class="mt-0.5 text-xs text-nav-text-dim">Gestión Académica</div>
        </div>
      </div>
      <nav class="grid gap-0.5" aria-label="Principal">
        @for (o of opciones(); track o.ruta) {
          <a [routerLink]="o.ruta" routerLinkActive="bg-white/10 font-semibold text-white" ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: true }"
            class="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-white/5">
            <app-icono [nombre]="o.icono" /> {{ o.texto }}
          </a>
        }
      </nav>
    </aside>
  `,
})
export class Sidebar {
  readonly opciones = input.required<OpcionMenu[]>();
}
