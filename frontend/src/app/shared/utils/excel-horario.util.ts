import { Curso, Usuario } from '../../core/models';
import { nombreCurso } from './reportes/cuadro.util';
import { sinTildes } from './texto.util';

/** Una hora de clase leída del Excel, con los textos tal como están escritos. */
export interface ClaseLeida {
  curso: Curso;
  dia: number;
  hora: number;
  materia: string;
  docente: string;
}

export interface HorarioLeido {
  clases: ClaseLeida[];
  avisos: string[];
}

const DIA = /D[IÍ]A:\s*(LUNES|MARTES|MI[EÉ]RCOLES|JUEVES|VIERNES)/i;
const INICIALES = ['lun', 'mar', 'mie', 'jue', 'vie'];
const compacto = (t: string) => sinTildes(t).replace(/[^a-z0-9]/g, '');

/** Lee el formato de control docente: una pestaña por curso, con un cuadro por día. */
export async function leerHorario(archivo: File, cursos: Curso[]): Promise<HorarioLeido> {
  const { read, utils } = await import('xlsx');
  const libro = read(await archivo.arrayBuffer());
  const porNombre = new Map(cursos.flatMap((c) => [
    [compacto([c.grado, c.paralelo, c.figura_profesional ?? ''].join('')), c],
    [compacto(nombreCurso(c)), c],
  ]));
  const avisos: string[] = [];
  const clases = new Map<string, ClaseLeida>();

  for (const hoja of libro.SheetNames) {
    const curso = porNombre.get(compacto(hoja));
    if (!curso) {
      avisos.push(`La pestaña "${hoja.trim()}" no corresponde a ningún curso registrado`);
      continue;
    }
    let dia = 0;
    for (const fila of utils.sheet_to_json<unknown[]>(libro.Sheets[hoja], { header: 1, defval: '' })) {
      const encabezado = DIA.exec(fila.join(' '));
      if (encabezado) dia = INICIALES.indexOf(sinTildes(encabezado[1]).slice(0, 3)) + 1;
      const hora = /^\s*([1-8])\s*(ra|da|ta|ma|va)\b/i.exec(String(fila[0]));
      const texto = String(fila[1] ?? '').replace(/\s+/g, ' ').trim();
      if (!dia || !hora || !texto) continue;
      const partes = /^(.+?)\s*[-–]\s*([^-–]+)$/.exec(texto);
      if (!partes) {
        avisos.push(`${hoja.trim()}: "${texto}" no tiene materia y docente separados por un guion`);
        continue;
      }
      const c = { curso, dia, hora: Number(hora[1]), materia: partes[1].trim(), docente: partes[2].trim() };
      clases.set([curso.id, dia, c.hora].join('|'), c);
    }
  }
  return { clases: [...clases.values()], avisos };
}

/** "ANA P." → el único docente que se llama Ana y cuyo apellido empieza con P. */
export function buscarDocente(texto: string, docentes: Usuario[]): Usuario | null {
  const [nombre, inicial = ''] = sinTildes(texto).replace(/\./g, '').split(' ');
  const hallados = docentes.filter((d) =>
    sinTildes(d.nombres).split(' ').includes(nombre) && sinTildes(d.apellidos).startsWith(inicial));
  return hallados.length === 1 ? hallados[0] : null;
}
