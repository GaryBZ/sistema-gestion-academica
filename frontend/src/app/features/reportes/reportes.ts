import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, input, signal } from '@angular/core';
import { firstValueFrom, forkJoin, map } from 'rxjs';
import { AsistenciaCurso, Conteos, Curso } from '../../core/models';
import { AsistenciaService } from '../../core/services/asistencia.service';
import { AuthService } from '../../core/services/auth.service';
import { EstadisticasService } from '../../core/services/estadisticas.service';
import { ToastService } from '../../core/services/toast.service';
import { VistaPeriodoService } from '../../core/services/vista-periodo.service';
import { Icono } from '../../shared/components/icono/icono';
import { VistaCalendario } from '../../shared/utils/calendario.util';
import { hoy, nombreTrimestre } from '../../shared/utils/fecha.util';
import { mensajeError } from '../../shared/utils/mensaje-error.util';
import { riesgo } from '../../shared/utils/novedad.util';
import { armarCuadro } from '../../shared/utils/reportes/cuadro.util';
import { tablaDetalle } from '../../shared/utils/reportes/detalle.util';
import { cuadrosAExcel, tablasAExcel } from '../../shared/utils/reportes/excel.util';
import { TablaReporte, cuadrosAPdf, tablasAPdf } from '../../shared/utils/reportes/pdf.util';

type Formato = 'PDF' | 'Excel';
type Reporte = 'detalle' | 'cuadro' | 'cursos' | 'riesgo';

@Component({
  selector: 'app-reportes',
  imports: [Icono, NgTemplateOutlet],
  templateUrl: './reportes.html',
})
export class Reportes {
  private readonly asistenciaApi = inject(AsistenciaService);
  private readonly api = inject(EstadisticasService);
  private readonly toast = inject(ToastService);

  /** Curso elegido de antemano, por la dirección (?curso=). */
  readonly curso = input<string>();

  protected readonly esAdmin = inject(AuthService).usuario()?.rol === 'ADMIN';
  protected readonly cursos = signal<Curso[] | null>(null);
  protected readonly vista = signal<VistaCalendario | null>(null);
  protected readonly trimestre = signal(1);
  /** '' = todos, un grado ('8vo' = todos sus paralelos) o el id de un curso. */
  protected readonly alcance = signal('');
  protected readonly error = signal('');
  /** Reporte que se está generando. */
  protected readonly generando = signal('');
  protected readonly formatos: Formato[] = ['PDF', 'Excel'];
  protected readonly nombreTrimestre = nombreTrimestre;

  protected readonly trimestres = computed(() => this.vista()?.periodo.trimestres.filter((t) => t.fecha_inicio <= hoy()) ?? []);
  private readonly elegido = computed(() => this.trimestres().find((t) => t.numero === this.trimestre())!);

  /** Grados con más de un paralelo. */
  protected readonly grados = computed(() => {
    const grados = (this.cursos() ?? []).map((c) => c.grado);
    return [...new Set(grados)].filter((g) => grados.filter((x) => x === g).length > 1);
  });
  protected readonly elegidos = computed(() => {
    const a = this.alcance();
    return (this.cursos() ?? []).filter((c) => !a || c.grado === a || String(c.id) === a);
  });
  protected readonly nombreAlcance = computed(() => {
    const a = this.alcance();
    if (!a) return this.esAdmin ? 'Todos los cursos' : 'Todos mis cursos';
    return this.grados().includes(a) ? `Todos los ${a}` : this.nombre(this.elegidos()[0]);
  });

