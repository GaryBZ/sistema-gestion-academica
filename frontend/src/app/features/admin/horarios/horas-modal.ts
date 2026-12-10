import { Component, OnInit, inject, input, output, signal } from '@angular/core';
import { HoraClase, Nivel } from '../../../core/models';
import { HorariosService } from '../../../core/services/horarios.service';
import { Icono } from '../../../shared/components/icono/icono';
import { Modal } from '../../../shared/components/modal/modal';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

/** A qué hora empieza y termina cada hora de clase, por nivel. */
@Component({
  selector: 'app-horas-modal',
  imports: [Modal, Icono],
  template: `
    <app-modal titulo="Horas de clase" subtitulo="Horarios" (cerrar)="cerrar.emit()">
      <div class="mb-4 flex gap-1" role="group" aria-label="Nivel">
        @for (n of niveles; track n.id) {
          <button class="btn btn-sm" type="button" [class]="nivel() === n.id ? 'btn-primary' : 'btn-secondary'"
            [attr.aria-pressed]="nivel() === n.id" (click)="elegir(n.id)">{{ n.texto }}</button>
        }
      </div>
      <div class="grid gap-2">
        @for (f of filas(); track $index) {
          <div class="flex items-center gap-2">
            <span class="w-8 text-sm font-semibold">{{ $index + 1 }}.ª</span>
            <input #i class="input" type="time" [value]="f.hora_inicio" [attr.aria-label]="'Inicio de la hora ' + ($index + 1)" (change)="cambiar($index, 'hora_inicio', i.value)" />
            <span class="muted text-sm">a</span>
            <input #t class="input" type="time" [value]="f.hora_fin" [attr.aria-label]="'Fin de la hora ' + ($index + 1)" (change)="cambiar($index, 'hora_fin', t.value)" />
            @if ($last && $count > 1) {
              <button class="btn btn-ghost btn-sm w-11 shrink-0 px-0!" type="button" aria-label="Quitar la última hora" (click)="quitar()"><app-icono nombre="cerrar" /></button>
            } @else { <span class="w-11 shrink-0"></span> }
          </div>
        }
        @if (filas().length < 8) {
          <button class="btn btn-ghost btn-sm justify-self-start" type="button" (click)="agregar()">+ Agregar hora</button>
        }
      </div>
      <p class="muted mt-3 text-xs">El espacio entre dos horas se muestra como receso.</p>
      @if (error()) { <p class="aviso-error mt-3" role="alert">{{ error() }}</p> }
      <div class="mt-4 flex justify-end gap-2">
        <button class="btn btn-ghost" type="button" (click)="cerrar.emit()">Cancelar</button>
        <button class="btn btn-primary" type="button" [disabled]="enviando()" (click)="guardar()">Guardar</button>
      </div>
    </app-modal>
  `,
})
export class HorasModal implements OnInit {
  readonly horas = input.required<HoraClase[]>();
  readonly guardado = output<void>();
  readonly cerrar = output<void>();

  private readonly api = inject(HorariosService);
  protected readonly niveles: { id: Nivel; texto: string }[] = [
    { id: 'EGB', texto: 'EGB (8vo a 10mo)' },
    { id: 'BGU', texto: 'Bachillerato' },
  ];
  protected readonly nivel = signal<Nivel>('EGB');
  protected readonly filas = signal<{ hora_inicio: string; hora_fin: string }[]>([]);
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  ngOnInit() {
    this.elegir('EGB');
  }

  protected elegir(nivel: Nivel) {
    this.nivel.set(nivel);
    this.error.set('');
    this.filas.set(this.horas().filter((h) => h.nivel === nivel).map(({ hora_inicio, hora_fin }) => ({ hora_inicio, hora_fin })));
  }

  protected cambiar(i: number, campo: 'hora_inicio' | 'hora_fin', valor: string) {
    this.filas.update((l) => l.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)));
  }

  protected agregar() {
    this.filas.update((l) => [...l, { hora_inicio: l.at(-1)?.hora_fin ?? '', hora_fin: '' }]);
  }

  protected quitar() {
    this.filas.update((l) => l.slice(0, -1));
  }

  protected guardar() {
    this.error.set('');
    this.enviando.set(true);
    this.api.guardarHoras(this.nivel(), this.filas()).subscribe({
      next: () => this.guardado.emit(),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
