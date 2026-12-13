import type { EstudianteLista } from '../../../core/models';

/**
 * Medidas de la ficha de asistencia, en milímetros sobre una hoja A4 vertical.
 * Las comparten el PDF que se imprime y el lector de fotos: si cambian aquí,
 * cambian en los dos.
 */
export const MARCAS = [
  { letra: 'a', texto: 'atraso' },
  { letra: 'f', texto: 'falta' },
  { letra: 'F', texto: 'fuga' },
  { letra: 'C', texto: 'mal comportamiento' },
] as const;
export type LetraMarca = (typeof MARCAS)[number]['letra'];

export const HOJA = { ancho: 210, alto: 297, margen: 10 };
/** Cuadros negros de las esquinas, para enderezar la foto. */
export const ESQUINA = { lado: 6, borde: 4 };
// Separado de la esquina negra para que no se confundan al leer la foto
export const QR = { x: HOJA.ancho - HOJA.margen - 28, y: HOJA.margen + 2, lado: 26 };
const COLUMNA = { numero: 8, nombre: 62 };
const FILA_MAXIMA = 6;
const OBSERVACIONES = 34;
const ENCABEZADO = 9;
const INICIO = HOJA.margen + 32;

/** Centro de cada cuadro negro: arriba-izquierda, arriba-derecha, abajo-derecha, abajo-izquierda. */
export const CENTROS_ESQUINAS: [number, number][] = (() => {
  const a = ESQUINA.borde + ESQUINA.lado / 2;
  return [[a, a], [HOJA.ancho - a, a], [HOJA.ancho - a, HOJA.alto - a], [a, HOJA.alto - a]];
})();

export interface Rect { x: number; y: number; ancho: number; alto: number }

/** Dónde va cada parte de la cuadrícula según cuántos estudiantes y horas tiene. */
export function disposicion(estudiantes: number, horas: number) {
  const x = HOJA.margen;
  const util = HOJA.ancho - HOJA.margen * 2;
  const celda = (util - COLUMNA.numero - COLUMNA.nombre) / (horas * MARCAS.length);
  const disponible = HOJA.alto - HOJA.margen - OBSERVACIONES - INICIO - ENCABEZADO;
  const fila = Math.min(FILA_MAXIMA, disponible / Math.max(estudiantes, 1));
  const xHora = (n: number) => x + COLUMNA.numero + COLUMNA.nombre + n * MARCAS.length * celda;
  return {
    x, util, celda, fila, horas,
    inicio: INICIO,
    encabezado: ENCABEZADO,
    columnaNumero: COLUMNA.numero,
    columnaNombre: COLUMNA.nombre,
    observaciones: OBSERVACIONES,
    xHora,
    /** Cuadro de la fila r, la hora n y la marca k (todo desde 0). */
    cuadro: (r: number, n: number, k: number): Rect => ({
      x: xHora(n) + k * celda, y: INICIO + ENCABEZADO + r * fila, ancho: celda, alto: fila,
    }),
  };
}

/**
 * Lo que guarda el código QR: versión, curso, fecha, número de horas y las
 * matrículas en el orden en que se imprimieron (en base 36, para que quepa).
 */
export interface DatosFicha { curso_id: number; fecha: string; horas: number; matriculas: number[] }
const VERSION = 'SGA2';

export const codigoFicha = (d: { curso_id: number; fecha: string; horas: number }, estudiantes: EstudianteLista[]) =>
  [VERSION, d.curso_id, d.fecha, d.horas, estudiantes.map((e) => e.matricula_id.toString(36)).join('.')].join('|');

/** null si el código no es de una ficha de esta app. */
export function leerCodigoFicha(texto: string): DatosFicha | null {
  const [version, curso, fecha, horas, ids = ''] = texto.split('|');
  if (version !== VERSION || !/^\d{4}-\d{2}-\d{2}$/.test(fecha ?? '')) return null;
  const matriculas = ids ? ids.split('.').map((i) => parseInt(i, 36)) : [];
  if (!Number(curso) || !Number(horas) || matriculas.some((m) => !m)) return null;
  return { curso_id: Number(curso), fecha, horas: Number(horas), matriculas };
}
