import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';
import { Curso, Estudiante, Periodo } from '../../../core/models';
import { RouterLink } from '@angular/router';
import { AsistenciaService } from '../../../core/services/asistencia.service';
import { AuthService } from '../../../core/services/auth.service';
import { CursosService } from '../../../core/services/cursos.service';
import { EstudiantesService } from '../../../core/services/estudiantes.service';
import { PeriodosService } from '../../../core/services/periodos.service';
import { ToastService } from '../../../core/services/toast.service';
import { Icono } from '../../../shared/components/icono/icono';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';
import { sinTildes } from '../../../shared/utils/texto.util';
import { EstudianteForm } from '../estudiante-form/estudiante-form';
import { ImportarExcel } from '../importar-excel/importar-excel';

@Component({
  selector: 'app-estudiante-list',
  imports: [RouterLink, Icono, EstudianteForm, ImportarExcel],
  templateUrl: './estudiante-list.html',
})
export class EstudianteList {
  private readonly api = inject(EstudiantesService);
  private readonly cursosApi = inject(CursosService);
  private readonly asistenciaApi = inject(AsistenciaService);
  /** Los docentes solo consultan a los estudiantes de sus cursos. */
  protected readonly esAdmin = inject(AuthService).usuario()?.rol === 'ADMIN';
  private readonly toast = inject(ToastService);

  /** undefined = cargando; null = no hay periodo activo. */
  protected readonly periodo = signal<Periodo | null | undefined>(undefined);
  protected readonly estudiantes = signal<Estudiante[] | null>(null);
  protected readonly cursos = signal<Curso[]>([]);
  protected readonly error = signal('');
  protected readonly busqueda = signal('');
  protected readonly cursoId = signal(0);
  /** undefined = formulario cerrado; null = nuevo. */
  protected readonly editando = signal<Estudiante | null | undefined>(undefined);
  protected readonly importando = signal(false);

  protected readonly nombreCurso = computed(() => new Map(this.cursos().map((c) => [c.id, `${c.grado} ${c.paralelo}`])));
  protected readonly cursoElegido = computed(() => this.cursos().find((c) => c.id === this.cursoId()));

  protected readonly visibles = computed(() => {
    const texto = sinTildes(this.busqueda());
    return (this.estudiantes() ?? []).filter(
      (e) =>
        (!this.cursoId() || e.curso_id === this.cursoId()) &&
        sinTildes(`${e.apellidos} ${e.nombres} ${e.cedula ?? ''}`).includes(texto),
    );
  });

  constructor() {
    inject(PeriodosService).activo().subscribe({
      next: (p) => {
        this.periodo.set(p);
        if (p) this.cargar();
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected cargar() {
    const id = this.periodo()!.id;
    forkJoin([this.api.listar(id), this.esAdmin ? this.cursosApi.listar(id) : this.asistenciaApi.cursos()]).subscribe({
      next: ([estudiantes, cursos]) => {
        this.estudiantes.set(estudiantes);
        this.cursos.set(cursos);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardado() {
    this.editando.set(undefined);
    this.toast.mostrar('Estudiante guardado');
    this.cargar();
  }
}
