import { EstudianteLista } from '../../../core/models';
import { aFecha } from '../fecha.util';
import { DIAS } from '../horario.util';
import { HojaControl, INSTITUCION } from './control-docente.util';
import { gradoEnLetras, mesDe } from './cuadro.util';

/**
 * Ficha para marcar a mano lo que ocurre en cada hora. Se imprime al reverso
 * del control docente y está pensada para leerse después con una foto:
 * cuadros en posiciones fijas, una marca negra en cada esquina y un código QR
 * con el curso, la fecha y el orden de los estudiantes.
 */
export const MARCAS = [
  { letra: 'a', texto: 'atraso' },
  { letra: 'f', texto: 'falta' },
  { letra: 'F', texto: 'fuga' },
  { letra: 'C', texto: 'mal comportamiento' },
];

/** Medidas en milímetros sobre una hoja A4 vertical. */
export const GEOMETRIA = {
  ancho: 210, alto: 297, margen: 10,
  /** Cuadros negros de las esquinas, para enderezar la foto. */
  esquina: 6,
  numero: 8, nombre: 62,
  alturaFila: 6, observaciones: 34,
};

/** Contenido del QR: versión, curso, fecha y matrículas en orden, en base 36. */
export const codigoFicha = (h: HojaControl, estudiantes: EstudianteLista[]) =>
  ['SGA1', h.curso.id, h.fecha, estudiantes.map((e) => e.matricula_id.toString(36)).join('.')].join('|');

