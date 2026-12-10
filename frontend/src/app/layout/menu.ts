import { Rol } from '../core/models';
import { NombreIcono } from '../shared/components/icono/icono';

export interface OpcionMenu {
  texto: string;
  ruta: string;
  icono: NombreIcono;
}

export interface GrupoMenu {
  /** Vacío: las opciones van sin título. */
  titulo: string;
  opciones: OpcionMenu[];
}

/** Menú por rol, en categorías. Se agrega aquí cada módulo conforme se construye. */
export const MENU: Record<Rol, GrupoMenu[]> = {
  ADMIN: [
    { titulo: '', opciones: [{ texto: 'Inicio', ruta: '/admin', icono: 'inicio' }] },
    {
      titulo: 'Control diario',
      opciones: [
        { texto: 'Asistencia', ruta: '/asistencia', icono: 'asistencia' },
        { texto: 'Seguimiento', ruta: '/tutoria', icono: 'alerta' },
        { texto: 'Reportes', ruta: '/reportes', icono: 'reporte' },
      ],
    },
    {
      titulo: 'Comunidad',
      opciones: [
        { texto: 'Estudiantes', ruta: '/estudiantes', icono: 'tutor' },
        { texto: 'Personal', ruta: '/admin/personal', icono: 'personal' },
      ],
    },
    {
      titulo: 'Año lectivo',
      opciones: [
        { texto: 'Cursos', ruta: '/admin/cursos', icono: 'cursos' },
        { texto: 'Horarios', ruta: '/admin/horarios', icono: 'horario' },
        { texto: 'Calendario', ruta: '/admin/calendario', icono: 'calendario' },
        { texto: 'Periodos', ruta: '/admin/periodos', icono: 'periodo' },
      ],
    },
  ],
  DOCENTE: [
    { titulo: '', opciones: [{ texto: 'Inicio', ruta: '/docente', icono: 'inicio' }] },
    {
      titulo: 'Mis clases',
      opciones: [
        { texto: 'Asistencia', ruta: '/asistencia', icono: 'asistencia' },
        { texto: 'Mi horario', ruta: '/mi-horario', icono: 'horario' },
        { texto: 'Estudiantes', ruta: '/estudiantes', icono: 'tutor' },
      ],
    },
    { titulo: 'Tutoría', opciones: [{ texto: 'Mi tutoría', ruta: '/tutoria', icono: 'alerta' }] },
  ],
  ESTUDIANTE: [],
};
