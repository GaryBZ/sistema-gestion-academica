import type { WorkBook } from 'xlsx';
import { CursoImportado, Marca, Periodo } from '../../core/models';
import { aTexto, esFinDeSemana } from './fecha.util';

/** Hoja del Excel "Control de inasistencias" ya interpretada. */
export interface HojaLeida {
  hoja: string;
  /** null si no se reconoció el curso: la hoja no se puede importar. */
  curso: CursoImportado | null;
  problemas: string[];
}

const MESES = ['ENERO', 'FEBRERO', 'MARZO', 'ABRIL', 'MAYO', 'JUNIO', 'JULIO', 'AGOSTO', 'SEPTIEMBRE', 'OCTUBRE', 'NOVIEMBRE', 'DICIEMBRE'];
const GRADOS: Record<string, string> = { OCTAVO: '8vo', NOVENO: '9no', DECIMO: '10mo' };

const limpiar = (v: unknown) =>
  String(v ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

export async function leerExcel(archivo: File, periodo: Periodo): Promise<HojaLeida[]> {
  // Se descarga solo al importar: es una librería pesada
  const { read, utils } = await import('xlsx');
  const libro: WorkBook = read(await archivo.arrayBuffer());
  return libro.SheetNames.map((hoja) =>
    leerHoja(hoja, utils.sheet_to_json<unknown[]>(libro.Sheets[hoja], { header: 1, defval: null, range: 0 }), periodo));
}

export function leerHoja(hoja: string, filas: unknown[][], periodo: Periodo): HojaLeida {
  const problemas: string[] = [];
  const sinCurso = (motivo: string): HojaLeida => ({ hoja, curso: null, problemas: [motivo] });

  const cabecera = filas.slice(0, 8).flat().filter((v) => v != null);
  const textoCurso = cabecera.map(limpiar).find((t) => t.startsWith('CURSO')) ?? limpiar(hoja);
  const curso = /(OCTAVO|NOVENO|DECIMO)\W+([A-Z])\b/.exec(textoCurso);
  if (!curso) return sinCurso('No se reconoció el curso (se espera, por ejemplo, "OCTAVO A")');

  const filaMeses = filas.slice(0, 8).findIndex((f) => f.some((v) => MESES.includes(limpiar(v))));
  if (filaMeses < 0) return sinCurso('No se encontró la fila de los meses');
  // La fila de fechas es la que más números de día tiene debajo de los meses
  const numeros = (f: unknown[]) => (f ?? []).filter((v, c) => c > 1 && esDia(v)).length;
  const filaFechas = [1, 2, 3].map((n) => filaMeses + n).reduce((a, b) => (numeros(filas[b]) > numeros(filas[a]) ? b : a));
  if (!numeros(filas[filaFechas])) return sinCurso('No se encontró la fila de las fechas');

  const fechas = fechasPorColumna(filas[filaMeses], filas[filaFechas], periodo, problemas);

  const estudiantes: CursoImportado['estudiantes'] = [];
  for (let f = filaFechas; f < filas.length; f++) {
    const fila = filas[f];
    const nombre = String(fila[1] ?? '').replace(/\s+/g, ' ').trim();
    if (!nombre || /APELLIDOS|FAVOR|COMUNICAR|TOTAL|LEYENDA/.test(limpiar(nombre))) continue;
    const marcas: CursoImportado['estudiantes'][number]['marcas'] = [];
    if (f === filaFechas) {
      problemas.push(`${nombre} está escrito en la fila del título: se carga sin sus faltas`);
    } else {
      for (const [columna, fecha] of fechas) {
        for (const codigo of limpiar(fila[columna]).split(/[,;/]/).map((c) => c.replace(/\s/g, ''))) {
          if (!codigo || codigo === 'FR') continue; // los feriados están en el calendario
          const marca = leerCodigo(codigo);
          if (marca) marcas.push({ ...marca, fecha });
          else problemas.push(`${nombre}, ${fecha}: no se reconoce "${codigo}"`);
        }
      }
    }
    estudiantes.push({ nombre, marcas });
  }
  if (!estudiantes.length) return sinCurso('No se encontraron estudiantes');

  const tutor = cabecera.map((v) => /^TUTOR\W*(?:\(?A\)?)?\s*:\s*(.+)/i.exec(String(v).trim())?.[1]).find(Boolean);
  return {
    hoja,
    curso: { grado: GRADOS[curso[1]], paralelo: curso[2], tutor: tutor?.replace(/\s+/g, ' ').trim() ?? null, estudiantes },
    problemas,
  };
}

/** Leyenda del Excel: f, J, F-hora, C-hora. */
export function leerCodigo(codigo: string): Marca | null {
  if (codigo === 'F') return { tipo: 'FALTA', hora: null, justificada: false };
  if (codigo === 'J') return { tipo: 'FALTA', hora: null, justificada: true };
  const conHora = /^([FC])-?([1-8])$/.exec(codigo);
  if (!conHora) return null;
  return { tipo: conHora[1] === 'F' ? 'FUGA' : 'COMPORTAMIENTO', hora: Number(conHora[2]), justificada: false };
}

const esDia = (v: unknown) => /^\d{1,2}$/.test(String(v ?? '').trim()) && Number(v) >= 1 && Number(v) <= 31;

function fechasPorColumna(meses: unknown[], dias: unknown[], periodo: Periodo, problemas: string[]): [number, string][] {
  const fechas: [number, string][] = [];
  let mes = -1;
  for (let c = 2; c < dias.length; c++) {
    // El mes vale hasta el siguiente título (SUMATORIA termina las fechas)
    if (limpiar(meses[c])) mes = MESES.indexOf(limpiar(meses[c]));
    if (mes < 0 || !esDia(dias[c])) continue;
    const dia = Number(dias[c]);
    const fecha = [periodo.fecha_inicio, periodo.fecha_fin]
      .map((f) => aTexto(new Date(Number(f.slice(0, 4)), mes, dia)))
      .find((f) => f >= periodo.fecha_inicio && f <= periodo.fecha_fin && Number(f.slice(8)) === dia);
    if (!fecha) problemas.push(`La fecha ${dia} de ${MESES[mes].toLowerCase()} no está en el periodo ${periodo.nombre}`);
    else if (esFinDeSemana(fecha)) problemas.push(`El ${dia} de ${MESES[mes].toLowerCase()} cae en fin de semana`);
    else fechas.push([c, fecha]);
  }
  return fechas;
}
