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
