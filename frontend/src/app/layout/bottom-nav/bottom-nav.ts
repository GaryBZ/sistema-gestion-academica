import { Component, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { Icono } from '../../shared/components/icono/icono';
import { OpcionMenu } from '../menu';

@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive, Icono],
  template: `
    @if (opciones().length > 1) {
      <nav aria-label="Principal"
        class="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        @for (o of opciones(); track o.ruta) {
          <a [routerLink]="o.ruta" routerLinkActive="text-primary-600! font-semibold" ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: true }"
            class="flex min-w-18 flex-1 flex-col items-center gap-1 py-2.5 text-xs text-ink-500">
            <app-icono [nombre]="o.icono" [tamano]="20" /> {{ o.texto }}
          </a>
        }
      </nav>
    }
  `,
})
export class BottomNav {
  readonly opciones = input.required<OpcionMenu[]>();
}
