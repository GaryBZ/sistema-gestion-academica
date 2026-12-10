import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { Asignatura, Clase, Curso, HoraClase, Usuario } from '../../../core/models';
import { AsignacionesService } from '../../../core/services/asignaciones.service';
import { HorariosService } from '../../../core/services/horarios.service';
import { Modal } from '../../../shared/components/modal/modal';
import { DIAS, seCruzan } from '../../../shared/utils/horario.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';
import { Casilla } from '../../horario/semana';

/** Pone, cambia o quita la materia de una hora del curso. */
@Component({
  selector: 'app-clase-modal',
  imports: [Modal],
  template: `
    <app-modal [titulo]="dia()" [subtitulo]="curso().grado + ' ' + curso().paralelo" (cerrar)="cerrar.emit()">
      <div class="grid gap-4">
        <fieldset>
          <legend class="mb-2 text-sm font-semibold text-ink-700">Horas</legend>
          <div class="grid grid-cols-3 gap-2 sm:grid-cols-6">
            @for (h of horas(); track h.numero) {
              <label class="cursor-pointer rounded-md border-[1.5px] border-line px-1 py-2 text-center text-sm font-semibold hover:border-primary-300 has-checked:border-primary-600 has-checked:bg-primary-50 has-focus-visible:ring-3 has-focus-visible:ring-primary-200">
                <input class="sr-only" type="checkbox" [checked]="elegidas().has(h.numero)" (change)="alternar(h.numero)" />
                {{ h.numero }}.ª <span class="muted mono block text-xs font-normal">{{ h.hora_inicio }}</span>
              </label>
            }
          </div>
          @if (reemplaza(); as r) { <p class="mt-2 text-xs text-st-atraso">Reemplaza: {{ r }}</p> }
        </fieldset>

        @if (creando()) {
          <div class="field">
            <label for="nueva-materia">Nueva materia</label>
            <div class="flex gap-2">
              <input #n id="nueva-materia" class="input" maxlength="100" placeholder="Ej. Emprendimiento" (keydown.enter)="crear(n.value)" />
              <button class="btn btn-secondary" type="button" (click)="crear(n.value)">Crear</button>
              <button class="btn btn-ghost" type="button" (click)="creando.set(false)">Cancelar</button>
            </div>
          </div>
        } @else {
          <div>
            <label class="field">
              <span>Materia</span>
              <select #m class="input" (change)="elegirMateria(+m.value)">
                <option value="0" [selected]="!materia()">Elige una materia</option>
                @for (a of asignaturas(); track a.id) {
                  <option [value]="a.id" [selected]="a.id === materia()">{{ a.nombre }}</option>
                }
              </select>
            </label>
            <button class="btn btn-ghost btn-sm mt-1" type="button" (click)="creando.set(true)">+ Nueva materia</button>
          </div>
        }

        <label class="field">
          <span>Docente</span>
          <select #d class="input" (change)="docente.set(+d.value)">
            <option value="0" [selected]="!docente()">Elige un docente</option>
            @for (x of opciones(); track x.id) {
              <option [value]="x.id" [selected]="x.id === docente()" [disabled]="!!x.ocupado">
                {{ x.nombre }}{{ x.ocupado ? ' (ocupado en ' + x.ocupado + ')' : '' }}
              </option>
            }
          </select>
        </label>
        @if (cambiaDocente()) {
          <p class="text-xs text-st-atraso">Todas las horas de esta materia en el curso pasarán al nuevo docente.</p>
        }
        @if (ocupadoEn(); as o) {
          <p class="aviso-error" role="alert">El docente elegido ya tiene clase a esa hora en {{ o }}.</p>
        }
        @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }

        <div class="flex flex-wrap justify-end gap-2">
          @if (casilla().clase; as x) {
            <button class="btn btn-ghost mr-auto text-st-falta!" type="button" [disabled]="enviando()" (click)="quitar(x.id)">Quitar clase</button>
          }
          <button class="btn btn-ghost" type="button" (click)="cerrar.emit()">Cancelar</button>
          <button class="btn btn-primary" type="button" (click)="guardar()"
            [disabled]="enviando() || creando() || !materia() || !docente() || !elegidas().size || !!ocupadoEn()">Guardar</button>
        </div>
      </div>
    </app-modal>
  `,
})
export class ClaseModal implements OnInit {
  readonly curso = input.required<Curso>();
  readonly casilla = input.required<Casilla>();
  readonly horas = input.required<HoraClase[]>();
  /** El horario de todos los cursos, para avisar de cruces. */
  readonly clases = input.required<Clase[]>();
  readonly docentes = input.required<Usuario[]>();
  readonly asignaturas = input.required<Asignatura[]>();
  readonly nuevaMateria = output<Asignatura[]>();
  readonly guardado = output<string>();
  readonly cerrar = output<void>();

