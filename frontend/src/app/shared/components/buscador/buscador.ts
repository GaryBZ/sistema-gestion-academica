import { Component, ElementRef, computed, input, model, signal, viewChild } from '@angular/core';
import { sinTildes } from '../../utils/texto.util';

export interface OpcionBuscador {
  id: number;
  texto: string;
  /** Se muestra al lado, más tenue. */
  detalle?: string;
  deshabilitada?: boolean;
}

let siguiente = 0;

/** Lista desplegable en la que se escribe para filtrar las opciones. */
@Component({
  selector: 'app-buscador',
  host: { class: 'block' },
  template: `
    <div class="relative">
      <input #campo class="input pr-9" type="text" role="combobox" autocomplete="off" [id]="inputId()"
        [attr.aria-expanded]="abierto()" [attr.aria-controls]="listaId" aria-autocomplete="list"
        [attr.aria-activedescendant]="abierto() && filtradas()[activa()] ? listaId + '-' + filtradas()[activa()].id : null"
        [placeholder]="abierto() ? 'Escribe para buscar…' : placeholder()" [value]="abierto() ? texto() : elegida()?.texto ?? ''"
        (focus)="abrir()" (click)="abrir()" (input)="filtrar(campo.value)" (blur)="cerrar()" (keydown)="tecla($event)" />
      <span class="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-ink-500" aria-hidden="true">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round">
          @if (abierto()) { <circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /> } @else { <path d="m6 9 6 6 6-6" /> }
        </svg>
      </span>
    </div>
    <ul #lista popover="manual" role="listbox" [id]="listaId"
      class="fixed right-auto m-0 h-fit max-h-64 overflow-auto rounded-md border border-line bg-surface p-1 text-sm text-ink-900 shadow-lg"
      [style.top]="pos().top" [style.bottom]="pos().bottom" [style.left.px]="pos().left" [style.width.px]="pos().ancho">
      @for (o of filtradas(); track o.id; let i = $index) {
        <li role="option" [id]="listaId + '-' + o.id" [attr.aria-selected]="o.id === valor()" [attr.aria-disabled]="o.deshabilitada || null"
          class="flex cursor-pointer items-baseline gap-2 rounded px-3 py-2"
          [class]="o.deshabilitada ? 'cursor-not-allowed! text-ink-400' : i === activa() ? 'bg-primary-50 text-primary-900' : ''"
          [class.font-semibold]="o.id === valor()"
          (mousedown)="$event.preventDefault()" (mouseenter)="activa.set(i)" (click)="elegir(o)">
          <span class="flex-1">{{ o.texto }}</span>
          @if (o.detalle) { <span class="text-xs text-ink-500">{{ o.detalle }}</span> }
        </li>
      } @empty {
        <li class="px-3 py-2 text-ink-500">Nada coincide con «{{ texto() }}»</li>
      }
    </ul>
  `,
})
export class Buscador {
  readonly opciones = input.required<OpcionBuscador[]>();
  readonly valor = model(0);
  readonly placeholder = input('Elige una opción');
  readonly inputId = input<string>();

  protected readonly listaId = `buscador-${++siguiente}`;
  protected readonly abierto = signal(false);
  protected readonly texto = signal('');
  protected readonly activa = signal(0);
  protected readonly pos = signal({ top: 'auto', bottom: 'auto', left: 0, ancho: 0 });
  private readonly campo = viewChild.required<ElementRef<HTMLInputElement>>('campo');
  private readonly lista = viewChild.required<ElementRef<HTMLElement>>('lista');

  protected readonly elegida = computed(() => this.opciones().find((o) => o.id === this.valor()));
  protected readonly filtradas = computed(() => {
    const palabras = sinTildes(this.texto()).split(/\s+/).filter(Boolean);
    return this.opciones().filter((o) => palabras.every((p) => sinTildes(`${o.texto} ${o.detalle ?? ''}`).includes(p)));
  });

  protected abrir() {
    if (this.abierto()) return;
    // Se abre hacia abajo, o hacia arriba si no hay espacio
    const r = this.campo().nativeElement.getBoundingClientRect();
    const abajo = innerHeight - r.bottom > 270 || r.top < innerHeight - r.bottom;
    this.pos.set({ top: abajo ? `${r.bottom + 4}px` : 'auto', bottom: abajo ? 'auto' : `${innerHeight - r.top + 4}px`, left: r.left, ancho: r.width });
    this.texto.set('');
    this.activa.set(Math.max(0, this.opciones().findIndex((o) => o.id === this.valor())));
    this.abierto.set(true);
    this.lista().nativeElement.showPopover?.();
    setTimeout(() => this.lista().nativeElement.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }));
  }

  protected cerrar() {
    if (!this.abierto()) return;
    this.abierto.set(false);
    this.lista().nativeElement.hidePopover?.();
  }

  protected filtrar(t: string) {
    this.texto.set(t);
    this.activa.set(0);
  }

  protected elegir(o: OpcionBuscador) {
    if (o.deshabilitada) return;
    this.valor.set(o.id);
    this.cerrar();
  }

  protected tecla(e: KeyboardEvent) {
    const n = this.filtradas().length;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!this.abierto()) return this.abrir();
      this.activa.update((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + n) % Math.max(n, 1));
      setTimeout(() => this.lista().nativeElement.querySelector(`[id="${this.listaId}-${this.filtradas()[this.activa()]?.id}"]`)?.scrollIntoView({ block: 'nearest' }));
    } else if (e.key === 'Enter' && this.abierto()) {
      e.preventDefault();
      const o = this.filtradas()[this.activa()];
      if (o) this.elegir(o);
    } else if (e.key === 'Escape' && this.abierto()) {
      // Que no se cierre también la ventana
      e.preventDefault();
      e.stopPropagation();
      this.cerrar();
    } else if (e.key === 'Tab') this.cerrar();
  }
}