  constructor() {
    forkJoin([inject(VistaPeriodoService).cargar(), this.asistenciaApi.cursos()]).subscribe({
      next: ([{ vista, trimestre }, cursos]) => {
        this.vista.set(vista);
        this.trimestre.set(trimestre);
        const pedido = cursos.find((c) => c.id === Number(this.curso()));
        const inicial = pedido ?? (this.esAdmin ? undefined : cursos[0]);
        this.alcance.set(inicial ? String(inicial.id) : '');
        this.cursos.set(cursos);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected async generar(reporte: Reporte, formato: Formato) {
    this.generando.set(reporte + formato);
    try {
      if (reporte === 'cuadro') await this.cuadro(formato);
      else {
        const tablas = reporte === 'detalle' ? await this.detalle() : [await (reporte === 'cursos' ? this.porCurso() : this.enRiesgo())];
        const archivo = this.archivo(reporte === 'detalle' ? 'Faltas y fechas' : tablas[0].titulo);
        await (formato === 'PDF' ? tablasAPdf(tablas, archivo) : tablasAExcel(tablas, archivo));
      }
      this.toast.mostrar('Reporte descargado');
    } catch (e) {
      this.toast.mostrar(mensajeError(e));
    } finally {
      this.generando.set('');
    }
  }

  protected nombre(c: Curso) {
    return [c.grado, c.paralelo, c.figura_profesional].filter(Boolean).join(' ');
  }

  private archivo(titulo: string) {
    return `${titulo} - ${this.nombreAlcance()} - ${nombreTrimestre(this.trimestre())}`;
  }

  /** Arma algo con la asistencia de cada curso elegido. */
  private porCadaCurso<T>(armar: (c: Curso, a: AsistenciaCurso) => T): Promise<T[]> {
    return Promise.all(this.elegidos().map((c) => firstValueFrom(this.asistenciaApi.obtener(c.id).pipe(map((a) => armar(c, a))))));
  }

  private detalle() {
    return this.porCadaCurso((c, a) => tablaDetalle(this.nombre(c), c.tutor, this.vista()!, this.elegido(), a));
  }

  private async cuadro(formato: Formato) {
    const cuadros = await this.porCadaCurso((c, a) => armarCuadro(c, this.vista()!, this.elegido(), a));
    const archivo = this.archivo('Asistencia');
    await (formato === 'PDF' ? cuadrosAPdf(cuadros, archivo) : cuadrosAExcel(cuadros, archivo));
  }

  private lineas() {
    return [`Periodo ${this.vista()!.periodo.nombre} · ${nombreTrimestre(this.trimestre())} · ${this.nombreAlcance()}`];
  }

  private async estudiantes() {
    const t = this.elegido();
    const v = this.vista()!;
    const lista = await firstValueFrom(this.api.estudiantes(v.periodo.id, t.fecha_inicio, t.fecha_fin));
    const dias = v.diasLectivos(t.fecha_inicio, t.fecha_fin);
    const ids = new Set(this.elegidos().map((c) => c.id));
    return lista.filter((e) => ids.has(e.curso_id)).map((e) => ({ ...e, ...riesgo(e.faltas, e.fugas, dias) }));
  }

  private async porCurso(): Promise<TablaReporte> {
    const t = this.elegido();
    const [resumen, estudiantes] = await Promise.all([
      firstValueFrom(this.api.resumen(this.vista()!.periodo.id, t.fecha_inicio, t.fecha_fin)),
      this.estudiantes(),
    ]);
    const ids = new Set(this.elegidos().map((c) => c.id));
    const cursos = resumen.cursos.filter((c) => ids.has(c.curso_id));
    const enRiesgo = estudiantes.filter((e) => e.alerta === 'RIESGO');
    const total = (k: keyof Conteos | 'estudiantes') => cursos.reduce((n, c) => n + c[k], 0);
    const inasistencia = (faltas: number, posibles: number) => (posibles ? `${((faltas / posibles) * 100).toFixed(1)} %` : '—');
    return {
      titulo: 'Resumen por curso',
      lineas: this.lineas(),
      columnas: [
        { titulo: 'Curso', ancho: 12 }, { titulo: 'Tutor', ancho: 32 }, { titulo: 'Estudiantes', numero: true },
        { titulo: 'Faltas sin justificar', numero: true, ancho: 20 }, { titulo: 'Justificadas', numero: true },
        { titulo: 'Fugas', numero: true }, { titulo: 'Mal comportamiento', numero: true, ancho: 20 },
        { titulo: 'Inasistencia', numero: true }, { titulo: 'En riesgo', numero: true },
      ],
      filas: cursos.map((c) => [
        c.curso, c.tutor ?? 'Sin asignar', c.estudiantes, c.faltas, c.justificadas, c.fugas, c.comportamiento,
        inasistencia(c.faltas + c.justificadas, c.estudiantes * c.dias_registrados),
        enRiesgo.filter((e) => e.curso_id === c.curso_id).length,
      ]),
      total: [
        'Total', '', total('estudiantes'), total('faltas'), total('justificadas'), total('fugas'), total('comportamiento'),
        inasistencia(total('faltas') + total('justificadas'), cursos.reduce((n, c) => n + c.estudiantes * c.dias_registrados, 0)),
        enRiesgo.length,
      ],
    };
  }

  private async enRiesgo(): Promise<TablaReporte> {
    const orden = new Map(this.cursos()!.map((c, i) => [c.id, i]));
    const lista = (await this.estudiantes())
      .filter((e) => e.alerta)
      .sort((a, b) => (orden.get(a.curso_id) ?? 0) - (orden.get(b.curso_id) ?? 0) || b.porcentaje - a.porcentaje);
    return {
      titulo: 'Estudiantes en riesgo por faltas',
      lineas: [...this.lineas(), 'Clases del trimestre perdidas sin justificar: desde 7 % cerca del límite, desde 10 % en riesgo.'],
      columnas: [
        { titulo: 'Curso', ancho: 12 }, { titulo: 'Estudiante', ancho: 38 }, { titulo: 'Faltas', numero: true, ancho: 9 },
        { titulo: 'Fugas', numero: true, ancho: 9 }, { titulo: 'Porcentaje', numero: true }, { titulo: 'Estado', ancho: 16 },
        { titulo: 'Representante', ancho: 34 }, { titulo: 'Teléfono' },
      ],
      filas: lista.map((e) => [
        e.curso, `${e.apellidos} ${e.nombres}`, e.faltas, e.fugas, `${e.porcentaje.toFixed(1)} %`,
        e.alerta === 'RIESGO' ? 'En riesgo' : 'Cerca del límite', e.representante_nombre ?? '', e.representante_telefono ?? '',
      ]),
    };
  }
}
