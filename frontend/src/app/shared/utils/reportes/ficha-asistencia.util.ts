import { EstudianteLista } from '../../../core/models';
import { aFecha } from '../fecha.util';
import { DIAS } from '../horario.util';
import { HojaControl, INSTITUCION } from './control-docente.util';
import { gradoEnLetras, mesDe } from './cuadro.util';
import { ESQUINA, HOJA, MARCAS, QR, codigoFicha, disposicion } from './ficha-geometria.util';

/**
 * Ficha para marcar a mano lo que ocurre en cada hora. Se imprime al reverso
 * del control docente y está pensada para leerse después con una foto:
 * cuadros en posiciones fijas, una marca negra en cada esquina y un código QR
 * con el curso, la fecha y el orden de los estudiantes.
 */
export async function fichasAPdf(hojas: HojaControl[], estudiantes: ReadonlyMap<number, EstudianteLista[]>, archivo: string) {
  const [{ jsPDF }, modulo] = await Promise.all([import('jspdf'), import('qrcode')]);
  const qr = (modulo as unknown as { default?: typeof modulo }).default ?? modulo;
  const pdf = new jsPDF({ format: 'a4' });

  for (const [i, h] of hojas.entries()) {
    if (i) pdf.addPage();
    const lista = estudiantes.get(h.curso.id) ?? [];
    const d = disposicion(lista.length, h.filas.length);
    const { x, celda, fila, inicio, encabezado } = d;

    pdf.setFillColor(0, 0, 0);
    const lejos = (largo: number) => largo - ESQUINA.borde - ESQUINA.lado;
    for (const [ex, ey] of [[ESQUINA.borde, ESQUINA.borde], [lejos(HOJA.ancho), ESQUINA.borde], [ESQUINA.borde, lejos(HOJA.alto)], [lejos(HOJA.ancho), lejos(HOJA.alto)]]) {
      pdf.rect(ex, ey, ESQUINA.lado, ESQUINA.lado, 'F');
    }

    const codigo = await qr.toDataURL(codigoFicha({ curso_id: h.curso.id, fecha: h.fecha, horas: h.filas.length }, lista),
      { errorCorrectionLevel: 'L', margin: 0, scale: 6 });
    pdf.addImage(codigo, 'PNG', QR.x, QR.y, QR.lado, QR.lado);

    pdf.setTextColor(0, 32, 96).setFont('times', 'bold').setFontSize(16).text(INSTITUCION, x, HOJA.margen + 7);
    pdf.setTextColor(192, 0, 0).setFont('helvetica', 'bold').setFontSize(11).text('FICHA DE ASISTENCIA Y CONDUCTA', x, HOJA.margen + 13);
    pdf.setFontSize(10).setTextColor(0, 0, 0);
    const datos: [string, string][] = [
      ['CURSO:', `${gradoEnLetras(h.curso)} "${h.curso.paralelo}"`],
      ['DÍA:', DIAS[aFecha(h.fecha).getDay() - 1].toUpperCase()],
      ['FECHA:', `${Number(h.fecha.slice(8))} DE ${mesDe(h.fecha)} DE ${h.fecha.slice(0, 4)}`],
    ];
    let cx = x;
    for (const [rotulo, valor] of datos) {
      pdf.setTextColor(0, 0, 0).text(rotulo, cx, HOJA.margen + 20);
      cx += pdf.getTextWidth(rotulo) + 1.5;
      pdf.setTextColor(0, 112, 192).text(valor, cx, HOJA.margen + 20);
      cx += pdf.getTextWidth(valor) + 7;
    }
    pdf.setFont('helvetica', 'normal').setFontSize(8).setTextColor(60, 60, 60);
    pdf.text(`Rellena por completo el cuadro que corresponda: ${MARCAS.map((m) => `${m.letra} = ${m.texto}`).join(' · ')}. Si asistió con normalidad, déjalo en blanco. No escribas cerca de los cuadros negros ni del código.`,
      x, HOJA.margen + 26, { maxWidth: d.util - 32 });

    // Columnas de horas alternadas en gris, como en la hoja del colegio
    const alto = encabezado + fila * lista.length;
    for (let n = 0; n < d.horas; n += 2) {
      pdf.setFillColor(232, 232, 232).rect(d.xHora(n), inicio, MARCAS.length * celda, alto, 'F');
    }
    pdf.setDrawColor(60, 60, 60).setLineWidth(0.2);
    pdf.setTextColor(0, 0, 0).setFont('helvetica', 'bold').setFontSize(7.5);
    pdf.rect(x, inicio, d.columnaNumero, encabezado).rect(x + d.columnaNumero, inicio, d.columnaNombre, encabezado);
    pdf.text('N.º', x + d.columnaNumero / 2, inicio + 5.5, { align: 'center' });
    pdf.text('APELLIDOS Y NOMBRES', x + d.columnaNumero + d.columnaNombre / 2, inicio + 5.5, { align: 'center' });
    h.filas.forEach((f, n) => {
      const ancho = MARCAS.length * celda;
      pdf.rect(d.xHora(n), inicio, ancho, encabezado / 2);
      pdf.setFont('helvetica', 'bold').setFontSize(7).text(`${f.hora} hora`, d.xHora(n) + ancho / 2, inicio + 3.2, { align: 'center' });
      MARCAS.forEach((m, k) => {
        pdf.rect(d.xHora(n) + k * celda, inicio + encabezado / 2, celda, encabezado / 2);
        pdf.setFontSize(6.5).text(m.letra, d.xHora(n) + (k + 0.5) * celda, inicio + encabezado - 1.3, { align: 'center' });
      });
    });

    lista.forEach((e, r) => {
      const y = inicio + encabezado + r * fila;
      pdf.rect(x, y, d.columnaNumero, fila).rect(x + d.columnaNumero, y, d.columnaNombre, fila);
      pdf.setFont('helvetica', 'normal').setFontSize(7).text(String(r + 1), x + d.columnaNumero / 2, y + fila / 2 + 1, { align: 'center' });
      const nombre = `${e.apellidos} ${e.nombres}`.toUpperCase();
      let tam = 7;
      while (tam > 5 && pdf.setFontSize(tam).getTextWidth(nombre) > d.columnaNombre - 2) tam -= 0.25;
      pdf.text(pdf.splitTextToSize(nombre, d.columnaNombre - 2)[0], x + d.columnaNumero + 1, y + fila / 2 + 1);
      for (let c = 0; c < d.horas * MARCAS.length; c++) pdf.rect(d.xHora(0) + c * celda, y, celda, fila);
    });
    // Línea gruesa entre horas, para no marcar en la columna vecina
    pdf.setLineWidth(0.5);
    for (let n = 0; n <= d.horas; n++) pdf.line(d.xHora(n), inicio, d.xHora(n), inicio + alto);
    if (!lista.length) pdf.setFontSize(9).text('Este curso no tiene estudiantes matriculados.', x, inicio + encabezado + 6);

    const yObs = HOJA.alto - HOJA.margen - d.observaciones + 4;
    // Termina 2 mm antes que el margen: así no toca los cuadros negros de abajo
    pdf.setLineWidth(0.3).rect(x, yObs, d.util, d.observaciones - 6);
    pdf.setFont('helvetica', 'bold').setFontSize(8.5).text('OBSERVACIONES', x + 2, yObs + 5);
    pdf.setLineWidth(0.15);
    for (let l = 1; l <= 4; l++) pdf.line(x + 2, yObs + 5 + l * 5.4, x + d.util - 2, yObs + 5 + l * 5.4);
  }
  pdf.save(`${archivo}.pdf`);
}
