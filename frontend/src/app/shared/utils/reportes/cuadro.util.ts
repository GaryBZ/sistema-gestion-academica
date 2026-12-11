import { AsistenciaCurso, Curso, Novedad, Trimestre } from '../../../core/models';
import { VistaCalendario } from '../calendario.util';
import { rango } from '../fecha.util';
import { codigo } from '../novedad.util';

export interface Totales {
  faltas: number;
  justificadas: number;
  fugas: number;
  comportamiento: number;
}

export interface DiaCuadro {
  fecha: string;
  /** Feriado o suspensión: va como FR. */
  feriado: boolean;
}

/** Cuadro de asistencia de un curso en un trimestre, como la hoja de Excel del colegio. */
export interface Cuadro {
  curso: Curso;
  trimestre: Trimestre;
  periodo: string;
  dias: DiaCuadro[];
  filas: { nombre: string; celdas: string[]; totales: Totales }[];
}

export const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
export const mesDe = (fecha: string) => MESES[Number(fecha.slice(5, 7)) - 1];

const GRADOS: Record<string, string> = { '8vo': 'OCTAVO', '9no': 'NOVENO', '10mo': 'DECIMO', '1ro': 'PRIMERO', '2do': 'SEGUNDO', '3ro': 'TERCERO' };
/** "DÉCIMO", o "PRIMERO INFORMÁTICA" en bachillerato. */
export const gradoEnLetras = (c: Curso) =>
  [c.grado === '10mo' ? 'DÉCIMO' : GRADOS[c.grado] ?? c.grado.toUpperCase(), c.figura_profesional?.toUpperCase()].filter(Boolean).join(' ');
export const nombreCurso = (c: Curso) =>
  [GRADOS[c.grado] ?? c.grado, c.paralelo, c.figura_profesional?.toUpperCase()].filter(Boolean).join(' ');

/** Suma los códigos de varias celdas. */
export function sumarCeldas(celdas: string[]): Totales {
  const codigos = celdas.flatMap((c) => c.split(', '));
  const contar = (f: (c: string) => boolean) => codigos.filter(f).length;
  return {
    faltas: contar((c) => c === 'f'),
    justificadas: contar((c) => c === 'J'),
    fugas: contar((c) => c.startsWith('F-')),
    comportamiento: contar((c) => c.startsWith('C-')),
  };
}

export function armarCuadro(curso: Curso, vista: VistaCalendario, trimestre: Trimestre, asistencia: AsistenciaCurso): Cuadro {
  const dias = rango(trimestre.fecha_inicio, trimestre.fecha_fin)
    .filter((f) => vista.estadoNormal(f) === 'LABORABLE' || vista.esLectivo(f))
    .map((fecha) => ({ fecha, feriado: !vista.esLectivo(fecha) }));
  const marcas = new Map<string, Novedad[]>();
  for (const n of asistencia.novedades) {
    const k = `${n.matricula_id}|${n.fecha}`;
    marcas.set(k, [...(marcas.get(k) ?? []), n]);
  }
  const filas = asistencia.estudiantes.map((e) => {
    const celdas = dias.map((d) =>
      d.feriado ? 'FR' : (marcas.get(`${e.matricula_id}|${d.fecha}`) ?? []).map(codigo).join(', '));
    return { nombre: `${e.apellidos} ${e.nombres}`, celdas, totales: sumarCeldas(celdas) };
  });
  return { curso, trimestre, periodo: vista.periodo.nombre, dias, filas };
}
