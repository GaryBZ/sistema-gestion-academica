import { formatDate } from '@angular/common';
import type { jsPDF } from 'jspdf';
import type { CellHookData, UserOptions } from 'jspdf-autotable';
import { Conteos, FichaEstudiante } from '../../../core/models';
import { aFecha, hoy, nombreTrimestre } from '../fecha.util';
import { Suceso } from '../novedad.util';
import { Cuadro, mesDe, nombreCurso, sumarCeldas } from './cuadro.util';

export interface TablaReporte {
  titulo: string;
  lineas: string[];
  columnas: { titulo: string; numero?: boolean; ancho?: number }[];
  filas: (string | number)[][];
  total?: (string | number)[];
}

type Color = [number, number, number];
const TINTA: Color = [20, 26, 38];
const GRIS: Color = [103, 114, 133];
const AZUL: Color = [20, 28, 69];
const LINEA: Color = [205, 213, 223];
/** Texto y fondo según la leyenda. */
const COLORES: Record<string, [Color, Color]> = {
  f: [[198, 40, 40], [253, 236, 236]],
  J: [[21, 128, 61], [232, 246, 236]],
  F: [[180, 83, 9], [253, 243, 227]],
  C: [[75, 85, 99], [227, 230, 235]],
  R: [[103, 114, 133], [238, 242, 247]],
};
const MARGEN = 10;
const fechaLarga = (f: string) => formatDate(f, "d 'de' MMMM 'de' y", 'es-EC');

/** Documento con encabezado en cada página y numeración al final. */
class Documento {
  private constructor(
    readonly pdf: jsPDF,
    private readonly autoTable: (d: jsPDF, o: UserOptions) => void,
    private readonly logo: string | null,
  ) {}

  static async crear(horizontal: boolean): Promise<Documento> {
    // Se descargan solo al generar un reporte: son librerías pesadas
    const [{ jsPDF }, { autoTable }, logo] = await Promise.all([import('jspdf'), import('jspdf-autotable'), cargarLogo()]);
    return new Documento(new jsPDF({ orientation: horizontal ? 'landscape' : 'portrait', format: 'a4' }), autoTable, logo);
  }

  get ancho() {
    return this.pdf.internal.pageSize.getWidth();
  }
  get alto() {
    return this.pdf.internal.pageSize.getHeight();
  }

  texto(t: string, x: number, y: number, o: { tam?: number; negrita?: boolean; color?: Color; align?: 'left' | 'center' | 'right' } = {}) {
    this.pdf.setFont('helvetica', o.negrita ? 'bold' : 'normal').setFontSize(o.tam ?? 9).setTextColor(...(o.color ?? TINTA));
    this.pdf.text(t, x, y, { align: o.align ?? 'left' });
  }

  /** Devuelve la altura donde empieza el contenido. */
  encabezado(titulo: string, lineas: string[]): number {
    if (this.logo) this.pdf.addImage(this.logo, 'PNG', MARGEN, 8, 12, 15);
    const x = MARGEN + (this.logo ? 17 : 0);
    this.texto('Colegio de Bachillerato 6 de Agosto', x, 13, { tam: 12, negrita: true, color: AZUL });
    this.texto(titulo, x, 19, { tam: 10.5, negrita: true });
    lineas.forEach((l, i) => this.texto(l, x, 24 + i * 4.2, { color: GRIS }));
    return 24 + lineas.length * 4.2 + 1;
  }

  tabla(o: UserOptions) {
    this.autoTable(this.pdf, {
      theme: 'grid',
      margin: { left: MARGEN, right: MARGEN, bottom: 14 },
      styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.4, textColor: TINTA, lineColor: LINEA, lineWidth: 0.1 },
      headStyles: { fillColor: AZUL, textColor: 255, fontStyle: 'bold' },
      footStyles: { fillColor: [238, 242, 247], textColor: TINTA, fontStyle: 'bold' },
      showFoot: 'lastPage',
      rowPageBreak: 'avoid',
      ...o,
    });
    return (this.pdf as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY;
  }

