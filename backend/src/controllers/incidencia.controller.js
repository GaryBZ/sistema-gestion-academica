const incidenciaModel = require('../models/incidencia.model');
const estudianteModel = require('../models/estudiante.model');
const HttpError = require('../utils/http-error');
const { exigirCurso } = require('../utils/acceso');
const { z, texto, id: idSchema } = require('../utils/esquemas');

const incidenciaSchema = z.object({
  matricula_id: idSchema,
  tipo: z.enum(['ACADEMICA', 'DISCIPLINARIA'], { error: 'Elige el tipo de observación' }),
  descripcion: texto('El detalle', 1000),
});

async function listar(req, res) {
  const curso = await exigirCurso(req.usuario, idSchema.parse(req.query.curso_id));
  res.json(await incidenciaModel.porCurso(curso.id));
}

async function crear(req, res) {
  const datos = incidenciaSchema.parse(req.body ?? {});
  const matricula = await estudianteModel.buscar(datos.matricula_id);
  if (!matricula) throw new HttpError(404, 'Estudiante no encontrado');
  await exigirCurso(req.usuario, matricula.curso_id);
  await incidenciaModel.crear(datos, req.usuario.id);
  res.status(204).end();
}

async function retirar(req, res) {
  const incidencia = await incidenciaModel.buscar(idSchema.parse(req.params.id));
  if (!incidencia) throw new HttpError(404, 'Observación no encontrada');
  if (req.usuario.rol !== 'ADMIN' && incidencia.reportado_por !== req.usuario.id) {
    throw new HttpError(403, 'Solo puedes quitar tus propias observaciones');
  }
  await incidenciaModel.retirar(incidencia.id);
  res.status(204).end();
}

module.exports = { listar, crear, retirar };
