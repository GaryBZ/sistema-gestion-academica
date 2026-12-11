import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Asignatura, Clase, Curso, HoraClase, Usuario } from '../../../core/models';
import { AsignacionesService } from '../../../core/services/asignaciones.service';
import { AsistenciaService } from '../../../core/services/asistencia.service';
import { HorariosService } from '../../../core/services/horarios.service';
import { ToastService } from '../../../core/services/toast.service';
import { UsuariosService } from '../../../core/services/usuarios.service';
import { Icono } from '../../../shared/components/icono/icono';
import { horasDeDocente } from '../../../shared/utils/horario.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';
import { Casilla, Semana } from '../../horario/semana';
import { ClaseModal } from './clase-modal';
import { ControlModal } from './control-modal';
import { SubirHorarioModal } from './subir-horario-modal';
import { HorasModal } from './horas-modal';

/** Horario semanal de cada curso; vale para todo el año lectivo. */
@Component({
  selector: 'app-horarios',
  imports: [Icono, Semana, ClaseModal, HorasModal, ControlModal, SubirHorarioModal],
  templateUrl: './horarios.html',
})
export class Horarios {
  private readonly api = inject(HorariosService);
  private readonly asignacionesApi = inject(AsignacionesService);
  private readonly toast = inject(ToastService);

  protected readonly cursos = signal<Curso[] | null>(null);
  protected readonly docentes = signal<Usuario[]>([]);
  protected readonly asignaturas = signal<Asignatura[]>([]);
  protected readonly horas = signal<HoraClase[]>([]);
  protected readonly clases = signal<Clase[]>([]);
  protected readonly error = signal('');

  protected readonly porCurso = signal(true);
  protected readonly cursoId = signal(0);
  protected readonly docenteId = signal(0);
  protected readonly casilla = signal<Casilla | null>(null);
  protected readonly editandoHoras = signal(false);
  protected readonly imprimiendo = signal(false);
  protected readonly subiendo = signal(false);

  protected readonly curso = computed(() => this.cursos()?.find((c) => c.id === this.cursoId()));
  protected readonly horasCurso = computed(() => this.horas().filter((h) => h.nivel === this.curso()?.nivel));
  protected readonly clasesCurso = computed(() => this.clases().filter((c) => c.curso_id === this.cursoId()));
  protected readonly clasesDocente = computed(() => this.clases().filter((c) => c.docente_id === this.docenteId()));
  protected readonly horasDocente = computed(() => horasDeDocente(this.horas(), this.clasesDocente()));

  constructor() {
    forkJoin([
      inject(AsistenciaService).cursos(),
      inject(UsuariosService).listar('DOCENTE'),
      this.asignacionesApi.asignaturas(),
      this.api.horas(),
      this.api.listar(),
    ]).subscribe({
      next: ([cursos, docentes, asignaturas, horas, clases]) => {
        const activos = docentes.filter((d) => d.activo);
        this.docentes.set(activos);
        this.asignaturas.set(asignaturas);
        this.horas.set(horas);
        this.clases.set(clases);
        this.cursoId.set(cursos[0]?.id ?? 0);
        this.docenteId.set(activos[0]?.id ?? 0);
        this.cursos.set(cursos);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected nombre(c: Curso) {
    return [c.grado, c.paralelo, c.figura_profesional].filter(Boolean).join(' ');
  }

  protected recargar(mensaje: string) {
    this.casilla.set(null);
    this.editandoHoras.set(false);
    this.subiendo.set(false);
    this.toast.mostrar(mensaje);
    forkJoin([this.api.horas(), this.api.listar(), this.asignacionesApi.asignaturas()]).subscribe({
      next: ([horas, clases, asignaturas]) => {
        this.asignaturas.set(asignaturas);
        this.horas.set(horas);
        this.clases.set(clases);
      },
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }
}
