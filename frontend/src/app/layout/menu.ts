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
    { texto: 'Cursos', ruta: '/admin/cursos', icono: 'cursos' },
    { texto: 'Personal', ruta: '/admin/personal', icono: 'personal' },
    { texto: 'Calendario', ruta: '/admin/calendario', icono: 'calendario' },
    { texto: 'Periodos', ruta: '/admin/periodos', icono: 'periodo' },
  ],
  DOCENTE: [
    { texto: 'Inicio', ruta: '/docente', icono: 'inicio' },
    { texto: 'Mi cuenta', ruta: '/mi-cuenta', icono: 'cuenta' },
  ],
  ESTUDIANTE: [],
};
