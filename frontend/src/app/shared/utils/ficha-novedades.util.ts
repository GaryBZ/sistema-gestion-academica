import { Marca } from '../../core/models';
import { MARCAS } from './reportes/ficha-geometria.util';

const K = Object.fromEntries(MARCAS.map((m, i) => [m.letra, i])) as Record<(typeof MARCAS)[number]['letra'], number>;

export interface Interpretacion {
  /** Lo que se registra en Asistencia. */
  marcas: Marca[];
  /** Horas con atraso: se muestran, pero el sistema aún no los guarda. */
  atrasos: number[];
  notas: string[];
}

/**
 * Pasa los cuadros pintados de un estudiante ([hora][marca]) a registros:
 * - f en todas las horas → falta de todo el día;
 * - f solo en las primeras horas → llegó tarde (atraso);
 * - f después de haber estado → fuga desde esa hora;
 * - F y C → fuga y comportamiento en su hora.
 */
export function interpretar(pintados: boolean[][]): Interpretacion {
  const horas = pintados.length;
  const con = (k: number) => pintados.flatMap((h, i) => (h[k] ? [i + 1] : []));
  const faltas = con(K.f);
  const fugas = new Set(con(K.F));
  const comportamiento = con(K.C);
  const atrasos = new Set(con(K.a));
  const notas: string[] = [];

  if (horas && faltas.length === horas) {
    if (fugas.size || comportamiento.length) notas.push('Tiene falta todo el día: no se guardan fugas ni comportamiento');
    return { marcas: [{ tipo: 'FALTA', hora: null, justificada: false }], atrasos: [], notas };
  }

  // Faltas seguidas desde la 1.ª: llegó tarde
  let llego = 1;
  while (faltas.includes(llego)) llego++;
  if (llego > 1) {
    atrasos.add(llego);
    notas.push(`Llegó a la ${llego}.ª hora`);
  }
  // Una falta después de haber estado en clase: se fue
  const fuga = faltas.find((h) => h > llego);
  if (fuga && ![...fugas].some((h) => h <= fuga)) {
    fugas.add(fuga);
    notas.push(`Faltó desde la ${fuga}.ª hora: se registra como fuga`);
  }

  const marcas: Marca[] = [
    ...[...fugas].sort((a, b) => a - b).map((hora): Marca => ({ tipo: 'FUGA', hora, justificada: false })),
    ...comportamiento.map((hora): Marca => ({ tipo: 'COMPORTAMIENTO', hora, justificada: false })),
  ];
  return { marcas, atrasos: [...atrasos].sort((a, b) => a - b), notas };
}
