import { Curso, Especialidad } from '../../core/models';

export const ESPECIALIDADES: Record<Especialidad, string> = {
  GENERAL: 'General',
  CIENCIAS: 'Ciencias',
  TECNICO: 'Técnico',
};

/** Ej. 'EGB Superior · General' o 'Bachillerato · Técnico · Informática' */
export function descripcionCurso(c: Curso): string {
  return [c.nivel === 'EGB' ? 'EGB Superior' : 'Bachillerato', ESPECIALIDADES[c.especialidad], c.figura_profesional]
    .filter(Boolean)
    .join(' · ');
}
