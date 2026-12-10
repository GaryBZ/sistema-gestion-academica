import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

export interface Barra {
  texto: string;
  valor: number;
  detalle: string;
}

/** Barras horizontales de una sola medida, con su valor al final. */
@Component({
  selector: 'app-barras',
  imports: [DecimalPipe],
  template: `
    <ul class="grid gap-0.5">
      @for (b of barras(); track b.texto) {
        <li class="group relative grid grid-cols-[4.5rem_1fr] items-center gap-2 rounded-sm py-1 hover:bg-surface-3 focus:bg-surface-3" tabindex="0">
          <span class="truncate text-sm text-ink-700" [title]="b.texto">{{ b.texto }}</span>
          <span class="flex items-center gap-2">
            <i class="h-4 min-w-0.5 rounded-r-[4px] bg-primary-600" [style.width]="'calc((100% - 4rem) * ' + b.valor / tope() + ')'"></i>
            <span class="mono text-xs font-semibold">{{ b.valor | number: '1.1-1' }}{{ unidad() }}</span>
          </span>
          <span class="pointer-events-none absolute right-0 bottom-full z-10 hidden rounded-md bg-primary-950 px-3 py-2 text-xs text-white shadow-lg group-hover:block group-focus:block">{{ b.detalle }}</span>
        </li>
      }
    </ul>
  `,
})
export class Barras {
  readonly barras = input.required<Barra[]>();
  readonly unidad = input('');
  protected readonly tope = computed(() => Math.max(...this.barras().map((b) => b.valor), 0.001));
}
