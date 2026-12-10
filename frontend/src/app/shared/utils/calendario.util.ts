import { Calendario, DiaMarcado, EstadoDia, Periodo, Trimestre } from '../../core/models';
import { esFinDeSemana, rango } from './fecha.util';

export const NOMBRE_ESTADO: Record<EstadoDia, string> = {
  LABORABLE: 'Laborable',
  FERIADO: 'Feriado',
  SUSPENSION: 'Suspensión',
  EXAMENES: 'Exámenes',
  FIN_DE_SEMANA: 'Fin de semana',
  NO_LECTIVO: 'Vacaciones',
};

export interface Evento extends DiaMarcado {
  fin: string;
}

/** Calendario de un periodo listo para consultar por fecha. */
export class VistaCalendario {
  private readonly marcas: Map<string, DiaMarcado>;
  private readonly registrosPorDia: Map<string, number>;

  constructor(
    readonly periodo: Periodo,
    private readonly datos: Calendario,
  ) {
    this.marcas = new Map(datos.dias.map((d) => [d.fecha, d]));
    this.registrosPorDia = new Map(datos.registros.map((l) => [l.fecha, l.total]));
  }

  marca(fecha: string): DiaMarcado | undefined {
    return this.marcas.get(fecha);
  }

  registros(fecha: string): number {
    return this.registrosPorDia.get(fecha) ?? 0;
  }

  trimestre(fecha: string): Trimestre | undefined {
    return this.periodo.trimestres.find((t) => fecha >= t.fecha_inicio && fecha <= t.fecha_fin);
  }

  /** Estado que tendría el día sin ninguna marca. Igual que estado_dia() en la base. */
  estadoNormal(fecha: string): EstadoDia {
    if (esFinDeSemana(fecha)) return 'FIN_DE_SEMANA';
    return this.trimestre(fecha) ? 'LABORABLE' : 'NO_LECTIVO';
  }

  estado(fecha: string): EstadoDia {
    return this.marca(fecha)?.estado ?? this.estadoNormal(fecha);
  }

  esLectivo(fecha: string): boolean {
    return ['LABORABLE', 'EXAMENES'].includes(this.estado(fecha));
  }

  anuladas(fecha: string): number {
    return ['FERIADO', 'SUSPENSION'].includes(this.estado(fecha)) ? this.registros(fecha) : 0;
  }

  diasLectivos(desde: string, hasta: string): number {
    return rango(desde, hasta).filter((f) => this.esLectivo(f)).length;
  }

  /** Días marcados desde una fecha; los seguidos con el mismo motivo se juntan. */
  eventos(desde: string): Evento[] {
    const eventos: Evento[] = [];
    for (const d of this.datos.dias) {
      const ultimo = eventos.at(-1);
      const mismo = ultimo && ultimo.estado === d.estado && ultimo.descripcion === d.descripcion;
      // Seguidos = entre ambos solo hay fines de semana
      if (mismo && rango(ultimo.fin, d.fecha).slice(1, -1).every(esFinDeSemana)) ultimo.fin = d.fecha;
      else eventos.push({ ...d, fin: d.fecha });
    }
    return eventos.filter((e) => e.fin >= desde);
  }
}
