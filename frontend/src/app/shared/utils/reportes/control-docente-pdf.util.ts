import { ANCHOS_CONTROL, COLUMNAS_CONTROL, HojaControl, INSTITUCION, TITULO_CONTROL, datosDeHoja } from './control-docente.util';
import { marcaDeAgua } from './imagen.util';

const AZUL: [number, number, number] = [0, 112, 192];

/** Control docente listo para imprimir: una página A4 por curso y día. */
export async function controlAPdf(hojas: HojaControl[], archivo: string) {
  const [{ jsPDF }, { autoTable }, marca] = await Promise.all([import('jspdf'), import('jspdf-autotable'), marcaDeAgua()]);
  const pdf = new jsPDF({ orientation: 'landscape', format: 'a4' });
  const ancho = pdf.internal.pageSize.getWidth();
  const alto = pdf.internal.pageSize.getHeight();
  const margen = 8;
  const util = ancho - margen * 2;
  const total = ANCHOS_CONTROL.reduce((a, b) => a + b);

  hojas.forEach((h, i) => {
    if (i) pdf.addPage();
    pdf.setTextColor(0, 32, 96).setFont('times', 'bold').setFontSize(22).text(INSTITUCION, ancho / 2, 16, { align: 'center' });
    pdf.setTextColor(192, 0, 0).setFont('helvetica', 'bold').setFontSize(12.5).text(TITULO_CONTROL, ancho / 2, 23, { align: 'center' });

    pdf.setFontSize(11).setTextColor(0, 0, 0);
    const datos = datosDeHoja(h).map(([k, v]) => [k + '  ', v]);
    // Se reparten a lo ancho con el mismo espacio entre ellos
    const espacio = (util - datos.reduce((s, t) => s + pdf.getTextWidth(t.join('')), 0)) / (datos.length - 1);
    let x = margen;
    for (const [rotulo, valor] of datos) {
      pdf.setTextColor(0, 0, 0).text(rotulo, x, 31);
      x += pdf.getTextWidth(rotulo);
      pdf.setTextColor(...AZUL).text(valor, x, 31);
      x += pdf.getTextWidth(valor) + espacio;
    }

    const inicio = 34;
    const fin = alto - 34;
    const cabecera = 7;
    const altoFila = (fin - inicio - cabecera) / Math.max(1, h.filas.length);
    if (marca) pdf.addImage(marca, 'PNG', ancho / 2 - 44, inicio + 14, 88, 110, 'marca');
    autoTable(pdf, {
      theme: 'grid',
      startY: inicio,
      margin: { left: margen, right: margen, bottom: 0 },
      head: [COLUMNAS_CONTROL],
      body: h.filas.map((f) => [f.hora, f.materia, '', '', '', '', '']),
      styles: { font: 'helvetica', fontSize: 9, textColor: 0, lineColor: [80, 80, 80], lineWidth: 0.2, fillColor: false, valign: 'middle', cellPadding: 1 },
      headStyles: { textColor: AZUL, fontStyle: 'bold', halign: 'center', minCellHeight: cabecera, fontSize: 9 },
      bodyStyles: { minCellHeight: altoFila },
      columnStyles: Object.fromEntries(ANCHOS_CONTROL.map((w, c) => [c, {
        cellWidth: (w / total) * util, halign: 'center', fontStyle: c < 2 ? 'bold' : 'normal', ...(c === 0 && { textColor: AZUL }),
      }])),
    });
    pdf.setFont('helvetica', 'bold').setFontSize(10).setTextColor(0, 0, 0).text('OBSERVACIONES DEL INSPECTOR:', margen, fin + 7);
    pdf.setDrawColor(80, 80, 80).setLineWidth(0.2);
    for (const y of [fin + 15, fin + 23]) pdf.line(margen, y, ancho - margen, y);
  });
  pdf.save(`${archivo}.pdf`);
}
