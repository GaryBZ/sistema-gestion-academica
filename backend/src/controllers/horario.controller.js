const horarioModel = require('../models/horario.model');
const cursoModel = require('../models/curso.model');
const usuarioModel = require('../models/usuario.model');
const HttpError = require('../utils/http-error');
const { z, texto, id: idSchema } = require('../utils/esquemas');

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Escribe la hora completa');

const claseSchema = z.object({
  curso_id: idSchema,
  dia_semana: z.int().min(1).max(5),
  horas: z.array(z.int().min(1).max(8)).min(1, 'Elige la hora').max(8).transform((h) => [...new Set(h)]),
  asignatura_id: idSchema,
  docente_id: idSchema,
});

const importarSchema = z.object({
  clases: z.array(z.object({
    curso_id: idSchema,
    dia_semana: z.int().min(1).max(5),
    hora: z.int().min(1).max(8),
    asignatura: texto('Materia', 100),
    docente_id: idSchema,
  })).min(1, 'No hay clases para cargar').max(3000)
    .refine((l) => new Set(l.map((c) => `${c.curso_id}|${c.dia_semana}|${c.hora}`)).size === l.length,
      'Hay dos clases en la misma hora de un curso'),
});

const horasSchema = z.object({
  nivel: z.enum(['EGB', 'BGU']),
  horas: z.array(z.object({ hora_inicio: hora, hora_fin: hora })).min(1, 'Agrega al menos una hora').max(8, 'Máximo 8 horas'),
}).superRefine(({ horas }, ctx) => {
  horas.forEach((h, i) => {
    if (h.hora_fin <= h.hora_inicio) {
      ctx.addIssue({ code: 'custom', message: `La hora ${i + 1} debe terminar después de empezar` });
    } else if (i && h.hora_inicio < horas[i - 1].hora_fin) {
      ctx.addIssue({ code: 'custom', message: `La hora ${i + 1} empieza antes de que termine la anterior` });
    }
  });
});

async function horas(req, res) {
  res.json(await horarioModel.horas());
}

async function listar(req, res) {
  res.json(await horarioModel.listar(req.usuario.rol === 'ADMIN' ? null : req.usuario.id));
}

async function asignar(req, res) {
  const clase = claseSchema.parse(req.body ?? {});
  const [curso, docente] = await Promise.all([
    cursoModel.buscar(clase.curso_id),
    usuarioModel.buscarConClave('id', clase.docente_id),
  ]);
  if (!curso) throw new HttpError(404, 'Curso no encontrado');
  if (docente?.rol !== 'DOCENTE' || !docente.activo) throw new HttpError(400, 'Elige un docente activo');
  await horarioModel.asignar(clase);
  res.status(204).end();
}

async function importar(req, res) {
  const { clases } = importarSchema.parse(req.body ?? {});
  await horarioModel.importar(clases);
  res.status(204).end();
}

async function quitar(req, res) {
  await horarioModel.quitar(idSchema.parse(req.params.id));
  res.status(204).end();
}

async function guardarHoras(req, res) {
  const { nivel, horas: lista } = horasSchema.parse(req.body ?? {});
  await horarioModel.guardarHoras(nivel, lista);
  res.json(await horarioModel.horas());
}

module.exports = { horas, listar, asignar, importar, quitar, guardarHoras };
