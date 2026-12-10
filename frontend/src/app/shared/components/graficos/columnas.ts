import { DecimalPipe } from '@angular/common';
import { Component, computed, input } from '@angular/core';

export interface Serie {
  nombre: string;
  color: string;
}

export interface Columna {
  etiqueta: string;
  /** Texto completo para el detalle, p. ej. "Semana del 16 de noviembre". */
  detalle: string;
  /** Un valor por serie. */
  valores: number[];
}

/** Columnas apiladas, con detalle al pasar el cursor o tocar y tabla de valores. */
@Component({
  selector: 'app-columnas',
  imports: [DecimalPipe],
  template: `
    @if (series().length > 1) {
      <ul class="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-700">
        @for (s of series(); track s.nombre) {
          <li class="flex items-center gap-1.5"><i class="size-2.5 rounded-[3px]" [style.background]="s.color"></i>{{ s.nombre }}</li>
        }
      </ul>
    }
    <div class="flex gap-2 pt-2" aria-hidden="true">
      <div class="mono relative h-44 w-7 shrink-0 text-right text-xs text-ink-500">
        @for (m of marcas(); track m) {
          <span class="absolute right-0 translate-y-1/2 leading-none" [style.bottom.%]="(m / tope()) * 100">{{ m | number }}</span>
        }
      </div>
      <div class="min-w-0 flex-1">
        <div class="relative h-44">
          @for (m of marcas(); track m) {
            <i class="absolute inset-x-0 h-px" [class]="m ? 'bg-line' : 'bg-line-strong'" [style.bottom.%]="(m / tope()) * 100"></i>
          }
          <div class="absolute inset-0 flex">
            @for (c of columnas(); track $index) {
              <div class="group relative flex min-w-0 flex-1 items-end justify-center hover:bg-ink-900/4 focus:bg-ink-900/4" tabindex="0">
                <div class="flex h-full w-3/5 max-w-6 flex-col-reverse gap-0.5">
                  @for (v of c.valores; track $index) {
                    @if (v) {
                      <i class="block shrink-0" [class.rounded-t-[4px]]="$index === c.ultimo" [style.height.%]="(v / tope()) * 100"
                        [style.background]="series()[$index].color"></i>
                    }
                  }
                </div>
                <div class="pointer-events-none absolute bottom-full z-10 hidden w-max max-w-52 rounded-md bg-primary-950 px-3 py-2 text-xs text-white shadow-lg group-hover:block group-focus:block"
                  [class]="$index < $count / 2 ? 'left-0' : 'right-0'">
                  <p class="mb-1 font-semibold">{{ c.detalle }}</p>
                  @for (s of series(); track s.nombre) {
                    <p class="flex items-center gap-1.5">
                      <i class="size-2 rounded-[2px] ring-1 ring-white/40" [style.background]="s.color"></i>
                      <span class="mono font-semibold">{{ c.valores[$index] | number: formato() }}</span> {{ s.nombre.toLowerCase() }}
                    </p>
                  }
                </div>
              </div>
            }
          </div>
        </div>
        <div class="mt-1.5 flex text-xs text-ink-500">
          @for (c of columnas(); track $index) {
            <span class="min-w-0 flex-1 text-center whitespace-nowrap">{{ $index % salto() ? '' : c.etiqueta }}</span>
          }
        </div>
      </div>
    </div>
    <details class="mt-3 text-sm">
      <summary class="cursor-pointer text-xs font-semibold text-ink-500 hover:text-ink-900">Ver tabla</summary>
      <div class="mt-2 max-h-60 overflow-auto">
        <table class="w-full text-left text-xs">
          <thead><tr class="border-b border-line text-ink-500">
            <th class="py-1.5 pr-3 font-semibold" scope="col">{{ eje() }}</th>
            @for (s of series(); track s.nombre) { <th class="py-1.5 pl-3 text-right font-semibold" scope="col">{{ s.nombre }}</th> }
          </tr></thead>
          <tbody>
            @for (c of columnas(); track $index) {
              <tr class="border-b border-line last:border-0">
                <th class="py-1.5 pr-3 font-normal" scope="row">{{ c.detalle }}</th>
                @for (v of c.valores; track $index) { <td class="mono py-1.5 pl-3 text-right">{{ v | number: formato() }}</td> }
              </tr>
            }
          </tbody>
        </table>
      </div>
    </details>
  `,
})
export class Columnas {
  readonly series = input.required<Serie[]>();
  readonly puntos = input.required<Columna[]>();
  /** Título de la primera columna de la tabla. */
  readonly eje = input.required<string>();
  readonly decimales = input(0);

  protected readonly formato = computed(() => `1.0-${this.decimales()}`);
  protected readonly columnas = computed(() =>
    this.puntos().map((p) => ({ ...p, ultimo: p.valores.map((v) => v > 0).lastIndexOf(true) })));
  /** Se rotula una de cada tantas columnas para que los textos no se pisen. */
  protected readonly salto = computed(() => Math.ceil(this.puntos().length / 8));

  private readonly paso = computed(() => {
    const maximo = Math.max(1, ...this.puntos().map((p) => p.valores.reduce((a, b) => a + b, 0)));
    const ideal = maximo / 4;
    const base = 10 ** Math.floor(Math.log10(ideal));
    return { maximo, valor: Math.max(1, [1, 2, 5, 10].map((n) => n * base).find((n) => n >= ideal)!) };
  });
  protected readonly tope = computed(() => Math.ceil(this.paso().maximo / this.paso().valor) * this.paso().valor);
  protected readonly marcas = computed(() =>
    Array.from({ length: Math.round(this.tope() / this.paso().valor) + 1 }, (_, i) => i * this.paso().valor));
}