  private readonly api = inject(HorariosService);
  private readonly asignacionesApi = inject(AsignacionesService);

  /** Docente que ya dicta cada materia en este curso. */
  private readonly titulares = signal<ReadonlyMap<number, number>>(new Map());
  protected readonly elegidas = signal<ReadonlySet<number>>(new Set());
  protected readonly materia = signal(0);
  protected readonly docente = signal(0);
  protected readonly creando = signal(false);
  protected readonly enviando = signal(false);
  protected readonly error = signal('');

  protected readonly dia = computed(() => DIAS[this.casilla().dia - 1]);
  private readonly delDia = computed(() => this.clases().filter((c) => c.dia_semana === this.casilla().dia));

  /** Otras horas del curso que se perderían al guardar. */
  protected readonly reemplaza = computed(() =>
    this.delDia()
      .filter((c) => c.curso_id === this.curso().id && this.elegidas().has(c.hora)
        && c.asignatura_id !== this.materia() && c.id !== this.casilla().clase?.id)
      .map((c) => `${c.asignatura} (${c.hora}.ª)`)
      .join(', '));

  protected readonly opciones = computed(() => {
    const tramos = this.horas().filter((h) => this.elegidas().has(h.numero));
    return this.docentes().map((d) => ({
      id: d.id,
      nombre: `${d.apellidos} ${d.nombres}`,
      ocupado: this.delDia().find((c) =>
        c.docente_id === d.id && c.curso_id !== this.curso().id && tramos.some((t) => seCruzan(t, c)))?.curso,
    }));
  });

  protected readonly ocupadoEn = computed(() => this.opciones().find((o) => o.id === this.docente())?.ocupado);

  protected readonly cambiaDocente = computed(() => {
    const titular = this.titulares().get(this.materia());
    return !!titular && !!this.docente() && titular !== this.docente();
  });

  ngOnInit() {
    const { hora, clase } = this.casilla();
    this.elegidas.set(new Set([hora.numero]));
    this.materia.set(clase?.asignatura_id ?? 0);
    this.docente.set(clase?.docente_id ?? 0);
    this.asignacionesApi.porCurso(this.curso().id).subscribe({
      next: (l) => {
        this.titulares.set(new Map(l.map((a) => [a.asignatura_id, a.docente_id])));
        if (this.materia() && !this.docente()) this.elegirMateria(this.materia());
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected alternar(n: number) {
    const s = new Set(this.elegidas());
    if (!s.delete(n)) s.add(n);
    this.elegidas.set(s);
  }

  /** Propone al docente que ya dicta la materia en este curso. */
  protected elegirMateria(id: number) {
    this.materia.set(id);
    this.docente.set(this.titulares().get(id) ?? 0);
  }

  protected crear(nombre: string) {
    if (!nombre.trim()) return;
    this.error.set('');
    this.asignacionesApi.crearAsignatura(nombre.trim()).subscribe({
      next: (a) => {
        this.nuevaMateria.emit([...this.asignaturas(), a].sort((x, y) => x.nombre.localeCompare(y.nombre)));
        this.creando.set(false);
        this.elegirMateria(a.id);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardar() {
    this.enviar(
      this.api.asignar({
        curso_id: this.curso().id,
        dia_semana: this.casilla().dia,
        horas: [...this.elegidas()],
        asignatura_id: this.materia(),
        docente_id: this.docente(),
      }),
      'Horario guardado',
    );
  }

  protected quitar(id: number) {
    this.enviar(this.api.quitar(id), 'Clase quitada del horario');
  }

  private enviar(peticion: ReturnType<HorariosService['quitar']>, mensaje: string) {
    this.error.set('');
    this.enviando.set(true);
    peticion.subscribe({
      next: () => this.guardado.emit(mensaje),
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }
}
