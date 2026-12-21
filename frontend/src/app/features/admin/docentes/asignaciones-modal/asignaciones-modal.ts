import { Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Asignacion, Asignatura, Curso, Usuario } from '../../../../core/models';
import { AsignacionesService } from '../../../../core/services/asignaciones.service';
import { AsistenciaService } from '../../../../core/services/asistencia.service';
import { Buscador } from '../../../../shared/components/buscador/buscador';
import { Icono } from '../../../../shared/components/icono/icono';
import { Modal } from '../../../../shared/components/modal/modal';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';

/** Qué materias dicta un docente y en qué cursos. */
@Component({
  selector: 'app-asignaciones-modal',
  imports: [Modal, Icono, Buscador],
  template: `
    <app-modal titulo="Cursos y materias" [subtitulo]="docente().apellidos + ' ' + docente().nombres" (cerrar)="cerrar.emit()">
      @if (cursos(); as lista) {
        <div class="grid gap-5">
          @for (g of grupos(); track g.asignatura) {
            <div>
              <p class="mb-1.5 text-sm font-semibold">{{ g.asignatura }}</p>
              <div class="flex flex-wrap gap-1.5">
                @for (a of g.asignaciones; track a.id) {
                  <span class="chip chip-primary pr-1!">
                    {{ nombre().get(a.curso_id) }}
                    <button class="grid size-5 cursor-pointer place-items-center rounded-full hover:bg-primary-200" type="button"
                      [attr.aria-label]="'Quitar ' + g.asignatura + ' de ' + nombre().get(a.curso_id)" (click)="quitar(a.id)">
                      <app-icono nombre="cerrar" [tamano]="12" />
                    </button>
                  </span>
                }
              </div>
            </div>
          } @empty {
            <p class="muted text-sm">Aún no tiene cursos. Elige la materia y marca dónde la dicta.</p>
          }

          <div class="grid gap-3 border-t border-line pt-4">
            <div class="field">
              <label for="asignacion-materia">Materia</label>
              <app-buscador inputId="asignacion-materia" placeholder="Elige una materia" [opciones]="opcionesMateria()" [(valor)]="materia" />
            </div>
            <fieldset>
              <legend class="mb-2 text-sm font-semibold text-ink-700">Cursos</legend>
              <div class="grid grid-cols-3 gap-2 sm:grid-cols-4">
                @for (c of lista; track c.id) {
                  <label class="cursor-pointer rounded-md border-[1.5px] border-line px-2 py-2 text-center text-sm font-semibold hover:border-primary-300 has-checked:border-primary-600 has-checked:bg-primary-50 has-focus-visible:ring-3 has-focus-visible:ring-primary-200">
                    <input class="sr-only" type="checkbox" [checked]="elegidos().has(c.id)" (change)="alternar(c.id)" />
                    {{ nombre().get(c.id) }}
                  </label>
                } @empty { <p class="muted col-span-full text-sm">Primero crea los cursos del periodo.</p> }
              </div>
            </fieldset>
          </div>

          @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }
          <div class="flex justify-end gap-2">
            <button class="btn btn-ghost" type="button" (click)="cerrar.emit()">Cerrar</button>
            <button class="btn btn-primary" type="button" [disabled]="enviando() || !materia() || !elegidos().size" (click)="asignar()">Asignar</button>
          </div>
        </div>
      } @else {
        <p [class]="error() ? 'aviso-error' : 'muted'">{{ error() || 'Cargando…' }}</p>
      }
    </app-modal>
  `,
})
export class AsignacionesModal implements OnInit {
  readonly docente = input.required<Usuario>();
  readonly cerrar = output<void>();

  private readonly api = inject(AsignacionesService);
  private readonly asistenciaApi = inject(AsistenciaService);

  protected readonly cursos = signal<Curso[] | null>(null);
  protected readonly asignaturas = signal<Asignatura[]>([]);
  protected readonly opcionesMateria = computed(() => this.asignaturas().map((a) => ({ id: a.id, texto: a.nombre })));
  private readonly asignaciones = signal<Asignacion[]>([]);
  protected readonly materia = signal(0);
  protected readonly elegidos = signal<ReadonlySet<number>>(new Set());
  protected readonly error = signal('');
  protected readonly enviando = signal(false);

  protected readonly nombre = computed(
    () => new Map((this.cursos() ?? []).map((c) => [c.id, [c.grado, c.paralelo, c.figura_profesional].filter(Boolean).join(' ')])));
  protected readonly grupos = computed(() =>
    [...new Set(this.asignaciones().map((a) => a.asignatura))].map((asignatura) => ({
      asignatura,
      asignaciones: this.asignaciones().filter((a) => a.asignatura === asignatura),
    })));

  ngOnInit() {
    forkJoin([this.asistenciaApi.cursos(), this.api.asignaturas(), this.api.listar(this.docente().id)]).subscribe({
      next: ([cursos, asignaturas, asignaciones]) => {
        this.cursos.set(cursos);
        this.asignaturas.set(asignaturas);
        this.asignaciones.set(asignaciones);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected alternar(id: number) {
    const s = new Set(this.elegidos());
    if (!s.delete(id)) s.add(id);
    this.elegidos.set(s);
  }

  protected asignar() {
    this.error.set('');
    this.enviando.set(true);
    this.api.crear(this.docente().id, this.materia(), [...this.elegidos()]).subscribe({
      next: (asignaciones) => {
        this.asignaciones.set(asignaciones);
        this.elegidos.set(new Set());
        this.enviando.set(false);
      },
      error: (e) => {
        this.error.set(mensajeError(e));
        this.enviando.set(false);
      },
    });
  }

  protected quitar(id: number) {
    if (!confirm('¿Quitar esta materia del curso? También se quitará de su horario.')) return;
    this.error.set('');
    this.api.quitar(id).subscribe({
      next: () => this.asignaciones.update((l) => l.filter((a) => a.id !== id)),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
