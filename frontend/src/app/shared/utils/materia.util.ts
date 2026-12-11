import { sinTildes } from './texto.util';

/** Abreviaturas del colegio y cómo empieza el nombre completo de cada materia. */
const ABREVIATURAS: [string, string][] = [
  ['MATEM', 'matematica'],
  ['LENGUA', 'lengua y literatura'],
  ['CCNN', 'ciencias naturales'],
  ['EESS', 'estudios sociales'],
  ['EEFF', 'educacion fisica'],
  ['ECA', 'educacion cultural'],
  ['OVP', 'orientacion vocacional'],
  ['ACOMPAÑ', 'acompanamiento'],
];

/** "Matemática" → "MATEM". */
export const abreviar = (nombre: string) =>
  ABREVIATURAS.find(([, largo]) => sinTildes(nombre).startsWith(largo))?.[0] ?? nombre.toUpperCase();

/** Nombre ya registrado que corresponde al texto, o el mismo texto si no hay. */
export function nombreMateria(texto: string, registradas: string[]): string {
  const t = sinTildes(texto);
  const largo = ABREVIATURAS.find(([corto]) => sinTildes(corto) === t)?.[1];
  return registradas.find((n) => sinTildes(n) === t)
    ?? registradas.find((n) => largo && sinTildes(n).startsWith(largo))
    ?? texto;
}