  firmas(nombres: [string, string][], y: number) {
    let base = y + 20;
    if (base + 9 > this.alto - 10) {
      this.pdf.addPage();
      base = 40;
    }
    const paso = (this.ancho - MARGEN * 2) / nombres.length;
    nombres.forEach(([cargo, nombre], i) => {
      const centro = MARGEN + paso * (i + 0.5);
      const medio = Math.min(28, paso / 2 - 5);
      this.pdf.setDrawColor(...GRIS).setLineWidth(0.2).line(centro - medio, base, centro + medio, base);
      this.texto(nombre || ' ', centro, base + 4, { tam: 8.5, align: 'center' });
      this.texto(cargo, centro, base + 8, { tam: 8.5, color: GRIS, align: 'center' });
    });
  }

  guardar(archivo: string) {
    const paginas = this.pdf.getNumberOfPages();
    for (let p = 1; p <= paginas; p++) {
      this.pdf.setPage(p);
      this.texto(`Emitido el ${fechaLarga(hoy())}`, MARGEN, this.alto - 6, { tam: 7.5, color: GRIS });
      this.texto(`Página ${p} de ${paginas}`, this.ancho - MARGEN, this.alto - 6, { tam: 7.5, color: GRIS, align: 'right' });
    }
    this.pdf.save(`${archivo}.pdf`);
  }
}

async function cargarLogo(): Promise<string | null> {
  try {
    const img = new Image();
    img.src = 'brand/isotipo.webp';
    await img.decode();
    const lienzo = document.createElement('canvas');
    lienzo.width = 160;
    lienzo.height = 200;
    lienzo.getContext('2d')!.drawImage(img, 0, 0, 160, 200);
    return lienzo.toDataURL('image/png');
  } catch {
    return null; // sin internet y sin caché: el reporte sale sin escudo
  }
}

function pintar(c: CellHookData) {
  const texto = String(c.cell.raw ?? '');
  const colores = COLORES[texto === 'FR' ? 'R' : texto[0]];
  if (colores) [c.cell.styles.textColor, c.cell.styles.fillColor] = colores;
}

/** Cuadro de asistencia: una página por mes y las firmas al final de cada curso. */
export async function cuadrosAPdf(cuadros: Cuadro[], archivo: string) {
  const d = await Documento.crear(true);
  let primera = true;
  for (const c of cuadros) {
    const meses = [...new Set(c.dias.filter((x) => x.fecha <= hoy()).map((x) => x.fecha.slice(0, 7)))];
    let fin = 0;
    for (const mes of meses) {
      if (!primera) d.pdf.addPage();
      primera = false;
      const columnas = c.dias.map((x, i) => ({ ...x, i })).filter((x) => x.fecha.startsWith(mes));
      const inicio = d.encabezado(`Cuadro de asistencia: ${nombreCurso(c.curso)}, ${mesDe(mes).toLowerCase()}`, [
        `Periodo ${c.periodo} · ${nombreTrimestre(c.trimestre.numero)} · Tutor: ${c.curso.tutor ?? 'sin asignar'}`,
      ]);
      const numeros = (t: Conteos) => [t.faltas, t.justificadas, t.fugas, t.comportamiento];
      const desde = 2 + columnas.length;
      const estilo: NonNullable<UserOptions['columnStyles']> = { 0: { cellWidth: 7, halign: 'center' }, 1: { cellWidth: 62, halign: 'left', overflow: 'ellipsize' } };
      for (let i = desde; i < desde + 8; i++) estilo[i] = { cellWidth: 8, fontStyle: 'bold' };
      fin = d.tabla({
        startY: inicio,
        head: [
          ['N.º', 'Apellidos y nombres', ...columnas.map((x) => 'DLMMJVS'[aFecha(x.fecha).getDay()] + '\n' + Number(x.fecha.slice(8))),
            ...['Mes\nf', 'Mes\nJ', 'Mes\nF', 'Mes\nC', 'Trim.\nf', 'Trim.\nJ', 'Trim.\nF', 'Trim.\nC']],
        ],
        body: c.filas.map((f, i) => [
          i + 1, f.nombre, ...columnas.map((x) => f.celdas[x.i].replaceAll(', ', '\n')),
          ...numeros(sumarCeldas(columnas.map((x) => f.celdas[x.i]))), ...numeros(f.totales),
        ]),
        styles: { font: 'helvetica', fontSize: 6.3, cellPadding: { vertical: 0.35, horizontal: 0.2 }, halign: 'center', valign: 'middle', textColor: TINTA, lineColor: LINEA, lineWidth: 0.1 },
        columnStyles: estilo,
        didParseCell: (x) => {
          if (x.column.index === 1) x.cell.styles.cellPadding = { vertical: 0.35, horizontal: 1 };
          if (x.section === 'body' && x.column.index > 1 && x.column.index < desde) pintar(x);
        },
      });
      d.texto('f: falta · J: justificado · F-1: fuga y hora · C-1: mal comportamiento y hora · FR: feriado', MARGEN, fin + 4, { tam: 7, color: GRIS });
    }
    if (meses.length) d.firmas([['Tutor(a)', c.curso.tutor ?? ''], ['Inspección', '']], fin);
  }
  d.guardar(archivo);
}

