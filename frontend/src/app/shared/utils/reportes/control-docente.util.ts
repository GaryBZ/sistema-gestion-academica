import { Clase, Curso, HoraClase } from '../../../core/models';
import { NOMBRE_ESTADO, VistaCalendario } from '../calendario.util';
import { aFecha, aTexto, hoy } from '../fecha.util';
import { DIAS } from '../horario.util';
import { abreviar } from '../materia.util';
import { gradoEnLetras, mesDe } from './cuadro.util';

export const INSTITUCION = 'UNIDAD EDUCATIVA 6 DE AGOSTO';
export const TITULO_CONTROL = 'CONTROL DOCENTE Y AVANCES DE CONTENIDO CURRICULAR';
export const COLUMNAS_CONTROL = ['HRS', 'ASIGNATURAS', 'DESTREZA CON CRITERIO DE DESEMPEÑO', 'ACTIVIDAD (S)', 'RECURSOS', 'FIRMA', 'OBSERVACIÓN'];
/** Ancho de cada columna, en las proporciones del formato del colegio. */
export const ANCHOS_CONTROL = [33, 140, 273, 201, 145, 142, 124];

/** Datos del encabezado de una hoja: [rótulo, valor]. */
export const datosDeHoja = (h: HojaControl): [string, string][] => [
  ['GRADO/CURSO:', gradoEnLetras(h.curso)],
  ['PARALELO:', `"${h.curso.paralelo}"`],
  ['DÍA:', DIAS[aFecha(h.fecha).getDay() - 1].toUpperCase()],
  ['FECHA:', String(Number(h.fecha.slice(8)))],
  ['MES:', `${mesDe(h.fecha)} DE ${h.fecha.slice(0, 4)}`],
];

export interface DiaSemana {
  fecha: string;
  lectivo: boolean;
  /** Por qué no hay clases, o que hay exámenes. */
  motivo: string;
}

/** Una página: un curso en un día. */
export interface HojaControl {
  curso: Curso;
  fecha: string;
  filas: { hora: string; materia: string }[];
}

export function sumarDias(fecha: string, dias: number): string {
  const d = aFecha(fecha);
  d.setDate(d.getDate() + dias);
  return aTexto(d);
}

/** Lunes a viernes de la semana que empieza en esa fecha, según el calendario. */
export function diasDeSemana(lunes: string, vista: VistaCalendario): DiaSemana[] {
  return [0, 1, 2, 3, 4].map((n) => {
    const fecha = sumarDias(lunes, n);
    const estado = vista.estado(fecha);
    const normal = estado === 'LABORABLE';
    return { fecha, lectivo: vista.esLectivo(fecha), motivo: normal ? '' : vista.marca(fecha)?.descripcion || NOMBRE_ESTADO[estado] };
  });
}

/** Lunes de la semana por preparar: esta, o desde el viernes la siguiente. Salta las semanas sin clases. */
export function semanaPorPreparar(vista: VistaCalendario, desde = hoy()): string {
  const dia = (aFecha(desde).getDay() + 6) % 7;
  const primera = sumarDias(desde, (dia >= 4 ? 7 : 0) - dia);
  for (let lunes = primera; lunes <= vista.periodo.fecha_fin; lunes = sumarDias(lunes, 7)) {
    if (diasDeSemana(lunes, vista).some((d) => d.lectivo)) return lunes;
  }
  return primera;
}

const ordinal = (n: number) => n + ({ 1: 'ra', 2: 'da', 3: 'ra', 7: 'ma', 8: 'va' }[n] ?? 'ta');

/** "Pérez López Ana María" → "ANA P.", como en el formato. */
function docenteCorto(c: Clase): string {
  const nombre = c.docente_nombres.split(' ')[0];
  return [nombre, c.docente_apellidos[0] && c.docente_apellidos[0] + '.'].filter(Boolean).join(' ').toUpperCase();
}

export function armarHojas(cursos: Curso[], fechas: string[], horas: HoraClase[], clases: Clase[]): HojaControl[] {
  return cursos.flatMap((curso) => fechas.map((fecha) => ({
    curso,
    fecha,
    filas: horas.filter((h) => h.nivel === curso.nivel).map((h) => {
      const c = clases.find((x) => x.curso_id === curso.id && x.hora === h.numero && x.dia_semana === aFecha(fecha).getDay());
      return { hora: ordinal(h.numero), materia: c ? `${abreviar(c.asignatura)} - ${docenteCorto(c)}` : '' };
    }),
  })));
}

const MESES_TEXTO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** "14 de diciembre de 2026", "14 al 16 de diciembre de 2026" o "14, 16 y 18 de diciembre de 2026". */
export function rotuloFechas(fechas: string[]): string {
  const orden = [...fechas].sort();
  const dia = (f: string) => String(Number(f.slice(8)));
  const mes = (f: string) => `${MESES_TEXTO[Number(f.slice(5, 7)) - 1]} de ${f.slice(0, 4)}`;
  const seguidos = orden.every((f, i) => !i || sumarDias(orden[i - 1], 1) === f || (aFecha(f).getDay() === 1 && sumarDias(orden[i - 1], 3) === f));
  const ultimo = orden.at(-1)!;
  if (orden.length === 1) return `${dia(ultimo)} de ${mes(ultimo)}`;
  const inicio = mes(orden[0]) === mes(ultimo) ? dia(orden[0]) : `${dia(orden[0])} de ${mes(orden[0])}`;
  if (seguidos) return `${inicio} al ${dia(ultimo)} de ${mes(ultimo)}`;
  return orden.slice(0, -1).map(dia).join(', ') + ` y ${dia(ultimo)} de ${mes(ultimo)}`;
}
