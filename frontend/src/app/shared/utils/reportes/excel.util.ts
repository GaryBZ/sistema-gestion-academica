import { aFecha } from '../fecha.util';
import { Cuadro, mesDe, nombreCurso } from './cuadro.util';
import { descargarExcel as descargar } from './descargar.util';
import type { TablaReporte } from './pdf.util';

const AZUL = { argb: 'FF141C45' };
const LINEA = { style: 'thin', color: { argb: 'FFCDD5DF' } } as const;
const BORDE = { top: LINEA, bottom: LINEA, left: LINEA, right: LINEA };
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

/** Una pestaña por tabla, con el texto ajustado a la celda. */
export async function tablasAExcel(tablas: TablaReporte[], archivo: string) {
  const excel = await import('exceljs');
  const libro = new (excel.default ?? excel).Workbook();
  for (const t of tablas) {
    const ancho = (i: number) => t.columnas[i].ancho ?? 14;
    const encabezado = 4 + t.lineas.length;
    const hoja = libro.addWorksheet((t.pestana ?? 'Reporte').replace(/[[\]:*?/\\]/g, '').slice(0, 31), {
      views: [{ state: 'frozen', ySplit: encabezado }],
      pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    });
    hoja.columns = t.columnas.map((_, i) => ({ width: ancho(i) }));
    hoja.addRow(['COLEGIO DE BACHILLERATO 6 DE AGOSTO']).font = { bold: true, size: 13, color: AZUL };
    hoja.addRow([t.titulo]).font = { bold: true };
    t.lineas.forEach((l) => hoja.addRow([l]));
    hoja.addRow([]);

    const cuerpo = [t.columnas.map((c) => c.titulo), ...t.filas, ...(t.total ? [t.total] : [])];
    cuerpo.forEach((valores, n) => {
      const fila = hoja.addRow(valores);
      const titulo = n === 0;
      const negrita = titulo || (!!t.total && n === cuerpo.length - 1);
      valores.forEach((_, i) => {
        Object.assign(fila.getCell(i + 1), {
          border: BORDE,
          alignment: { horizontal: t.columnas[i].numero ? 'center' : 'left', vertical: 'middle', wrapText: true },
          font: { bold: negrita, ...(titulo && { color: { argb: 'FFFFFFFF' } }) },
          ...(titulo && { fill: { type: 'pattern', pattern: 'solid', fgColor: AZUL } }),
        });
      });
      // El alto se calcula aquí porque no todos los programas lo ajustan solos
      const renglones = valores.map((v, i) =>
        String(v).split('\n').reduce((suma, r) => suma + Math.max(1, Math.ceil(r.length / (ancho(i) - 1))), 0));
      fila.height = Math.max(...renglones) * 15 + 3;
    });
  }
  descargar(await libro.xlsx.writeBuffer(), archivo);
}