export async function fichasAPdf(hojas: HojaControl[], estudiantes: ReadonlyMap<number, EstudianteLista[]>, archivo: string) {
  const [{ jsPDF }, modulo] = await Promise.all([import('jspdf'), import('qrcode')]);
  const qr = (modulo as unknown as { default?: typeof modulo }).default ?? modulo;
  const pdf = new jsPDF({ format: 'a4' });
  const g = GEOMETRIA;
  const util = g.ancho - g.margen * 2;

  for (const [i, h] of hojas.entries()) {
    if (i) pdf.addPage();
    const lista = estudiantes.get(h.curso.id) ?? [];

    pdf.setFillColor(0, 0, 0);
    for (const [x, y] of [[4, 4], [g.ancho - 4 - g.esquina, 4], [4, g.alto - 4 - g.esquina], [g.ancho - 4 - g.esquina, g.alto - 4 - g.esquina]]) {
      pdf.rect(x, y, g.esquina, g.esquina, 'F');
    }

    const codigo = await qr.toDataURL(codigoFicha(h, lista), { errorCorrectionLevel: 'M', margin: 0, scale: 6 });
    pdf.addImage(codigo, 'PNG', g.ancho - g.margen - 24, g.margen + 2, 24, 24);

    const x = g.margen;
    pdf.setTextColor(0, 32, 96).setFont('times', 'bold').setFontSize(16).text(INSTITUCION, x, g.margen + 7);
    pdf.setTextColor(192, 0, 0).setFont('helvetica', 'bold').setFontSize(11).text('FICHA DE ASISTENCIA Y CONDUCTA', x, g.margen + 13);
    pdf.setFontSize(10).setTextColor(0, 0, 0);
    const datos: [string, string][] = [
      ['CURSO:', `${gradoEnLetras(h.curso)} "${h.curso.paralelo}"`],
      ['DÍA:', DIAS[aFecha(h.fecha).getDay() - 1].toUpperCase()],
      ['FECHA:', `${Number(h.fecha.slice(8))} DE ${mesDe(h.fecha)} DE ${h.fecha.slice(0, 4)}`],
    ];
    let cx = x;
    for (const [rotulo, valor] of datos) {
      pdf.setTextColor(0, 0, 0).text(rotulo, cx, g.margen + 20);
      cx += pdf.getTextWidth(rotulo) + 1.5;
      pdf.setTextColor(0, 112, 192).text(valor, cx, g.margen + 20);
      cx += pdf.getTextWidth(valor) + 7;
    }
    pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(60, 60, 60);
    pdf.text(`Rellena por completo el cuadro que corresponda: ${MARCAS.map((m) => `${m.letra} = ${m.texto}`).join(' · ')}. Si asistió con normalidad, déjalo en blanco.`,
      x, g.margen + 26, { maxWidth: util - 28 });

    // Cuadrícula
    const horas = h.filas.length;
    const celda = (util - g.numero - g.nombre) / (horas * MARCAS.length);
    const inicio = g.margen + 32;
    const encabezado = 9;
    const disponible = g.alto - g.margen - g.observaciones - inicio - encabezado;
    const fila = Math.min(g.alturaFila, disponible / Math.max(lista.length, 1));
    const xHora = (n: number) => x + g.numero + g.nombre + n * MARCAS.length * celda;
    pdf.setDrawColor(60, 60, 60).setLineWidth(0.2);

    // Columnas de horas alternadas en gris, como en la hoja del colegio
    for (let n = 0; n < horas; n += 2) {
      pdf.setFillColor(232, 232, 232).rect(xHora(n), inicio, MARCAS.length * celda, encabezado + fila * lista.length, 'F');
    }
    pdf.setTextColor(0, 0, 0).setFont('helvetica', 'bold').setFontSize(7.5);
    pdf.rect(x, inicio, g.numero, encabezado).rect(x + g.numero, inicio, g.nombre, encabezado);
    pdf.text('N.º', x + g.numero / 2, inicio + 5.5, { align: 'center' });
    pdf.text('APELLIDOS Y NOMBRES', x + g.numero + g.nombre / 2, inicio + 5.5, { align: 'center' });
    h.filas.forEach((f, n) => {
      const ancho = MARCAS.length * celda;
      pdf.rect(xHora(n), inicio, ancho, encabezado / 2);
      pdf.setFont('helvetica', 'bold').setFontSize(7).text(`${f.hora} hora`, xHora(n) + ancho / 2, inicio + 3.2, { align: 'center' });
      MARCAS.forEach((m, k) => {
        pdf.rect(xHora(n) + k * celda, inicio + encabezado / 2, celda, encabezado / 2);
        pdf.setFontSize(6.5).text(m.letra, xHora(n) + (k + 0.5) * celda, inicio + encabezado - 1.3, { align: 'center' });
      });
    });

    lista.forEach((e, r) => {
      const y = inicio + encabezado + r * fila;
      pdf.rect(x, y, g.numero, fila).rect(x + g.numero, y, g.nombre, fila);
      pdf.setFont('helvetica', 'normal').setFontSize(7).text(String(r + 1), x + g.numero / 2, y + fila / 2 + 1, { align: 'center' });
      const nombre = `${e.apellidos} ${e.nombres}`.toUpperCase();
      let tam = 7;
      while (tam > 5 && pdf.setFontSize(tam).getTextWidth(nombre) > g.nombre - 2) tam -= 0.25;
      pdf.text(pdf.splitTextToSize(nombre, g.nombre - 2)[0], x + g.numero + 1, y + fila / 2 + 1);
      for (let c = 0; c < horas * MARCAS.length; c++) pdf.rect(xHora(0) + c * celda, y, celda, fila);
    });
    // Línea gruesa entre horas, para no marcar en la columna vecina
    pdf.setLineWidth(0.5);
    for (let n = 0; n <= horas; n++) pdf.line(xHora(n), inicio, xHora(n), inicio + encabezado + fila * lista.length);
    if (!lista.length) pdf.setFontSize(9).text('Este curso no tiene estudiantes matriculados.', x, inicio + encabezado + 6);

    const yObs = g.alto - g.margen - g.observaciones + 4;
    pdf.setLineWidth(0.3).rect(x, yObs, util, g.observaciones - 4);
    pdf.setFont('helvetica', 'bold').setFontSize(8.5).text('OBSERVACIONES', x + 2, yObs + 5);
    pdf.setLineWidth(0.15);
    for (let l = 1; l <= 4; l++) pdf.line(x + 2, yObs + 5 + l * 5.8, x + util - 2, yObs + 5 + l * 5.8);
  }
  pdf.save(`${archivo}.pdf`);
}
