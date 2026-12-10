import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { Clase, ControlDia, Curso } from '../../../core/models';
import { AsistenciaService } from '../../../core/services/asistencia.service';
import { AuthService } from '../../../core/services/auth.service';
import { HorariosService } from '../../../core/services/horarios.service';
import { VistaPeriodoService } from '../../../core/services/vista-periodo.service';
import { NOMBRE_ESTADO, VistaCalendario } from '../../../shared/utils/calendario.util';
import { aFecha, hoy } from '../../../shared/utils/fecha.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';

@Component({
  selector: 'app-docente-inicio',
  imports: [DatePipe, RouterLink],
  templateUrl: './inicio.html',
})
export class Inicio {
  protected readonly usuario = inject(AuthService).usuario;
  private readonly api = inject(AsistenciaService);

  protected readonly hoy = hoy();
  protected readonly nombreEstado = NOMBRE_ESTADO;
  private readonly datos = signal<{ vista: VistaCalendario | null; cursos: Curso[]; control: ControlDia; clases: Clase[] } | null>(null);
  protected readonly error = signal('');
  protected readonly vista = computed(() => this.datos()?.vista);

  /** Clases de hoy según el horario; vacío si no hay clases. */
  protected readonly clasesHoy = computed(() => {
    if (!this.vista()?.esLectivo(this.hoy)) return [];
    const dia = aFecha(this.hoy).getDay();
    return this.datos()!.clases.filter((c) => c.dia_semana === dia);
  });

  protected readonly cursos = computed(() =>
    this.datos()?.cursos.map((curso) => ({
      curso,
      esTutor: curso.tutor_id === this.usuario()?.id,
      tomada: this.datos()!.control.listas.some((l) => l.curso_id === curso.id && l.usuario_id === this.usuario()?.id),
      faltan: this.datos()!.control.registros.filter((r) => r.curso_id === curso.id && r.tipo === 'FALTA').length,
    })));

  constructor() {
    forkJoin([inject(VistaPeriodoService).cargar(), this.api.cursos(), this.api.control(this.hoy), inject(HorariosService).listar()]).subscribe({
      next: ([{ vista }, cursos, control, clases]) => this.datos.set({ vista, cursos, control, clases }),
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
