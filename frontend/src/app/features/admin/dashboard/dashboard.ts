import { DatePipe, DecimalPipe, formatDate } from '@angular/common';
import { Component, LOCALE_ID, computed, inject, signal } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, filter, forkJoin, of, switchMap } from 'rxjs';
import { ConteoEstudiante, Conteos, ControlDia, Curso, Estadisticas, Periodo } from '../../../core/models';
import { AsistenciaService } from '../../../core/services/asistencia.service';
import { AuthService } from '../../../core/services/auth.service';
import { CalendarioService } from '../../../core/services/calendario.service';
import { EstadisticasService } from '../../../core/services/estadisticas.service';
import { PeriodosService } from '../../../core/services/periodos.service';
import { Barras } from '../../../shared/components/graficos/barras';
import { Columna, Columnas, Serie } from '../../../shared/components/graficos/columnas';
import { NOMBRE_ESTADO, VistaCalendario } from '../../../shared/utils/calendario.util';
import { aFecha, aTexto, hoy, nombreTrimestre, rango } from '../../../shared/utils/fecha.util';
import { DIAS } from '../../../shared/utils/horario.util';
import { mensajeError } from '../../../shared/utils/mensaje-error.util';
import { riesgo } from '../../../shared/utils/novedad.util';

const sumar = <T>(lista: T[], f: (x: T) => number) => lista.reduce((n, x) => n + f(x), 0);

