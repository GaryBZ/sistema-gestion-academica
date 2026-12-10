import { Component, inject, signal } from '@angular/core';
import { Curso, Periodo } from '../../../../core/models';
import { CursosService } from '../../../../core/services/cursos.service';
import { PeriodosService } from '../../../../core/services/periodos.service';
import { ToastService } from '../../../../core/services/toast.service';
import { Icono } from '../../../../shared/components/icono/icono';
import { descripcionCurso } from '../../../../shared/utils/curso.util';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';
import { CursoForm } from '../curso-form/curso-form';

@Component({
  selector: 'app-curso-list',
  imports: [Icono, CursoForm],
  templateUrl: './curso-list.html',
})
export class CursoList {
  private readonly api = inject(CursosService);
  private readonly toast = inject(ToastService);

  protected readonly periodos = signal<Periodo[] | null>(null);
  protected readonly periodoId = signal<number | null>(null);
  protected readonly cursos = signal<Curso[] | null>(null);
  protected readonly error = signal('');
  /** undefined = formulario cerrado; null = nuevo. */
  protected readonly editando = signal<Curso | null | undefined>(undefined);
  protected readonly descripcion = descripcionCurso;

  constructor() {
    inject(PeriodosService).listar().subscribe({
      next: (periodos) => {
        this.periodos.set(periodos);
        const inicial = periodos.find((p) => p.estado === 'ACTIVO') ?? periodos[0];
        if (inicial) this.elegirPeriodo(inicial.id);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected elegirPeriodo(id: number) {
    this.periodoId.set(id);
    this.cursos.set(null);
    this.cargar();
  }

  protected cargar() {
    const id = this.periodoId()!;
    this.api.listar(id).subscribe({
      next: (cursos) => {
        // Si entretanto se eligió otro periodo, esta respuesta ya no aplica
        if (id === this.periodoId()) this.cursos.set(cursos);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected guardado() {
    this.editando.set(undefined);
    this.toast.mostrar('Curso guardado');
    this.cargar();
  }

  protected cambiarEstado(c: Curso) {
    if (c.activo && !confirm(`¿Desactivar ${c.grado} ${c.paralelo}?`)) return;
    this.api.cambiarEstado(c.id, !c.activo).subscribe({
      next: () => this.cargar(),
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }
}
