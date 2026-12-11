import type { Anchor, Borders, Worksheet } from 'exceljs';
import { ANCHOS_CONTROL, COLUMNAS_CONTROL, HojaControl, INSTITUCION, TITULO_CONTROL, datosDeHoja } from './control-docente.util';
import { marcaDeAgua } from './imagen.util';

const LINEA = { style: 'thin', color: { argb: 'FF505050' } } as const;
const CUADRO: Partial<Borders> = { top: LINEA, bottom: LINEA, left: LINEA, right: LINEA };
const AZUL = { argb: 'FF0070C0' };
const CENTRO = { horizontal: 'center', vertical: 'middle', wrapText: true } as const;

/** Control docente editable: una pestaña por curso y, en cada una, una página por día. */
export async function controlAExcel(hojas: HojaControl[], archivo: string) {
  const [excel, marca] = await Promise.all([import('exceljs'), marcaDeAgua()]);
  const libro = new (excel.default ?? excel).Workbook();
  const fondo = marca ? libro.addImage({ base64: marca, extension: 'png' }) : null;

  for (const id of new Set(hojas.map((h) => h.curso.id))) {
    const delCurso = hojas.filter((h) => h.curso.id === id);
    const { grado, paralelo, figura_profesional } = delCurso[0].curso;
    const nombre = [grado, paralelo, figura_profesional].filter(Boolean).join(' ').toUpperCase();
    const hoja = libro.addWorksheet(nombre.replace(/[[\]:*?/\\]/g, '').slice(0, 31), {
      pageSetup: {
        paperSize: 9, orientation: 'landscape', scale: 92, horizontalCentered: true,
        margins: { left: 0.24, right: 0.24, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
      },
    });
    hoja.columns = ANCHOS_CONTROL.map((w) => ({ width: w / 7 }));
    let fila = 1;
    delCurso.forEach((h, i) => {
      if (i) hoja.getRow(fila - 1).addPageBreak();
      fila = escribir(hoja, h, fila, fondo);
    });
    hoja.pageSetup.printArea = `A1:G${fila - 1}`;
  }

  const datos = await libro.xlsx.writeBuffer();
  const url = URL.createObjectURL(new Blob([datos], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = `${archivo}.xlsx`;
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Devuelve la fila donde empieza la página siguiente. */
function escribir(hoja: Worksheet, h: HojaControl, desde: number, fondo: number | null): number {
  let n = desde;
  const titulo = (texto: string, alto: number, font: object, horizontal: 'center' | 'left' = 'center') => {
    hoja.mergeCells(n, 1, n, 7);
    const c = hoja.getCell(n, 1);
    c.value = texto;
    c.font = { name: 'Calibri', bold: true, ...font };
    c.alignment = { horizontal, vertical: 'middle' };
    hoja.getRow(n++).height = alto;
  };
  titulo(INSTITUCION, 27, { size: 22, color: { argb: 'FF002060' } });
  titulo(TITULO_CONTROL, 19, { size: 14, color: { argb: 'FFC00000' } });

  const negro = { name: 'Calibri', bold: true, size: 12 };
  titulo('', 20, negro);
  hoja.getCell(n - 1, 1).value = {
    richText: datosDeHoja(h).flatMap(([rotulo, valor], i) => [
      { text: (i ? ' '.repeat(15) : '') + rotulo + ' ', font: negro },
      { text: valor, font: { ...negro, color: AZUL } },
    ]),
  };

  COLUMNAS_CONTROL.forEach((t, i) => {
    const c = hoja.getCell(n, i + 1);
    Object.assign(c, { value: t, border: CUADRO, alignment: CENTRO, font: { name: 'Calibri', bold: true, size: 11, color: AZUL } });
  });
  hoja.getRow(n++).height = 18;

  const primera = n;
  // Con más horas (bachillerato), filas más bajas: siempre cabe en una página
  const alto = Math.min(69, 414 / Math.max(1, h.filas.length));
  for (const f of h.filas) {
    [f.hora, f.materia, null, null, null, null, null].forEach((valor, i) => {
      Object.assign(hoja.getCell(n, i + 1), { value: valor, border: CUADRO, alignment: CENTRO, font: { name: 'Calibri', size: 11, bold: i < 2, ...(i === 0 && { color: AZUL }) } });
    });
    hoja.getRow(n++).height = alto;
  }
  // Centrado: los desplazamientos van en EMU (9525 por píxel)
  if (fondo !== null) {
    const tl = { nativeCol: 2, nativeColOff: 173 * 9525, nativeRow: primera - 1, nativeRowOff: 40 * 9525 };
    hoja.addImage(fondo, { tl: tl as Anchor, ext: { width: 366, height: 457 } });
  }

  titulo('OBSERVACIONES DEL INSPECTOR:', 22, { size: 11 }, 'left');
  for (let i = 0; i < 2; i++) {
    for (let c = 1; c <= 7; c++) hoja.getCell(n, c).border = { bottom: LINEA };
    hoja.getRow(n++).height = 20;
  }
  hoja.getRow(n++).height = 8;
  return n;
}
