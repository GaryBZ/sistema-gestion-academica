const asistenciaModel = require('../models/asistencia.model');
const estudianteModel = require('../models/estudiante.model');
const HttpError = require('../utils/http-error');
const { cursosDe, exigirCurso, veDatosPersonales } = require('../utils/acceso');
const { z, fecha: fechaSchema, id: idSchema, marca } = require('../utils/esquemas');

const registroSchema = z.object({ matricula_id: idSchema, fecha: fechaSchema, activa: z.boolean(), marca })
  .transform(({ marca: m, ...resto }) => ({ ...resto, ...m }));
const listaSchema = z.object({ curso_id: idSchema, fecha: fechaSchema });

/** Los docentes registran solo el día de hoy; los anteriores los corrige Inspección. */
async function exigirDia(usuario, cursoId, fecha) {
  const dia = await asistenciaModel.dia(cursoId, fecha);
  if (dia.dias_desde_hoy > 0) throw new HttpError(400, 'No se puede registrar una fecha futura');
  if (!['LABORABLE', 'EXAMENES'].includes(dia.estado)) throw new HttpError(400, 'Ese día no hay clases');
  if (usuario.rol !== 'ADMIN' && dia.dias_desde_hoy < 0) {
    throw new HttpError(403, 'Solo Inspección puede cambiar días anteriores');
  }
}

async function cursos(req, res) {
  res.json(await cursosDe(req.usuario));
}

async function obtener(req, res) {
  const curso = await exigirCurso(req.usuario, idSchema.parse(req.query.curso_id));
  const [estudiantes, novedades] = await Promise.all([
    asistenciaModel.estudiantes(curso.id),
    asistenciaModel.novedades(curso.id),
  ]);
  res.json({ estudiantes, novedades });
}

async function registrar(req, res) {
  const registro = registroSchema.parse(req.body ?? {});
  const matricula = await estudianteModel.buscar(registro.matricula_id);
  if (!matricula || matricula.estado !== 'MATRICULADO') throw new HttpError(404, 'Estudiante no encontrado');
  await exigirCurso(req.usuario, matricula.curso_id);
  await exigirDia(req.usuario, matricula.curso_id, registro.fecha);
  if (registro.justificada && req.usuario.rol !== 'ADMIN') throw new HttpError(403, 'Solo Inspección puede justificar faltas');
  await asistenciaModel.marcar(registro, req.usuario);
  res.status(204).end();
}

async function confirmarLista(req, res) {
  const { curso_id, fecha } = listaSchema.parse(req.body ?? {});
  await exigirCurso(req.usuario, curso_id);
  await exigirDia(req.usuario, curso_id, fecha);
  await asistenciaModel.confirmarLista(curso_id, fecha, req.usuario.id);
  res.status(204).end();
}

async function control(req, res) {
  const fecha = fechaSchema.parse(req.query.fecha);
  const permitidos = await cursosDe(req.usuario);
  const datos = await asistenciaModel.control(permitidos.map((c) => c.id), fecha);
  const visibles = new Set(permitidos.filter((c) => veDatosPersonales(req.usuario, c)).map((c) => c.id));
  for (const r of datos.registros) if (!visibles.has(r.curso_id)) r.representante_telefono = null;
  res.json(datos);
}

module.exports = { cursos, obtener, registrar, confirmarLista, control };
