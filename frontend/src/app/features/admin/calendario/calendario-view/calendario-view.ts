import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { Calendario, Periodo } from '../../../../core/models';
import { CalendarioService } from '../../../../core/services/calendario.service';
import { PeriodosService } from '../../../../core/services/periodos.service';
import { Icono } from '../../../../shared/components/icono/icono';
import { NOMBRE_ESTADO, VistaCalendario } from '../../../../shared/utils/calendario.util';
import { aFecha, aTexto, estadoTrimestre, hoy, nombreTrimestre, rango } from '../../../../shared/utils/fecha.util';
import { mensajeError } from '../../../../shared/utils/mensaje-error.util';
import { PeriodoForm } from '../../periodos/periodo-form/periodo-form';
import { EventoDiaModal } from '../evento-dia-modal/evento-dia-modal';

@Component({
  selector: 'app-calendario-view',
  imports: [DatePipe, Icono, PeriodoForm, EventoDiaModal],
  templateUrl: './calendario-view.html',
  styleUrl: './calendario-view.css',
})
export class CalendarioView {
  private readonly periodosApi = inject(PeriodosService);
  private readonly api = inject(CalendarioService);

  protected readonly periodos = signal<Periodo[] | null>(null);
  protected readonly periodo = signal<Periodo | null>(null);
  private readonly datos = signal<Calendario | null>(null);
  protected readonly error = signal('');
  protected readonly modo = signal<'mes' | 'periodo'>('mes');
  /** Primer día del mes que se muestra. */
  protected readonly mes = signal(primeroDeMes(hoy()));
  protected readonly diaEditado = signal<string | null>(null);
  protected readonly editandoFechas = signal(false);

  protected readonly hoy = hoy();
  protected readonly nombreEstado = NOMBRE_ESTADO;
  protected readonly nombreTrimestre = nombreTrimestre;
  protected readonly diasSemana = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
  protected readonly leyenda = ['LABORABLE', 'FERIADO', 'SUSPENSION', 'EXAMENES', 'NO_LECTIVO'] as const;

  protected readonly vista = computed(() => {
    const periodo = this.periodo();
    const datos = this.datos();
    return periodo && datos ? new VistaCalendario(periodo, datos) : null;
  });

  protected readonly mesActual = computed(() => this.crearMes(this.mes()));

  protected readonly mesesDelPeriodo = computed(() => {
    const p = this.periodo();
    const v = this.vista();
    if (!p || !v) return [];
    const meses: ReturnType<CalendarioView['crearMes']>[] = [];
    for (let m = primeroDeMes(p.fecha_inicio); m <= p.fecha_fin; m = sumarMeses(m, 1)) meses.push(this.crearMes(m));
    return meses;
  });

  protected readonly trimestres = computed(() => {
    const v = this.vista();
    return (v?.periodo.trimestres ?? []).map((t) => {
      const total = v!.diasLectivos(t.fecha_inicio, t.fecha_fin);
      const limite = hoy() < t.fecha_fin ? hoy() : t.fecha_fin;
      const dados = v!.diasLectivos(t.fecha_inicio, limite);
      return { ...t, estado: estadoTrimestre(t), total, dados, avance: total ? Math.round((dados / total) * 100) : 0 };
    });
  });

  protected readonly resumen = computed(() => {
    const v = this.vista();
    if (!v) return [];
    const dias = rango(v.periodo.fecha_inicio, v.periodo.fecha_fin);
    const contar = (f: (d: string) => boolean) => dias.filter(f).length;
    return [
      { texto: 'Días lectivos', valor: contar((d) => v.esLectivo(d)), color: 'var(--primary-700)' },
      { texto: 'Feriados', valor: contar((d) => v.estado(d) === 'FERIADO'), color: 'var(--cal-feriado)' },
      { texto: 'Suspensiones', valor: contar((d) => v.estado(d) === 'SUSPENSION'), color: 'var(--cal-suspension)' },
      { texto: 'Registros anulados', valor: dias.reduce((n, d) => n + v.anuladas(d), 0), color: 'var(--ink-500)' },
    ];
  });

  protected readonly eventos = computed(() => this.vista()?.eventos(this.hoy).slice(0, 5) ?? []);

  constructor() {
    this.periodosApi.listar().subscribe({
      next: (periodos) => {
        this.periodos.set(periodos);
        const inicial = periodos.find((p) => p.estado === 'ACTIVO') ?? periodos[0];
        if (inicial) this.elegirPeriodo(inicial.id);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected elegirPeriodo(id: number) {
    const periodo = this.periodos()!.find((p) => p.id === id)!;
    this.periodo.set(periodo);
    this.datos.set(null);
    const dentro = this.hoy >= periodo.fecha_inicio && this.hoy <= periodo.fecha_fin;
    this.mes.set(primeroDeMes(dentro ? this.hoy : periodo.fecha_inicio));
    this.api.obtener(id).subscribe({
      next: (c) => {
        // Si entretanto se eligió otro periodo, esta respuesta ya no aplica
        if (id === this.periodo()?.id) this.datos.set(c);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  protected mover(meses: number) {
    this.mes.update((m) => sumarMeses(m, meses));
  }

  protected irA(fecha: string) {
    this.mes.set(primeroDeMes(fecha));
    this.modo.set('mes');
  }

  protected diaGuardado(calendario: Calendario) {
    this.datos.set(calendario);
    this.diaEditado.set(null);
  }

  protected fechasGuardadas() {
    this.editandoFechas.set(false);
    this.periodosApi.listar().subscribe({
      next: (periodos) => {
        this.periodos.set(periodos);
        this.periodo.set(periodos.find((p) => p.id === this.periodo()?.id) ?? null);
      },
      error: (e) => this.error.set(mensajeError(e)),
    });
  }

  private crearMes(inicio: string) {
    const v = this.vista();
    const siguiente = aFecha(sumarMeses(inicio, 1));
    siguiente.setDate(0);
    const dias = rango(inicio, aTexto(siguiente)).map((fecha) => ({
      fecha,
      numero: Number(fecha.slice(8)),
      estado: v?.estado(fecha) ?? null,
      descripcion: v?.marca(fecha)?.descripcion ?? '',
      anuladas: v?.anuladas(fecha) ?? 0,
      enPeriodo: !!v && fecha >= v.periodo.fecha_inicio && fecha <= v.periodo.fecha_fin,
    }));
    return {
      inicio,
      dias,
      /** Casillas vacías antes del día 1 (la semana empieza en lunes). */
      vacios: Array.from({ length: (aFecha(inicio).getDay() + 6) % 7 }, (_, i) => i),
      lectivos: dias.filter((d) => v?.esLectivo(d.fecha)).length,
      trimestres: (v?.periodo.trimestres ?? [])
        .filter((t) => t.fecha_inicio <= dias[dias.length - 1].fecha && t.fecha_fin >= inicio)
        .map((t) => nombreTrimestre(t.numero))
        .join(' · '),
    };
  }
}

const primeroDeMes = (fecha: string) => fecha.slice(0, 8) + '01';

function sumarMeses(primero: string, meses: number): string {
  const d = aFecha(primero);
  return aTexto(new Date(d.getFullYear(), d.getMonth() + meses, 1));
}
