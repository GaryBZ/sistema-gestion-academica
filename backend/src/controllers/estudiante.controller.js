const estudianteModel = require('../models/estudiante.model');
const incidenciaModel = require('../models/incidencia.model');
const importacionModel = require('../models/importacion.model');
const cursoModel = require('../models/curso.model');
const periodoModel = require('../models/periodo.model');
const HttpError = require('../utils/http-error');
const { cursosDe, exigirCurso, veDatosPersonales } = require('../utils/acceso');
const { z, texto, opcional, cedula, fecha, id: idSchema, marca } = require('../utils/esquemas');

const estudianteSchema = z.object({
  curso_id: idSchema,
  apellidos: texto('Apellidos', 100),
  nombres: texto('Nombres', 100),
  cedula: z.preprocess((v) => v || null, cedula.nullable()),
  representante_nombre: opcional('Representante', 150),
  representante_telefono: opcional('Teléfono', 20),
  estado: z.enum(['MATRICULADO', 'RETIRADO']).default('MATRICULADO'),
});

const importacionSchema = z.object({
  periodo_id: idSchema,
  cursos: z.array(z.object({
    grado: z.enum(['8vo', '9no', '10mo'], { error: 'Solo se pueden importar cursos de 8vo a 10mo' }),
    paralelo: z.string().regex(/^[A-Z]$/, 'Paralelo inválido'),
    tutor: opcional('Tutor', 150),
    estudiantes: z.array(z.object({
      nombre: texto('Nombre del estudiante', 200),
      marcas: z.array(marca.extend({ fecha })).max(400),
    })).max(100),
  })).min(1, 'Elige al menos un curso').max(50),
});

const sinDatosPersonales = (e) => ({ ...e, cedula: null, representante_nombre: null, representante_telefono: null });

async function buscarCurso(id) {
  const curso = await cursoModel.buscar(id);
  if (!curso) throw new HttpError(400, 'Elige un curso válido');
  return curso;
}

async function listar(req, res) {
  const estudiantes = await estudianteModel.listar(idSchema.parse(req.query.periodo_id));
  if (req.usuario.rol === 'ADMIN') return res.json(estudiantes);
  // Un docente solo ve a los estudiantes de sus cursos
  const cursos = new Map((await cursosDe(req.usuario)).map((c) => [c.id, c]));
  res.json(estudiantes
    .filter((e) => cursos.has(e.curso_id) && e.estado === 'MATRICULADO')
    .map((e) => (veDatosPersonales(req.usuario, cursos.get(e.curso_id)) ? e : sinDatosPersonales(e))));
}

async function ficha(req, res) {
  const datos = await estudianteModel.ficha(idSchema.parse(req.params.id));
  if (!datos) throw new HttpError(404, 'Estudiante no encontrado');
  const curso = await exigirCurso(req.usuario, datos.estudiante.curso_id);
  if (!veDatosPersonales(req.usuario, curso)) datos.estudiante = sinDatosPersonales(datos.estudiante);
  res.json({ ...datos, curso, incidencias: await incidenciaModel.porMatricula(datos.estudiante.matricula_id) });
}

async function crear(req, res) {
  const datos = estudianteSchema.parse(req.body ?? {});
  const matricula_id = await estudianteModel.matricular(datos, await buscarCurso(datos.curso_id));
  res.status(201).json({ matricula_id });
}

async function actualizar(req, res) {
  const matricula = await estudianteModel.buscar(idSchema.parse(req.params.id));
  if (!matricula) throw new HttpError(404, 'Estudiante no encontrado');
  const datos = estudianteSchema.parse(req.body ?? {});
  const curso = await buscarCurso(datos.curso_id);
  if (curso.periodo_id !== matricula.periodo_id) throw new HttpError(400, 'El curso es de otro periodo lectivo');
  await estudianteModel.actualizar(matricula, datos);
  res.status(204).end();
}

async function importar(req, res) {
  const datos = importacionSchema.parse(req.body ?? {});
  if (!(await periodoModel.buscar(datos.periodo_id))) throw new HttpError(404, 'Periodo no encontrado');
  res.json(await importacionModel.importar(datos, req.usuario.id));
}

module.exports = { listar, ficha, crear, actualizar, importar };
