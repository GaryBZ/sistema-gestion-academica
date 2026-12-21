import { formatDate } from '@angular/common';
import { AsistenciaCurso, Novedad, Trimestre } from '../../../core/models';
import { VistaCalendario } from '../calendario.util';
import { nombreTrimestre } from '../fecha.util';
import { Resumen, resumir } from '../novedad.util';
import type { TablaReporte } from './pdf.util';

/** "17 dic" */
const diaMes = (fecha: string) => formatDate(fecha, 'd MMM', 'es-EC').replace('.', '');

/** "17 dic, 18 dic"; las fugas y la conducta llevan sus horas: "11 nov (3.ª, 4.ª hora)". */
function fechas(novedades: Novedad[]): string {
  const horas = new Map<string, number[]>();
  for (const n of novedades) horas.set(n.fecha, [...(horas.get(n.fecha) ?? []), ...(n.hora ? [n.hora] : [])]);
  return [...horas].sort(([a], [b]) => a.localeCompare(b))
    .map(([fecha, h]) => diaMes(fecha) + (h.length ? ` (${h.sort((a, b) => a - b).map((x) => `${x}.ª`).join(', ')} hora)` : ''))
    .join(', ');
}

/** Un renglón por tipo: "Faltas: 17 dic, 18 dic". */
export function detalleFechas(novedades: Novedad[]): string {
  const tipos: [string, (n: Novedad) => boolean][] = [
    ['Faltas', (n) => n.tipo === 'FALTA' && !n.justificada],
    ['Justificadas', (n) => n.tipo === 'FALTA' && n.justificada],
    ['Fugas', (n) => n.tipo === 'FUGA'],
    ['Conducta', (n) => n.tipo === 'COMPORTAMIENTO'],
  ];
  return tipos.map(([rotulo, es]) => [rotulo, fechas(novedades.filter(es))]).filter(([, f]) => f).map((x) => x.join(': ')).join('\n');
}

/** Todos los estudiantes de un curso con sus totales y las fechas de cada novedad. */
export function tablaDetalle(curso: string, tutor: string | null, vista: VistaCalendario, t: Trimestre, asistencia: AsistenciaCurso): TablaReporte {
  const filas = asistencia.estudiantes.map((e) => {
    const suyas = asistencia.novedades.filter((n) =>
      n.matricula_id === e.matricula_id && n.fecha >= t.fecha_inicio && n.fecha <= t.fecha_fin && vista.esLectivo(n.fecha));
    return { nombre: `${e.apellidos} ${e.nombres}`, r: resumir(suyas, vista, t.fecha_inicio, t.fecha_fin), fechas: detalleFechas(suyas) };
  });
  const total = (k: 'faltas' | 'justificadas' | 'fugas' | 'comportamiento') => filas.reduce((n, f) => n + f.r[k], 0);
  const numeros = (r: Pick<Resumen, 'faltas' | 'justificadas' | 'fugas' | 'comportamiento'>) => [r.faltas, r.justificadas, r.fugas, r.comportamiento];
  return {
    titulo: `Faltas y fechas por estudiante: ${curso}`,
    pestana: curso,
    lineas: [`Periodo ${vista.periodo.nombre} · ${nombreTrimestre(t.numero)} · Tutor: ${tutor ?? 'sin asignar'}`],
    columnas: [
      { titulo: 'N.º', ancho: 5 }, { titulo: 'Estudiante', ancho: 38 }, { titulo: 'Faltas', numero: true, ancho: 8 },
      { titulo: 'Justif.', numero: true, ancho: 8 }, { titulo: 'Fugas', numero: true, ancho: 8 },
      { titulo: 'Conducta', numero: true, ancho: 10 }, { titulo: 'Fechas', ancho: 60 },
    ],
    filas: filas.map((f, i) => [i + 1, f.nombre, ...numeros(f.r), f.fechas || '—']),
    total: ['', 'Total', total('faltas'), total('justificadas'), total('fugas'), total('comportamiento'), ''],
    firmas: [['Tutor(a)', tutor ?? ''], ['Inspección', '']],
  };
}
