import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AsistenciaCurso, Curso, Incidencia } from '../../core/models';
import { AsistenciaService } from '../../core/services/asistencia.service';
import { AuthService } from '../../core/services/auth.service';
import { IncidenciasService } from '../../core/services/incidencias.service';
import { VistaPeriodoService } from '../../core/services/vista-periodo.service';
import { VistaCalendario } from '../../shared/utils/calendario.util';
import { hoy, nombreTrimestre } from '../../shared/utils/fecha.util';
import { mensajeError } from '../../shared/utils/mensaje-error.util';
import { historial, resumir } from '../../shared/utils/novedad.util';

/** Panel del curso: "Mi tutoría" para el tutor y "Seguimiento" para el administrador. */
@Component({
  selector: 'app-tutoria',
  imports: [DatePipe, RouterLink],
  templateUrl: './tutoria.html',
})
export class Tutoria {
  private readonly asistenciaApi = inject(AsistenciaService);
  private readonly incidenciasApi = inject(IncidenciasService);
  private readonly usuario = inject(AuthService).usuario()!;

  protected readonly esAdmin = this.usuario.rol === 'ADMIN';
  protected readonly cursos = signal<Curso[] | null>(null);
  protected readonly curso = signal<Curso | null>(null);
  protected readonly vista = signal<VistaCalendario | null>(null);
  protected readonly trimestre = signal(1);
  private readonly asistencia = signal<AsistenciaCurso | null>(null);
  private readonly incidencias = signal<Incidencia[]>([]);
  protected readonly error = signal('');
  protected readonly nombreTrimestre = nombreTrimestre;

  protected readonly estudiantes = computed(() => {
    const a = this.asistencia();
    const v = this.vista();
    const t = v?.periodo.trimestres.find((x) => x.numero === this.trimestre());
    if (!a || !v || !t) return null;
    return a.estudiantes.map((e) => {
      const r = resumir(a.novedades.filter((n) => n.matricula_id === e.matricula_id), v, t.fecha_inicio, t.fecha_fin);
      const observaciones = this.incidencias().filter(
        (i) => i.matricula_id === e.matricula_id && i.fecha >= t.fecha_inicio && i.fecha <= t.fecha_fin);
      return {
        ...e,
        ...r,
        observaciones: observaciones.length,
        conducta: r.fugas + r.comportamiento + observaciones.filter((i) => i.tipo === 'DISCIPLINARIA').length,
      };
    });
  });

  protected readonly porFaltas = computed(() =>
    (this.estudiantes() ?? []).filter((e) => e.alerta).sort((a, b) => b.porcentaje - a.porcentaje));
  protected readonly porConducta = computed(() =>
    (this.estudiantes() ?? []).filter((e) => e.conducta).sort((a, b) => b.conducta - a.conducta));

  protected readonly resumen = computed(() => {
    const es = this.estudiantes() ?? [];
    const faltanHoy = (this.asistencia()?.novedades ?? []).filter((n) => n.fecha === hoy() && n.tipo === 'FALTA');
    return [
      { texto: 'Estudiantes', valor: es.length, color: '' },
      { texto: 'Faltan hoy', valor: faltanHoy.length, color: '' },
      { texto: 'En riesgo por faltas', valor: es.filter((e) => e.alerta === 'RIESGO').length, color: 'text-st-falta' },
      { texto: 'Cerca del límite', valor: es.filter((e) => e.alerta === 'ATENCION').length, color: 'text-st-atraso' },
    ];
  });

  protected readonly ultimos = computed(() => {
    const nombres = new Map((this.asistencia()?.estudiantes ?? []).map((e) => [e.matricula_id, `${e.apellidos} ${e.nombres}`]));
    // Las faltas ya se ven arriba: aquí interesan los incidentes
    const incidentes = (this.asistencia()?.novedades ?? []).filter((n) => n.tipo !== 'FALTA');
    return historial(incidentes, this.incidencias())
      .slice(0, 8)
      .map((s) => ({ ...s, nombre: nombres.get(s.matricula_id) }));
  });

  constructor() {
    forkJoin([inject(VistaPeriodoService).cargar(), this.asistenciaApi.cursos()]).subscribe({
      next: ([{ vista, trimestre }, cursos]) => {
        this.vista.set(vista);
        this.trimestre.set(trimestre);
        const visibles = this.esAdmin ? cursos : cursos.filter((c) => c.tutor_id === this.usuario.id);
        this.cursos.set(visibles);
        if (visibles.length) this.elegir(visibles[0].id);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected elegir(id: number) {
    this.curso.set(this.cursos()!.find((c) => c.id === id)!);
    this.asistencia.set(null);
    forkJoin([this.asistenciaApi.obtener(id), this.incidenciasApi.listar(id)]).subscribe({
      next: ([asistencia, incidencias]) => {
        // Si entretanto se eligió otro curso, esta respuesta ya no aplica
        if (id !== this.curso()?.id) return;
        this.incidencias.set(incidencias);
        this.asistencia.set(asistencia);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }
}
