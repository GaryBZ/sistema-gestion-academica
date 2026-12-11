import { Component, computed, inject, input, output, signal } from '@angular/core';
import { Asignatura, Curso, HoraClase, Usuario } from '../../../core/models';
import { HorariosService } from '../../../core/services/horarios.service';
import { Modal } from '../../../shared/components/modal/modal';
import { HorarioLeido, buscarDocente, leerHorario } from '../../../shared/utils/excel-horario.util';
import { nombreMateria } from '../../../shared/utils/materia.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

/** Carga el horario de todos los cursos desde el Excel de control docente. */
@Component({
  selector: 'app-subir-horario-modal',
  imports: [Modal],
  template: `
    <app-modal titulo="Subir horario" subtitulo="Desde Excel" (cerrar)="cerrar.emit()">
      <div class="grid gap-4">
        <label class="grid cursor-pointer gap-1 rounded-md border-2 border-dashed border-line-strong p-5 text-center hover:border-primary-400 hover:bg-primary-50 has-focus-visible:border-primary-600">
          <input #archivo class="sr-only" type="file" accept=".xlsx,.xls" (change)="elegir(archivo)" />
          <strong class="text-primary-700">{{ leido() ? 'Elegir otro archivo' : 'Elegir archivo' }}</strong>
          <span class="muted text-sm">Control docente, con una pestaña por curso</span>
        </label>

        @if (leido(); as l) {
          @if (docentesLeidos().length) {
            <div>
              <p class="text-sm font-semibold">Docentes</p>
              <p class="muted mb-2 text-xs">Revisa a quién corresponde cada nombre del Excel.</p>
              <div class="max-h-72 divide-y divide-line overflow-y-auto rounded-md border border-line">
                @for (d of docentesLeidos(); track d.texto) {
                  <label class="grid items-center gap-1 p-2.5 sm:grid-cols-2 sm:gap-3">
                    <span class="text-sm font-semibold">{{ d.texto }} <span class="muted font-normal">· {{ d.horas }} horas</span></span>
                    <select #s class="input" [class.border-st-atraso!]="!d.id" (change)="asignar(d.texto, +s.value)">
                      <option value="0" [selected]="!d.id">No registrado: omitir</option>
                      @for (x of docentes(); track x.id) {
                        <option [value]="x.id" [selected]="x.id === d.id">{{ x.apellidos }} {{ x.nombres }}</option>
                      }
                    </select>
                  </label>
                }
              </div>
            </div>
            @if (omitidas(); as n) {
              <p class="text-sm text-st-atraso" role="status">
                {{ n }} horas no se cargarán por falta de docente. Regístralo en Personal y vuelve a subir el archivo: no se duplica nada.
              </p>
            }
            @if (materiasNuevas().length) {
              <p class="muted text-sm">Materias que se crearán: {{ materiasNuevas().join(', ') }}.</p>
            }
          }
          @if (avisos().length) {
            <details class="rounded-md bg-st-atraso-soft px-4 py-3 text-sm text-st-atraso">
              <summary class="cursor-pointer font-semibold">Detalles para revisar ({{ avisos().length }})</summary>
              <ul class="mt-2 grid max-h-40 list-disc gap-1 overflow-y-auto pl-5">
                @for (a of avisos(); track $index) { <li>{{ a }}</li> }
              </ul>
            </details>
          }
          @if (!l.clases.length) { <p class="aviso-error" role="alert">No se encontraron clases en este archivo.</p> }
        }

        @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }
        <div class="flex justify-end gap-2">
          <button class="btn btn-ghost" type="button" (click)="cerrar.emit()">Cancelar</button>
          <button class="btn btn-primary" type="button" [disabled]="ocupado() || !listas().length" (click)="guardar()">
            {{ ocupado() ? 'Espera…' : 'Cargar ' + (listas().length || '') + ' horas' }}
          </button>
        </div>
      </div>
    </app-modal>
  `,
})
export class SubirHorarioModal {
  readonly cursos = input.required<Curso[]>();
  readonly docentes = input.required<Usuario[]>();
  readonly asignaturas = input.required<Asignatura[]>();
  readonly horas = input.required<HoraClase[]>();
  readonly guardado = output<string>();
  readonly cerrar = output<void>();

  private readonly api = inject(HorariosService);

  protected readonly leido = signal<HorarioLeido | null>(null);
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  /** Nombre en el Excel → id del docente (0 = omitir). */
  private readonly elegidos = signal<ReadonlyMap<string, number>>(new Map());

  protected readonly docentesLeidos = computed(() => {
    const clases = this.leido()?.clases ?? [];
    return [...new Set(clases.map((c) => c.docente))].sort((a, b) => a.localeCompare(b)).map((texto) => ({
      texto,
      id: this.elegidos().get(texto) ?? 0,
      horas: clases.filter((c) => c.docente === texto).length,
    }));
  });

  private readonly validas = computed(() =>
    (this.leido()?.clases ?? []).filter((c) => this.horas().some((h) => h.nivel === c.curso.nivel && h.numero === c.hora)));

  protected readonly listas = computed(() => {
    const registradas = this.asignaturas().map((a) => a.nombre);
    return this.validas().flatMap((c) => {
      const docente_id = this.elegidos().get(c.docente);
      return docente_id
        ? [{ curso_id: c.curso.id, dia_semana: c.dia, hora: c.hora, asignatura: nombreMateria(c.materia, registradas), docente_id }]
        : [];
    });
  });
  protected readonly omitidas = computed(() => this.validas().length - this.listas().length);

  protected readonly materiasNuevas = computed(() => {
    const existentes = new Set(this.asignaturas().map((a) => a.nombre));
    return [...new Set(this.listas().map((c) => c.asignatura))].filter((n) => !existentes.has(n)).sort();
  });

  protected readonly avisos = computed(() => {
    const { clases = [], avisos = [] } = this.leido() ?? {};
    const sobran = clases.length - this.validas().length;
    const docentes = new Map<string, Set<string>>();
    for (const c of clases) {
      const k = `${c.curso.grado} ${c.curso.paralelo}: ${c.materia}`;
      docentes.set(k, (docentes.get(k) ?? new Set()).add(c.docente));
    }
    return [
      ...avisos,
      ...(sobran ? [`${sobran} clases están en una hora que no existe en "Horas de clase"`] : []),
      ...[...docentes].filter(([, d]) => d.size > 1).map(([k, d]) => `${k} tiene más de un docente (${[...d].join(', ')}): quedará solo uno`),
    ];
  });

  protected async elegir(entrada: HTMLInputElement) {
    const archivo = entrada.files?.[0];
    entrada.value = ''; // permite volver a elegir el mismo archivo ya corregido
    if (!archivo) return;
    this.error.set('');
    this.leido.set(null);
    this.ocupado.set(true);
    try {
      const leido = await leerHorario(archivo, this.cursos());
      this.elegidos.set(new Map(leido.clases.map((c) => [c.docente, buscarDocente(c.docente, this.docentes())?.id ?? 0])));
      this.leido.set(leido);
    } catch {
      this.error.set('No se pudo leer el archivo. Verifica que sea un Excel (.xlsx)');
    } finally {
      this.ocupado.set(false);
    }
  }

  protected asignar(texto: string, id: number) {
    this.elegidos.update((m) => new Map(m).set(texto, id));
  }

  protected guardar() {
    this.error.set('');
    this.ocupado.set(true);
    const total = this.listas().length;
    this.api.importar(this.listas()).subscribe({
      next: () => this.guardado.emit(`Horario cargado: ${total} horas`),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.ocupado.set(false);
      },
    });
  }
}
