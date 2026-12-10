import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ControlDia, Curso } from '../../core/models';
import { AsistenciaService } from '../../core/services/asistencia.service';
import { ToastService } from '../../core/services/toast.service';
import { mensajeError } from '../../shared/utils/mensaje-error.util';

/** Para Inspección: qué cursos ya tienen lista y qué faltas hay que justificar. */
@Component({
  selector: 'app-control-listas',
  imports: [DatePipe, RouterLink],
  templateUrl: './control.html',
})
export class ControlListas {
  readonly cursos = input.required<Curso[]>();
  readonly fecha = input.required<string>();
  readonly abrir = output<number>();

  private readonly api = inject(AsistenciaService);
  private readonly toast = inject(ToastService);
  private readonly datos = signal<ControlDia | null>(null);

  protected readonly filas = computed(() => {
    const d = this.datos();
    return d && this.cursos().map((curso) => {
      const registros = d.registros.filter((r) => r.curso_id === curso.id);
      const contar = (tipo: string) => registros.filter((r) => r.tipo === tipo).length;
      return {
        curso,
        listas: d.listas.filter((l) => l.curso_id === curso.id),
        registros: registros.length,
        faltas: contar('FALTA'),
        fugas: contar('FUGA'),
        comportamiento: contar('COMPORTAMIENTO'),
      };
    });
  });
  protected readonly tomadas = computed(() => this.filas()?.filter((f) => f.listas.length).length ?? 0);

  protected readonly faltas = computed(() => {
    const nombres = new Map(this.cursos().map((c) => [c.id, `${c.grado} ${c.paralelo}`]));
    return (this.datos()?.registros ?? [])
      .filter((r) => r.tipo === 'FALTA')
      .map((r) => ({ ...r, curso: nombres.get(r.curso_id) }));
  });
  protected readonly sinJustificar = computed(() => this.faltas().filter((f) => !f.justificada).length);

  constructor() {
    effect(() => {
      this.fecha();
      untracked(() => {
        this.datos.set(null);
        this.cargar();
      });
    });
  }

  private cargar() {
    const fecha = this.fecha();
    this.api.control(fecha).subscribe({
      next: (d) => {
        // Si entretanto se eligió otro día, esta respuesta ya no aplica
        if (fecha === this.fecha()) this.datos.set(d);
      },
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }

  protected justificar(matricula: number, justificada: boolean) {
    this.api.marcar(matricula, this.fecha(), { tipo: 'FALTA', hora: null, justificada }, true).subscribe({
      next: () => this.cargar(),
      error: (e) => this.toast.mostrar(mensajeError(e)),
    });
  }
}
