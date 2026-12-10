import { aFecha } from '../fecha.util';
import { Cuadro, mesDe, nombreCurso } from './cuadro.util';
import type { TablaReporte } from './pdf.util';

const ORDINAL = ['PRIMER', 'SEGUNDO', 'TERCER'];
const INICIAL_DIA = ['D', 'L', 'M', 'M', 'J', 'V', 'S'];

/** Un libro con una hoja por curso, en el mismo formato con el que se importa. */
export async function cuadrosAExcel(cuadros: Cuadro[], archivo: string) {
  const { utils, writeFile } = await import('xlsx');
  const libro = utils.book_new();
  for (const c of cuadros) {
    const hoja = utils.aoa_to_sheet(filasDeCuadro(c));
    hoja['!cols'] = [{ wch: 4 }, { wch: 38 }, ...c.dias.map(() => ({ wch: 4.5 })), { wch: 2 }, ...Array(4).fill({ wch: 14 })];
    utils.book_append_sheet(libro, hoja, nombreCurso(c.curso).slice(0, 31));
  }
  writeFile(libro, `${archivo}.xlsx`);
}

export function filasDeCuadro(c: Cuadro): (string | number | null)[][] {
  const meses = c.dias.map((d, i) => (i && mesDe(c.dias[i - 1].fecha) === mesDe(d.fecha) ? null : mesDe(d.fecha)));
  return [
    [null, 'COLEGIO DE BACHILLERATO 6 DE AGOSTO'],
    [null, `PERIODO LECTIVO ${c.periodo}`],
    [null, `TUTOR(A): ${c.curso.tutor ?? ''}`, null, null, null, null, `${ORDINAL[c.trimestre.numero - 1]} TRIMESTRE`],
    [null, `CURSO: ${nombreCurso(c.curso)}`, ...meses, null, 'SUMATORIA'],
    [null, null, ...c.dias.map((d) => INICIAL_DIA[aFecha(d.fecha).getDay()])],
    ['Nº', 'APELLIDOS Y NOMBRES', ...c.dias.map((d) => Number(d.fecha.slice(8))), null, 'FALTAS', 'FUGAS', 'JUSTIFICADO', 'COMPORTAMIENTO'],
    ...c.filas.map((f, i) => [
      i + 1, f.nombre, ...f.celdas.map((x) => x || null), null,
      f.totales.faltas, f.totales.fugas, f.totales.justificadas, f.totales.comportamiento,
    ]),
    [],
    [null, 'LEYENDA', 'f: FALTA, J: JUSTIFICADO, F-1: FUGA-HORA, C-1: COMPORTAMIENTO-HORA, FR: FERIADO'],
  ];
}

export async function tablaAExcel(t: TablaReporte, archivo: string) {
  const { utils, writeFile } = await import('xlsx');
  const hoja = utils.aoa_to_sheet([
    ['COLEGIO DE BACHILLERATO 6 DE AGOSTO'], [t.titulo], ...t.lineas.map((l) => [l]), [],
    t.columnas.map((c) => c.titulo), ...t.filas, ...(t.total ? [t.total] : []),
  ]);
  hoja['!cols'] = t.columnas.map((c) => ({ wch: c.ancho ?? 14 }));
  const libro = utils.book_new();
  utils.book_append_sheet(libro, hoja, 'Reporte');
  writeFile(libro, `${archivo}.xlsx`);
}
