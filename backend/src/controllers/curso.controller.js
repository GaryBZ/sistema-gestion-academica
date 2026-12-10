const cursoModel = require('../models/curso.model');
const periodoModel = require('../models/periodo.model');
const usuarioModel = require('../models/usuario.model');
const HttpError = require('../utils/http-error');
const { z, texto, opcional, id: idSchema } = require('../utils/esquemas');

const campos = {
  nivel: z.enum(['EGB', 'BGU'], { error: 'El nivel debe ser EGB o BGU' }),
  grado: z.enum(['8vo', '9no', '10mo', '1ro', '2do', '3ro'], { error: 'Grado inválido' }),
  especialidad: z.enum(['GENERAL', 'CIENCIAS', 'TECNICO'], { error: 'Especialidad inválida' }),
  figura_profesional: opcional('Figura profesional', 80),
  paralelo: texto('Paralelo', 2).toUpperCase().regex(/^[A-Z]{1,2}$/, 'El paralelo debe ser una letra'),
  tutor_id: idSchema.nullish().transform((v) => v ?? null),
};
// La figura profesional solo existe en Bachillerato Técnico
const limpiar = (c) => ({ ...c, figura_profesional: c.especialidad === 'TECNICO' ? c.figura_profesional : null });

const crearSchema = z.object({ periodo_id: idSchema, ...campos }).transform(limpiar);
const editarSchema = z.object(campos).transform(limpiar);
const estadoSchema = z.object({ activo: z.boolean({ error: 'Indica si está activo' }) });

async function validarTutor(tutorId, tutorActual) {
  // Si no cambia, se acepta aunque ya no esté activo: no debe impedir editar lo demás
  if (tutorId === null || tutorId === tutorActual) return;
  const tutor = await usuarioModel.buscarConClave('id', tutorId);
  if (!tutor || !tutor.activo || tutor.rol !== 'DOCENTE') {
    throw new HttpError(400, 'El tutor debe ser un docente activo');
  }
}

async function buscar(id) {
  const curso = await cursoModel.buscar(id);
  if (!curso) throw new HttpError(404, 'Curso no encontrado');
  return curso;
}

async function listar(req, res) {
  const periodoId = req.query.periodo_id
    ? idSchema.parse(req.query.periodo_id)
    : (await periodoModel.buscarActivo())?.id;
  res.json(periodoId ? await cursoModel.listar(periodoId) : []);
}

async function crear(req, res) {
  const datos = crearSchema.parse(req.body ?? {});
  await validarTutor(datos.tutor_id);
  res.status(201).json(await cursoModel.crear(datos));
}

async function actualizar(req, res) {
  const curso = await buscar(idSchema.parse(req.params.id));
  const datos = editarSchema.parse(req.body ?? {});
  await validarTutor(datos.tutor_id, curso.tutor_id);
  res.json(await cursoModel.actualizar(curso.id, datos));
}

async function cambiarEstado(req, res) {
  const { id } = await buscar(idSchema.parse(req.params.id));
  const { activo } = estadoSchema.parse(req.body ?? {});
  res.json(await cursoModel.cambiarEstado(id, activo));
}

module.exports = { listar, crear, actualizar, cambiarEstado };
