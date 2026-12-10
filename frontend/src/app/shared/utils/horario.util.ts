import { Clase, HoraClase, Nivel } from '../../core/models';
import { aFecha, hoy } from './fecha.util';

export const DIAS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes'];

/** 1 = lunes … 5 = viernes; 0 o 6 el fin de semana. */
export const diaDeHoy = () => aFecha(hoy()).getDay();

type Tramo = { hora_inicio: string; hora_fin: string };
export const seCruzan = (a: Tramo, b: Tramo) => a.hora_inicio < b.hora_fin && b.hora_inicio < a.hora_fin;

/** Filas del horario de un docente: las horas de los niveles donde dicta, sin repetir. */
export function horasDeDocente(horas: HoraClase[], clases: Clase[]): HoraClase[] {
  const niveles = new Set<Nivel>(clases.length ? clases.map((c) => c.nivel) : ['EGB']);
  const unicas = new Map(horas.filter((h) => niveles.has(h.nivel)).map((h) => [h.hora_inicio + h.hora_fin, h]));
  return [...unicas.values()].sort((a, b) => a.hora_inicio.localeCompare(b.hora_inicio));
}
