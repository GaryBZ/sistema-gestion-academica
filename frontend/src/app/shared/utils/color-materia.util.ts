import { sinTildes } from './texto.util';

/** Fondo suave y borde de cada color. El texto sigue en los colores normales. */
export const COLORES_MATERIA = [
  ['#e8efff', '#3b63e0'], // azul
  ['#e4f6ea', '#23985a'], // verde
  ['#fff1d6', '#d38a06'], // ámbar
  ['#fde7ef', '#d6457a'], // rosa
  ['#efe8fd', '#7c4fd8'], // morado
  ['#dff5f7', '#1595a3'], // cian
  ['#ffe9de', '#e0672c'], // naranja
  ['#eef6d9', '#6f9a12'], // lima
  ['#fbe4e4', '#c63a3a'], // rojo
  ['#e9ecf2', '#5c6b84'], // gris
  ['#f5ebdf', '#9a6a36'], // café
  ['#e2f0fb', '#2c84c6'], // celeste
] as const;

/** Las materias de siempre tienen su color fijo, igual en todos los cursos. */
const FIJOS: [string, number][] = [
  ['matematica', 0], ['lengua', 3], ['ciencias naturales', 1], ['estudios sociales', 2],
  ['ingles', 4], ['educacion fisica', 6], ['educacion cultural', 5], ['orientacion', 7],
  ['acompanamiento', 9], ['animacion', 10], ['fisica', 8], ['quimica', 11], ['biologia', 1],
  ['historia', 2], ['filosofia', 10], ['emprendimiento', 7], ['informatica', 11],
];

type Color = (typeof COLORES_MATERIA)[number];

/**
 * Color de cada materia de un horario: la de siempre si está libre y, si
 * no, uno que nadie use. Así dos materias del mismo horario no se confunden.
 */
export function coloresMaterias(materias: { id: number; nombre: string }[]): Map<number, Color> {
  const unicas = [...new Map(materias.map((m) => [m.id, m])).values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const colores = new Map<number, Color>();
  const usados = new Set<number>();
  const pendientes = [];
  for (const m of unicas) {
    const n = sinTildes(m.nombre);
    const fijo = FIJOS.find(([inicio]) => n.startsWith(inicio))?.[1];
    if (fijo !== undefined && !usados.has(fijo)) {
      colores.set(m.id, COLORES_MATERIA[fijo]);
      usados.add(fijo);
    } else pendientes.push(m);
  }
  let libre = 0;
  for (const m of pendientes) {
    // Con más materias que colores se repiten, empezando por el primero
    while (usados.has(libre % COLORES_MATERIA.length) && usados.size < COLORES_MATERIA.length) libre++;
    const k = libre++ % COLORES_MATERIA.length;
    usados.add(k);
    colores.set(m.id, COLORES_MATERIA[k]);
  }
  return colores;
}
