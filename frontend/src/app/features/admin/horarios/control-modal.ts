import { formatDate } from '@angular/common';
import { Component, OnInit, computed, inject, input, linkedSignal, output, signal } from '@angular/core';
import { Clase, Curso, HoraClase } from '../../../core/models';
import { firstValueFrom } from 'rxjs';
import { AsistenciaService } from '../../../core/services/asistencia.service';
import { ToastService } from '../../../core/services/toast.service';
import { VistaPeriodoService } from '../../../core/services/vista-periodo.service';
import { Icono } from '../../../shared/components/icono/icono';
import { Modal } from '../../../shared/components/modal/modal';
import { VistaCalendario } from '../../../shared/utils/calendario.util';
import { DIAS } from '../../../shared/utils/horario.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';
import { armarHojas, diasDeSemana, rotuloFechas, semanaPorPreparar, sumarDias } from '../../../shared/utils/reportes/control-docente.util';

/** Genera las hojas de control docente de una semana, según el horario y el calendario. */
@Component({
  selector: 'app-control-modal',
  imports: [Modal, Icono],
  template: `
    <app-modal titulo="Control docente" subtitulo="Imprimir la semana" (cerrar)="cerrar.emit()">
      @if (vista()) {
        <div class="grid gap-5">
          <div>
            <div class="flex items-center gap-2" role="group" aria-label="Semana">
              <button class="btn btn-secondary w-11 shrink-0 px-0!" type="button" aria-label="Semana anterior" (click)="mover(-7)"><app-icono nombre="anterior" /></button>
              <p class="flex-1 text-center font-semibold" aria-live="polite">{{ rotulo() }}</p>
              <button class="btn btn-secondary w-11 shrink-0 px-0!" type="button" aria-label="Semana siguiente" (click)="mover(7)"><app-icono nombre="siguiente" /></button>
            </div>
            <div class="mt-3 grid grid-cols-5 gap-1.5">
              @for (d of dias(); track d.fecha) {
                <label class="rounded-md border-[1.5px] border-line px-1 py-2 text-center text-sm font-semibold has-checked:border-primary-600 has-checked:bg-primary-50 has-focus-visible:ring-3 has-focus-visible:ring-primary-200"
                  [class]="d.lectivo ? 'cursor-pointer hover:border-primary-300' : 'bg-surface-2 text-ink-400'">
                  <input class="sr-only" type="checkbox" [disabled]="!d.lectivo" [checked]="elegidos().has(d.fecha)" (change)="alternar(d.fecha)" />
                  <span class="block text-xs font-normal">{{ nombreDia($index) }}</span>
                  {{ +d.fecha.slice(8) }}
                </label>
              }
            </div>
            @for (d of dias(); track d.fecha) {
              @if (d.motivo) {
                <p class="muted mt-1.5 text-xs">
                  <b>{{ dia($index) }} {{ +d.fecha.slice(8) }}:</b> {{ d.motivo }}{{ d.lectivo ? '' : ', sin clases' }}
                </p>
              }
            }
          </div>

          <label class="field">
            <span>Curso</span>
            <select #c class="input" (change)="cursoId.set(+c.value)">
              <option value="0" [selected]="!cursoId()">Todos los cursos</option>
              @for (x of cursos(); track x.id) {
                <option [value]="x.id" [selected]="x.id === cursoId()">{{ nombre(x) }}</option>
              }
            </select>
          </label>

          <fieldset class="grid gap-2">
            <legend class="mb-1 text-sm font-semibold text-ink-700">Qué descargar</legend>
            <label class="flex items-start gap-2 text-sm">
              <input type="checkbox" class="mt-0.5" [checked]="conControl()" (change)="conControl.set(!conControl())" />
              <span><b>Control docente</b> <span class="muted">· materias y firmas de cada hora</span></span>
            </label>
            <label class="flex items-start gap-2 text-sm">
              <input type="checkbox" class="mt-0.5" [checked]="conFicha()" (change)="conFicha.set(!conFicha())" />
              <span><b>Ficha de asistencia</b> <span class="muted">· lista de estudiantes con cuadros para marcar, solo PDF</span></span>
            </label>
            @if (conFicha()) {
              <label class="ml-6 flex items-start gap-2 text-sm">
                <input type="checkbox" class="mt-0.5" [checked]="inverso()" (change)="inverso.set(!inverso())" />
                <span>En orden inverso, para imprimirla al reverso del control</span>
              </label>
            }
          </fieldset>

          @if (aviso(); as a) { <p class="text-sm text-st-atraso" role="status">{{ a }}</p> }

          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="muted text-sm">{{ total() === 1 ? '1 hoja' : total() + ' hojas' }}, una por curso y día{{ conControl() && conFicha() ? ', de cada documento' : '' }}</p>
            <div class="flex gap-2 max-sm:w-full">
              <button class="btn btn-secondary max-sm:flex-1" type="button" [disabled]="!total() || !!generando() || !conControl()" (click)="generar('Excel')">
                <app-icono nombre="bajar" /> {{ generando() === 'Excel' ? 'Generando…' : 'Excel' }}
              </button>
              <button class="btn btn-primary max-sm:flex-1" type="button" [disabled]="!total() || !!generando() || (!conControl() && !conFicha())" (click)="generar('PDF')">
                <app-icono nombre="bajar" /> {{ generando() === 'PDF' ? 'Generando…' : 'PDF para imprimir' }}
              </button>
            </div>
          </div>
        </div>
      } @else {
        <p [class]="error() ? 'aviso-error' : 'muted'">{{ error() || 'Cargando…' }}</p>
      }
    </app-modal>
  `,
})
export class ControlModal implements OnInit {
  readonly cursos = input.required<Curso[]>();
  /** Curso que se estaba viendo; 0 = todos. */
  readonly cursoInicial = input(0);
  readonly horas = input.required<HoraClase[]>();
  readonly clases = input.required<Clase[]>();
  readonly cerrar = output<void>();

