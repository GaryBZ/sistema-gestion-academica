import { Component, computed, inject, input, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Icono } from '../../shared/components/icono/icono';
import { Modal } from '../../shared/components/modal/modal';
import { GrupoMenu } from '../menu';

/** Menú del celular: hasta 5 opciones; si hay más, las primeras 4 y "Más". */
@Component({
  selector: 'app-bottom-nav',
  imports: [RouterLink, RouterLinkActive, Icono, Modal],
  template: `
    @if (todas().length > 1) {
      <nav aria-label="Principal"
        class="fixed inset-x-0 bottom-0 z-20 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)]">
        @for (o of visibles(); track o.ruta) {
          <a [routerLink]="o.ruta" routerLinkActive="text-primary-600! font-semibold" ariaCurrentWhenActive="page"
            [routerLinkActiveOptions]="{ exact: true }"
            class="flex min-w-0 flex-1 flex-col items-center gap-1 py-2.5 text-xs text-ink-500">
            <app-icono [nombre]="o.icono" [tamano]="20" /> {{ o.texto }}
          </a>
        }
        @if (todas().length > 5) {
          <button type="button" (click)="abierto.set(true)" aria-haspopup="dialog"
            class="flex min-w-0 flex-1 cursor-pointer flex-col items-center gap-1 py-2.5 text-xs text-ink-500">
            <app-icono nombre="menu" [tamano]="20" /> Más
          </button>
        }
      </nav>
    }
    @if (abierto()) {
      <app-modal titulo="Menú" (cerrar)="abierto.set(false)">
        <div class="grid gap-4">
          @for (g of grupos(); track g.titulo) {
            <div>
              @if (g.titulo) { <p class="eyebrow mb-1">{{ g.titulo }}</p> }
              @for (o of g.opciones; track o.ruta) {
                <button type="button" (click)="ir(o.ruta)"
                  class="flex w-full cursor-pointer items-center gap-3 rounded-sm px-2 py-2.5 text-left hover:bg-surface-3"
                  [class]="router.url.split('?')[0] === o.ruta ? 'font-semibold text-primary-600' : ''">
                  <app-icono [nombre]="o.icono" [tamano]="20" /> {{ o.texto }}
                </button>
              }
            </div>
          }
        </div>
      </app-modal>
    }
  `,
})
export class BottomNav {
  readonly grupos = input.required<GrupoMenu[]>();
  protected readonly router = inject(Router);
  protected readonly abierto = signal(false);
  protected readonly todas = computed(() => this.grupos().flatMap((g) => g.opciones));
  protected readonly visibles = computed(() => {
    if (this.todas().length <= 5) return this.todas();
    // En el celular importa más el día a día que los reportes
    const fijas = ['/admin', '/asistencia', '/estudiantes', '/tutoria'];
    return this.todas().filter((o) => fijas.includes(o.ruta));
  });

  protected ir(ruta: string) {
    this.abierto.set(false);
    this.router.navigateByUrl(ruta);
  }
}