/** Inicio del rector e Inspección: lo de hoy y los indicadores de asistencia. */
@Component({
  selector: 'app-dashboard',
  imports: [RouterLink, DatePipe, DecimalPipe, Columnas, Barras],
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(EstadisticasService);
  private readonly asistenciaApi = inject(AsistenciaService);
  private readonly calendarioApi = inject(CalendarioService);
  private readonly local = inject(LOCALE_ID);

  protected readonly hoy = hoy();
  protected readonly nombreEstado = NOMBRE_ESTADO;
  protected readonly nombreTrimestre = nombreTrimestre;
  protected readonly error = signal('');
  protected readonly cargando = signal(true);

  // Un color por tipo de novedad, igual en todos los gráficos
  protected readonly seriesFaltas: Serie[] = [
    { nombre: 'Sin justificar', color: '#2849d4' },
    { nombre: 'Justificadas', color: '#1baf7a' },
  ];
  protected readonly seriesConducta: Serie[] = [
    { nombre: 'Fugas', color: '#eb6834' },
    { nombre: 'Mal comportamiento', color: '#4a3aa7' },
  ];
  protected readonly seriePromedio: Serie[] = [{ nombre: 'Faltas por día', color: '#2849d4' }];

  // --- Hoy ---
  protected readonly dia = signal<{ cursos: Curso[]; control: ControlDia; vista: VistaCalendario } | null>(null);
  protected readonly resumenHoy = computed(() => {
    const d = this.dia();
    if (!d) return null;
    const tomadas = new Set(d.control.listas.map((l) => l.curso_id)).size;
    return {
      listas: `${tomadas} de ${d.cursos.length}`,
      faltan: d.control.registros.filter((r) => r.tipo === 'FALTA').length,
      estudiantes: sumar(d.cursos, (c) => c.total_estudiantes),
      sinTutor: d.cursos.filter((c) => !c.tutor_id).length,
    };
  });

  // --- Filtros ---
  protected readonly periodos = signal<Periodo[] | null>(null);
  protected readonly vista = signal<VistaCalendario | null>(null);
  /** 0 = todo el año. */
  protected readonly trimestre = signal(0);
  /** 'AAAA-MM'; vacío = todos. */
  protected readonly mes = signal('');

  /** Rango del trimestre o del año, sin recortar a hoy. */
  private readonly tramo = computed(() => {
    const p = this.vista()?.periodo;
    const t = p?.trimestres.find((x) => x.numero === this.trimestre());
    return t ?? p ?? null;
  });

  protected readonly meses = computed(() => {
    const t = this.tramo();
    if (!t) return [];
    return [...new Set(rango(t.fecha_inicio, t.fecha_fin).map((f) => f.slice(0, 7)))]
      .filter((m) => m <= this.hoy.slice(0, 7))
      .map((valor) => ({ valor, texto: this.fecha(`${valor}-01`, 'MMMM y') }));
  });

  /** Fechas consultadas, hasta hoy; null si el tramo aún no empieza. */
  protected readonly fechas = computed(() => {
    const t = this.tramo();
    if (!t) return null;
    const enMes = rango(t.fecha_inicio, t.fecha_fin).filter((f) => f <= this.hoy && f.startsWith(this.mes()));
    return enMes.length ? { periodo: this.vista()!.periodo.id, desde: enMes[0], hasta: enMes.at(-1)! } : null;
  });

  /** El riesgo siempre se mide sobre un trimestre completo. */
  protected readonly trimestreRiesgo = computed(() => {
    const ts = this.vista()?.periodo.trimestres ?? [];
    const hasta = this.fechas()?.hasta ?? this.hoy;
    return ts.find((t) => t.numero === this.trimestre()) ?? ts.filter((t) => t.fecha_inicio <= hasta).at(-1) ?? null;
  });

  // --- Indicadores ---
  protected readonly datos = signal<{ general: Estadisticas; estudiantes: ConteoEstudiante[] } | null>(null);

  private readonly lectivos = computed(() => {
    const f = this.fechas();
    return f ? rango(f.desde, f.hasta).filter((d) => this.vista()!.esLectivo(d)) : [];
  });

  protected readonly hayRegistros = computed(() => this.datos()!.general.cursos.some((c) => c.dias_registrados));

  protected readonly totales = computed(() => {
    const cursos = this.datos()?.general.cursos ?? [];
    const total = (k: keyof Conteos) => sumar(cursos, (c) => c[k]);
    const posibles = sumar(cursos, (c) => c.estudiantes * c.dias_registrados);
    const conEstudiantes = cursos.filter((c) => c.estudiantes);
    const listas = conEstudiantes.length * this.lectivos().length;
    return {
      faltas: total('faltas'),
      justificadas: total('justificadas'),
      fugas: total('fugas'),
      comportamiento: total('comportamiento'),
      asistencia: posibles ? (1 - (total('faltas') + total('justificadas')) / posibles) * 100 : null,
      registrado: listas ? Math.round((sumar(conEstudiantes, (c) => c.dias_registrados) / listas) * 100) : 0,
    };
  });

  protected readonly enRiesgo = computed(() => {
    const t = this.trimestreRiesgo();
    if (!t) return [];
    const dias = this.vista()!.diasLectivos(t.fecha_inicio, t.fecha_fin);
    return (this.datos()?.estudiantes ?? [])
      .map((e) => ({ ...e, ...riesgo(e.faltas, e.fugas, dias) }))
      .filter((e) => e.alerta === 'RIESGO')
      .sort((a, b) => b.porcentaje - a.porcentaje);
  });

  /** Por día si se eligió un mes, por semana en un trimestre y por mes en el año. */
  protected readonly unidad = computed(() => (this.mes() ? 'día' : this.trimestre() ? 'semana' : 'mes'));

  protected readonly tendencia = computed<Columna[]>(() => {
    const unidad = this.unidad();
    const grupo = (f: string) => (unidad === 'día' ? f : unidad === 'mes' ? `${f.slice(0, 7)}-01` : this.lunes(f));
    const porDia = new Map((this.datos()?.general.dias ?? []).map((d) => [d.fecha, d]));
    const grupos = new Map<string, number[]>();
    for (const f of this.lectivos()) {
      const valores = grupos.get(grupo(f)) ?? [0, 0];
      const d = porDia.get(f);
      grupos.set(grupo(f), [valores[0] + (d?.faltas ?? 0), valores[1] + (d?.justificadas ?? 0)]);
    }
    return [...grupos].map(([f, valores]) => ({
      valores,
      etiqueta: this.fecha(f, unidad === 'mes' ? 'MMM' : unidad === 'día' ? 'd' : 'd MMM'),
      detalle: unidad === 'mes' ? this.fecha(f, 'MMMM y')
        : unidad === 'día' ? this.fecha(f, "EEEE d 'de' MMMM") : `Semana del ${this.fecha(f, "d 'de' MMMM")}`,
    }));
  });

  protected readonly porCurso = computed(() =>
    (this.datos()?.general.cursos ?? [])
      .filter((c) => c.estudiantes && c.dias_registrados)
      .map((c) => ({
        texto: c.curso,
        valor: ((c.faltas + c.justificadas) / (c.estudiantes * c.dias_registrados)) * 100,
        detalle: `${c.faltas} faltas, ${c.justificadas} justificadas, ${c.estudiantes} estudiantes`,
      }))
      .sort((a, b) => b.valor - a.valor));

  protected readonly porDiaSemana = computed<Columna[]>(() => {
    const dias = this.datos()?.general.dias ?? [];
    return DIAS.map((detalle, i) => {
      const es = (f: string) => aFecha(f).getDay() === i + 1;
      const clases = this.lectivos().filter(es).length;
      const faltas = sumar(dias.filter((d) => es(d.fecha)), (d) => d.faltas + d.justificadas);
      return { etiqueta: detalle.slice(0, 3), detalle, valores: [clases ? faltas / clases : 0] };
    });
  });

  protected readonly porHora = computed<Columna[]>(() => {
    const horas = this.datos()?.general.horas ?? [];
    const ultima = Math.max(6, ...horas.map((h) => h.hora));
    return Array.from({ length: ultima }, (_, i) => {
      const h = horas.find((x) => x.hora === i + 1);
      return { etiqueta: `${i + 1}.ª`, detalle: `${i + 1}.ª hora`, valores: [h?.fugas ?? 0, h?.comportamiento ?? 0] };
    });
  });

  constructor() {
    const periodosApi = inject(PeriodosService);
    periodosApi.listar().subscribe({
      next: (periodos) => {
        this.periodos.set(periodos);
        const activo = periodos.find((p) => p.estado === 'ACTIVO') ?? periodos[0];
        if (activo) this.elegirPeriodo(activo.id);
        else this.cargando.set(false);
        if (activo?.estado === 'ACTIVO') this.cargarHoy(activo);
      },
      error: (e) => this.fallar(e),
    });

    toObservable(computed(() => ({ fechas: this.fechas(), t: this.trimestreRiesgo() })))
      .pipe(
        filter(() => !!this.vista()),
        switchMap(({ fechas, t }) => {
          if (!fechas) return of(null);
          this.cargando.set(true);
          return forkJoin({
            general: this.api.resumen(fechas.periodo, fechas.desde, fechas.hasta),
            estudiantes: t ? this.api.estudiantes(fechas.periodo, t.fecha_inicio, t.fecha_fin) : of<ConteoEstudiante[]>([]),
          }).pipe(catchError((e) => (this.fallar(e), of(null))));
        }),
      )
      .subscribe((d) => {
        this.datos.set(d);
        this.cargando.set(false);
      });
  }

  protected elegirPeriodo(id: number) {
    const periodo = this.periodos()!.find((p) => p.id === id)!;
    this.cargando.set(true);
    this.calendarioApi.obtener(id).subscribe({
      next: (c) => {
        this.mes.set('');
        // El año activo abre en su trimestre actual; los demás, completos
        const actual = periodo.trimestres.filter((t) => t.fecha_inicio <= this.hoy).at(-1);
        this.trimestre.set(periodo.estado === 'ACTIVO' ? (actual?.numero ?? 0) : 0);
        this.vista.set(new VistaCalendario(periodo, c));
        if (!this.fechas()) this.cargando.set(false);
      },
      error: (e) => this.fallar(e),
    });
  }

  protected elegirTrimestre(numero: number) {
    this.trimestre.set(numero);
    if (!this.meses().some((m) => m.valor === this.mes())) this.mes.set('');
  }

  private cargarHoy(periodo: Periodo) {
    forkJoin({
      cursos: this.asistenciaApi.cursos(),
      control: this.asistenciaApi.control(this.hoy),
      calendario: this.calendarioApi.obtener(periodo.id),
    }).subscribe({
      next: ({ cursos, control, calendario }) =>
        this.dia.set({ cursos, control, vista: new VistaCalendario(periodo, calendario) }),
      error: (e) => this.fallar(e),
    });
  }

  private fallar(e: unknown) {
    this.error.set(mensajeError(e));
    this.cargando.set(false);
  }

  private fecha(f: string, formato: string) {
    return formatDate(f, formato, this.local);
  }

  private lunes(f: string) {
    const d = aFecha(f);
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
    return aTexto(d);
  }
}
