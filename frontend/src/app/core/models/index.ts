// Mismos nombres que devuelve la API (snake_case de la base de datos)

export type Rol = 'ADMIN' | 'DOCENTE' | 'ESTUDIANTE';

export interface Titulo {
  nivel: string;
  titulo: string;
}

export interface UsuarioDatos {
  cedula: string;
  nombres: string;
  apellidos: string;
  correo: string | null;
  telefono: string | null;
  rol: Rol;
  cargo: string | null;
  titulos: Titulo[];
}

export interface Usuario extends UsuarioDatos {
  id: number;
  foto_url: string | null;
  debe_cambiar_clave: boolean;
  activo: boolean;
}

export interface Sesion {
  token: string;
  usuario: Usuario;
}

export interface Trimestre {
  numero: number;
  fecha_inicio: string;
  fecha_fin: string;
}

export interface PeriodoDatos {
  nombre: string;
  fecha_inicio: string;
  fecha_fin: string;
  trimestres: Trimestre[];
}

export interface Periodo extends PeriodoDatos {
  id: number;
  estado: 'PLANIFICADO' | 'ACTIVO' | 'CERRADO';
}

export type Nivel = 'EGB' | 'BGU';
export type Especialidad = 'GENERAL' | 'CIENCIAS' | 'TECNICO';

export interface CursoDatos {
  nivel: Nivel;
  grado: string;
  especialidad: Especialidad;
  figura_profesional: string | null;
  paralelo: string;
  tutor_id: number | null;
}

export interface Curso extends CursoDatos {
  id: number;
  periodo_id: number;
  tutor: string | null;
  total_estudiantes: number;
  activo: boolean;
}

/** Lo que se guarda en la base: solo los días especiales. */
export type EstadoMarcado = 'LABORABLE' | 'FERIADO' | 'SUSPENSION' | 'EXAMENES';
/** Estado con el que se pinta un día, marcado o no. */
export type EstadoDia = EstadoMarcado | 'FIN_DE_SEMANA' | 'NO_LECTIVO';

export interface DiaMarcado {
  fecha: string;
  estado: EstadoMarcado;
  descripcion: string | null;
}

export interface Calendario {
  dias: DiaMarcado[];
  /** Faltas, fugas y comportamientos registrados por día. */
  registros: { fecha: string; total: number }[];
}

export interface MarcaCalendario {
  periodo_id: number;
  desde: string;
  hasta: string;
  /** NORMAL quita la marca. */
  estado: EstadoMarcado | 'NORMAL';
  descripcion: string | null;
}

export type TipoNovedad = 'FALTA' | 'FUGA' | 'COMPORTAMIENTO';

/** Falta (todo el día, sin hora), o fuga / comportamiento con su hora de clase. */
export interface Marca {
  tipo: TipoNovedad;
  hora: number | null;
  justificada: boolean;
}

export interface Novedad extends Marca {
  matricula_id: number;
  fecha: string;
}

export interface EstudianteLista {
  matricula_id: number;
  apellidos: string;
  nombres: string;
}

export interface AsistenciaCurso {
  estudiantes: EstudianteLista[];
  novedades: Novedad[];
}

export interface EstudianteDatos {
  curso_id: number;
  apellidos: string;
  nombres: string;
  cedula: string | null;
  representante_nombre: string | null;
  representante_telefono: string | null;
  estado: 'MATRICULADO' | 'RETIRADO';
}

export interface Estudiante extends EstudianteDatos {
  matricula_id: number;
}

/** Un curso leído del Excel. */
export interface CursoImportado {
  grado: string;
  paralelo: string;
  tutor: string | null;
  estudiantes: { nombre: string; marcas: (Marca & { fecha: string })[] }[];
}

export interface ResultadoImportacion {
  cursos: number;
  estudiantes: number;
  novedades: number;
  avisos: string[];
}

/** Lo ocurrido en todos los cursos visibles en una fecha. */
export interface ControlDia {
  listas: { curso_id: number; usuario_id: number; usuario: string; creado_en: string }[];
  registros: (Marca &
    EstudianteLista & { curso_id: number; representante_telefono: string | null; registrado_por: string | null })[];
}

export type TipoIncidencia = 'ACADEMICA' | 'DISCIPLINARIA' | 'FUGA';

export interface Incidencia {
  id: number;
  matricula_id: number;
  tipo: TipoIncidencia;
  descripcion: string;
  fecha: string;
  reportado_por: number;
  autor: string;
}

export interface FichaEstudiante {
  estudiante: Estudiante;
  curso: Curso;
  novedades: (Novedad & { autor: string | null })[];
  incidencias: Incidencia[];
}

export interface Asignatura {
  id: number;
  nombre: string;
}

/** Materia que un docente dicta en un curso. */
export interface Asignacion {
  id: number;
  curso_id: number;
  asignatura_id: number;
  asignatura: string;
}

/** Hora de clase (1.ª, 2.ª…) y su hora del reloj, que depende del nivel. */
export interface HoraClase {
  nivel: Nivel;
  numero: number;
  hora_inicio: string;
  hora_fin: string;
}

/** Una hora del horario semanal. */
export interface Clase {
  id: number;
  curso_id: number;
  curso: string;
  nivel: Nivel;
  /** 1 = lunes … 5 = viernes. */
  dia_semana: number;
  hora: number;
  hora_inicio: string;
  hora_fin: string;
  asignatura_id: number;
  asignatura: string;
  docente_id: number;
  docente: string;
  docente_nombres: string;
  docente_apellidos: string;
}

export interface Conteos {
  /** Faltas sin justificar. */
  faltas: number;
  justificadas: number;
  fugas: number;
  comportamiento: number;
}

export interface ConteoCurso extends Conteos {
  curso_id: number;
  curso: string;
  tutor: string | null;
  estudiantes: number;
  /** Días en que el curso tiene novedades o la lista confirmada. */
  dias_registrados: number;
}

export interface ConteoEstudiante extends Conteos {
  matricula_id: number;
  apellidos: string;
  nombres: string;
  representante_nombre: string | null;
  representante_telefono: string | null;
  curso_id: number;
  curso: string;
}

/** Totales de todo el colegio entre dos fechas. */
export interface Estadisticas {
  dias: (Conteos & { fecha: string })[];
  horas: (Conteos & { hora: number })[];
  cursos: ConteoCurso[];
}
