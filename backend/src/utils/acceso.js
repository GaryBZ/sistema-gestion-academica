const cursoModel = require('../models/curso.model');
const periodoModel = require('../models/periodo.model');
const HttpError = require('./http-error');

/** Cursos activos del periodo que el usuario puede ver: todos, o los que dicta o tutora. */
async function cursosDe(usuario) {
  const periodo = await periodoModel.buscarActivo();
  if (!periodo) return [];
  const cursos = (await cursoModel.listar(periodo.id)).filter((c) => c.activo);
  if (usuario.rol === 'ADMIN') return cursos;
  const ids = new Set(await cursoModel.idsDeDocente(usuario.id));
  return cursos.filter((c) => ids.has(c.id));
}

/** Devuelve el curso o rechaza la petición si no le corresponde al usuario. */
async function exigirCurso(usuario, cursoId) {
  const curso = await cursoModel.buscar(cursoId);
  if (!curso) throw new HttpError(404, 'Curso no encontrado');
  if (usuario.rol !== 'ADMIN' && !(await cursoModel.idsDeDocente(usuario.id)).includes(curso.id)) {
    throw new HttpError(403, 'Este curso no está asignado a tu usuario');
  }
  return curso;
}

/** El representante y la cédula solo los ven Inspección y el tutor. */
const veDatosPersonales = (usuario, curso) => usuario.rol === 'ADMIN' || curso.tutor_id === usuario.id;

module.exports = { cursosDe, exigirCurso, veDatosPersonales };