export async function tablaAPdf(t: TablaReporte, archivo: string) {
  const d = await Documento.crear(t.columnas.length > 7);
  const fin = d.tabla({
    startY: d.encabezado(t.titulo, t.lineas),
    head: [t.columnas.map((c) => ({ content: c.titulo, styles: { halign: c.numero ? 'right' : 'left' } }))],
    body: t.filas,
    foot: t.total ? [t.total.map((x, i) => ({ content: x, styles: { halign: t.columnas[i].numero ? 'right' : 'left' } }))] : undefined,
    columnStyles: Object.fromEntries(t.columnas.map((c, i) => [i, { halign: c.numero ? 'right' : 'left' }])),
  });
  d.firmas([['Inspección', ''], ['Rectorado', '']], fin);
  d.guardar(archivo);
}

/** Reporte individual para entregar al representante. */
export async function fichaAPdf(f: FichaEstudiante, periodo: string, trimestres: (Conteos & { numero: number; porcentaje: number })[], sucesos: Suceso[]) {
  const d = await Documento.crear(false);
  const e = f.estudiante;
  const nombre = `${e.apellidos} ${e.nombres}`;
  const y = d.encabezado('Reporte de asistencia y conducta', [
    `Estudiante: ${nombre}${e.cedula ? ` · Cédula ${e.cedula}` : ''}`,
    `Curso: ${f.curso.grado} ${f.curso.paralelo} · Tutor: ${f.curso.tutor ?? 'sin asignar'} · Periodo ${periodo}`,
    `Representante: ${[e.representante_nombre, e.representante_telefono].filter(Boolean).join(' · ') || 'sin registrar'}`,
  ]);
  const derecha = (n: number) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i + 1, { halign: 'right' as const }]));
  let fin = d.tabla({
    startY: y + 2,
    head: [['Trimestre', 'Faltas sin justificar', 'Justificadas', 'Fugas', 'Mal comportamiento', 'Del trimestre sin justificar']],
    body: trimestres.map((t) => [nombreTrimestre(t.numero), t.faltas, t.justificadas, t.fugas, t.comportamiento, `${t.porcentaje.toFixed(1)} %`]),
    columnStyles: derecha(5),
  });
  fin = d.tabla({
    startY: fin + 6,
    head: [['Fecha', 'Novedad', 'Detalle']],
    body: sucesos.length ? sucesos.map((s) => [formatDate(s.fecha, 'dd/MM/yyyy', 'es-EC'), s.texto, s.detalle]) : [[{ content: 'Sin novedades registradas', colSpan: 3 }]],
  });
  d.firmas([['Tutor(a)', f.curso.tutor ?? ''], ['Inspección', ''], ['Representante', e.representante_nombre ?? '']], fin);
  d.guardar(`Reporte ${nombre}`);
}
