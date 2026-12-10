import { Incidencia, Marca, Novedad, TipoNovedad } from '../../core/models';
import { VistaCalendario } from './calendario.util';

/** Código de la leyenda: f, J, F-3, C-1. */
export function codigo(m: Marca): string {
  if (m.tipo === 'FALTA') return m.justificada ? 'J' : 'f';
  return `${m.tipo === 'FUGA' ? 'F' : 'C'}-${m.hora}`;
}

export function horasDe(marcas: Marca[], tipo: Exclude<TipoNovedad, 'FALTA'>): number[] {
  return marcas.filter((m) => m.tipo === tipo).map((m) => m.hora!);
}

export type Alerta = 'RIESGO' | 'ATENCION' | null;

export interface Resumen {
  faltas: number;
  justificadas: number;
  fugas: number;
  comportamiento: number;
  /** Porcentaje de las horas de clase del rango perdidas sin justificar. */
  porcentaje: number;
  alerta: Alerta;
}

const HORAS_POR_DIA = 6;

/** Porcentaje de las clases perdidas sin justificar en un rango con `dias` de clase. */
export function riesgo(faltas: number, fugas: number, dias: number): { porcentaje: number; alerta: Alerta } {
  const porcentaje = dias ? ((faltas * HORAS_POR_DIA + fugas) / (dias * HORAS_POR_DIA)) * 100 : 0;
  return { porcentaje, alerta: porcentaje >= 10 ? 'RIESGO' : porcentaje >= 7 ? 'ATENCION' : null };
}

/**
 * Resume las novedades de UN estudiante en un rango. La fuga cuenta como
 * falta de esa hora. El porcentaje es sobre todo el rango (p. ej. el
 * trimestre completo): con 10 % está en riesgo y desde 7 % se avisa.
 */
export function resumir(novedades: Novedad[], vista: VistaCalendario, desde: string, hasta: string): Resumen {
  const validas = novedades.filter((n) => n.fecha >= desde && n.fecha <= hasta && vista.esLectivo(n.fecha));
  const contar = (f: (n: Novedad) => boolean) => validas.filter(f).length;
  const faltas = contar((n) => n.tipo === 'FALTA' && !n.justificada);
  const fugas = contar((n) => n.tipo === 'FUGA');
  return {
    faltas,
    fugas,
    justificadas: contar((n) => n.justificada),
    comportamiento: contar((n) => n.tipo === 'COMPORTAMIENTO'),
    ...riesgo(faltas, fugas, vista.diasLectivos(desde, hasta)),
  };
}

/** Una línea del historial de un estudiante. */
export interface Suceso {
  matricula_id: number;
  fecha: string;
  codigo: string;
  texto: string;
  detalle: string;
  autor: string | null;
  incidencia?: Incidencia;
}

/** Novedades y observaciones juntas, de la más reciente a la más antigua. */
export function historial(novedades: (Novedad & { autor?: string | null })[], incidencias: Incidencia[]): Suceso[] {
  const textos: Record<TipoNovedad, string> = { FALTA: 'Falta', FUGA: 'Fuga', COMPORTAMIENTO: 'Mal comportamiento' };
  return [
    ...novedades.map((n) => ({
      matricula_id: n.matricula_id,
      fecha: n.fecha,
      codigo: codigo(n),
      texto: n.justificada ? 'Falta justificada' : textos[n.tipo],
      detalle: n.hora ? `${n.hora}.ª hora` : '',
      autor: n.autor ?? null,
    })),
    ...incidencias.map((i) => ({
      matricula_id: i.matricula_id,
      fecha: i.fecha,
      codigo: 'Obs',
      texto: i.tipo === 'ACADEMICA' ? 'Observación académica' : 'Observación de conducta',
      detalle: i.descripcion,
      autor: i.autor,
      incidencia: i,
    })),
  ].sort((a, b) => b.fecha.localeCompare(a.fecha));
}
