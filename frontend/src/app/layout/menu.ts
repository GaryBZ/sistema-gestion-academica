import { Rol } from '../core/models';
import { NombreIcono } from '../shared/components/icono/icono';

export interface OpcionMenu {
  texto: string;
  ruta: string;
  icono: NombreIcono;
}

/** Opciones del menú por rol. Se agrega aquí cada módulo conforme se construye. */
export const MENU: Record<Rol, OpcionMenu[]> = {
  ADMIN: [
    { texto: 'Inicio', ruta: '/admin', icono: 'inicio' },
    { texto: 'Asistencia', ruta: '/asistencia', icono: 'asistencia' },
    { texto: 'Estudiantes', ruta: '/estudiantes', icono: 'tutor' },
    { texto: 'Seguimiento', ruta: '/tutoria', icono: 'alerta' },
    { texto: 'Cursos', ruta: '/admin/cursos', icono: 'cursos' },
    { texto: 'Horarios', ruta: '/admin/horarios', icono: 'horario' },
    { texto: 'Personal', ruta: '/admin/personal', icono: 'personal' },
    { texto: 'Calendario', ruta: '/admin/calendario', icono: 'calendario' },
    { texto: 'Periodos', ruta: '/admin/periodos', icono: 'periodo' },
  ],
  DOCENTE: [
    { texto: 'Inicio', ruta: '/docente', icono: 'inicio' },
    { texto: 'Asistencia', ruta: '/asistencia', icono: 'asistencia' },
    { texto: 'Mi horario', ruta: '/mi-horario', icono: 'horario' },
    { texto: 'Estudiantes', ruta: '/estudiantes', icono: 'tutor' },
    { texto: 'Mi tutoría', ruta: '/tutoria', icono: 'alerta' },
  ],
  ESTUDIANTE: [],
};
