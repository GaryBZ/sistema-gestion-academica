const asignacionModel = require('../models/asignacion.model');
const usuarioModel = require('../models/usuario.model');
const HttpError = require('../utils/http-error');
const { z, texto, id: idSchema } = require('../utils/esquemas');

const asignacionSchema = z.object({
  docente_id: idSchema,
  asignatura_id: idSchema,
  curso_ids: z.array(idSchema).min(1, 'Elige al menos un curso').max(50),
});

async function asignaturas(req, res) {
  res.json(await asignacionModel.asignaturas());
}

async function crearAsignatura(req, res) {
  const { nombre } = z.object({ nombre: texto('Nombre', 100) }).parse(req.body ?? {});
  res.status(201).json(await asignacionModel.crearAsignatura(nombre));
}

async function listar(req, res) {
  if (req.query.curso_id) return res.json(await asignacionModel.porCurso(idSchema.parse(req.query.curso_id)));
  res.json(await asignacionModel.porDocente(idSchema.parse(req.query.docente_id)));
}

async function crear(req, res) {
  const { docente_id, asignatura_id, curso_ids } = asignacionSchema.parse(req.body ?? {});
  const docente = await usuarioModel.buscarConClave('id', docente_id);
  if (docente?.rol !== 'DOCENTE' || !docente.activo) throw new HttpError(400, 'Elige un docente activo');
  const ocupadas = await asignacionModel.ocupadas(asignatura_id, curso_ids);
  if (ocupadas.length) throw new HttpError(409, `Esa materia ya está asignada en: ${ocupadas.join(', ')}`);
  await asignacionModel.crear(docente_id, asignatura_id, curso_ids);
  res.status(201).json(await asignacionModel.porDocente(docente_id));
}

async function eliminar(req, res) {
  await asignacionModel.eliminar(idSchema.parse(req.params.id));
  res.status(204).end();
}

module.exports = { asignaturas, crearAsignatura, listar, crear, eliminar };