  private readonly periodo = inject(VistaPeriodoService);
  private readonly asistencia = inject(AsistenciaService);
  private readonly toast = inject(ToastService);

  protected readonly vista = signal<VistaCalendario | null>(null);
  protected readonly error = signal('');
  protected readonly generando = signal('');
  protected readonly cursoId = signal(0);
  protected readonly conControl = signal(true);
  protected readonly conFicha = signal(true);
  protected readonly inverso = signal(true);
  private readonly lunes = signal('');

  protected readonly dias = computed(() => diasDeSemana(this.lunes(), this.vista()!));
  /** Al cambiar de semana se marcan todos los días con clases. */
  protected readonly elegidos = linkedSignal<ReadonlySet<string>>(() =>
    new Set(this.dias().filter((d) => d.lectivo).map((d) => d.fecha)));

  private readonly pedidos = computed(() => this.cursos().filter((c) => !this.cursoId() || c.id === this.cursoId()));
  private readonly conHorario = computed(() => {
    const ids = new Set(this.clases().map((c) => c.curso_id));
    return this.pedidos().filter((c) => ids.has(c.id));
  });
  private readonly fechas = computed(() => this.dias().map((d) => d.fecha).filter((f) => this.elegidos().has(f)));
  protected readonly total = computed(() => this.conHorario().length * this.fechas().length);

  protected readonly rotulo = computed(() => {
    const [a, b] = [this.lunes(), sumarDias(this.lunes(), 4)];
    const inicio = formatDate(a, a.slice(0, 7) === b.slice(0, 7) ? 'd' : "d 'de' MMMM", 'es-EC');
    return `${inicio} al ${formatDate(b, "d 'de' MMMM 'de' y", 'es-EC')}`;
  });

  protected readonly aviso = computed(() => {
    if (!this.dias().some((d) => d.lectivo)) return 'Esta semana no hay clases.';
    const sin = this.pedidos().filter((c) => !this.conHorario().includes(c));
    if (sin.length) {
      return sin.length === this.pedidos().length
        ? 'Primero arma el horario: aún no hay clases asignadas.'
        : `No se incluyen por no tener horario: ${sin.map((c) => this.nombre(c)).join(', ')}.`;
    }
    const faltan = this.conHorario().filter((c) =>
      this.clases().filter((x) => x.curso_id === c.id).length < this.horas().filter((h) => h.nivel === c.nivel).length * 5);
    return faltan.length ? `Tienen horas sin asignar, que saldrán en blanco: ${faltan.map((c) => this.nombre(c)).join(', ')}.` : '';
  });

  ngOnInit() {
    this.cursoId.set(this.cursoInicial());
    this.periodo.cargar().subscribe({
      next: ({ vista }) => {
        if (!vista) return this.error.set('No hay un periodo lectivo activo.');
        this.lunes.set(semanaPorPreparar(vista));
        this.vista.set(vista);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected nombre(c: Curso) {
    return [c.grado, c.paralelo, c.figura_profesional].filter(Boolean).join(' ');
  }
  protected dia(i: number) {
    return DIAS[i];
  }
  protected nombreDia(i: number) {
    return DIAS[i].slice(0, 3);
  }

  protected mover(dias: number) {
    this.lunes.update((l) => sumarDias(l, dias));
  }

  protected alternar(fecha: string) {
    const s = new Set(this.elegidos());
    if (!s.delete(fecha)) s.add(fecha);
    this.elegidos.set(s);
  }

  protected async generar(formato: 'PDF' | 'Excel') {
    this.generando.set(formato);
    try {
      const cursos = this.conHorario();
      const hojas = armarHojas(cursos, this.fechas(), this.horas(), this.clases());
      const de = cursos.length === 1 && this.cursoId() ? ` ${this.nombre(cursos[0])}` : '';
      const cuando = `${de} - ${rotuloFechas(this.fechas())}`;
      if (formato === 'Excel') {
        await (await import('../../../shared/utils/reportes/control-docente-excel.util')).controlAExcel(hojas, `Control docente${cuando}`);
      } else if (this.conControl()) {
        await (await import('../../../shared/utils/reportes/control-docente-pdf.util')).controlAPdf(hojas, `Control docente${cuando}`);
      }
      if (formato === 'PDF' && this.conFicha()) {
        const listas = await Promise.all(cursos.map((c) => firstValueFrom(this.asistencia.obtener(c.id))));
        const estudiantes = new Map(cursos.map((c, i) => [c.id, listas[i].estudiantes]));
        const orden = this.inverso() ? [...hojas].reverse() : hojas;
        await (await import('../../../shared/utils/reportes/ficha-asistencia.util')).fichasAPdf(orden, estudiantes, `Fichas de asistencia${cuando}`);
      }
      this.toast.mostrar('Descargado');
    } catch (e) {
      this.toast.mostrar(mensajeError(e));
    } finally {
      this.generando.set('');
    }
  }
}
