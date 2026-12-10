const db = require('../config/db');

const SELECT = `
  SELECT i.id, i.matricula_id, i.tipo, i.descripcion, i.fecha, i.reportado_por,
         u.apellidos || ' ' || u.nombres AS autor
  FROM incidencias i
  JOIN matriculas m ON m.id = i.matricula_id
  JOIN usuarios u ON u.id = i.reportado_por
  WHERE i.activo`;

async function porCurso(cursoId) {
  const { rows } = await db.query(
    `${SELECT} AND m.curso_id = $1 AND m.estado = 'MATRICULADO' ORDER BY i.fecha DESC, i.id DESC`, [cursoId]);
  return rows;
}

async function porMatricula(matriculaId) {
  const { rows } = await db.query(`${SELECT} AND i.matricula_id = $1 ORDER BY i.fecha DESC, i.id DESC`, [matriculaId]);
  return rows;
}

async function buscar(id) {
  const { rows } = await db.query('SELECT * FROM incidencias WHERE id = $1 AND activo', [id]);
  return rows[0];
}

async function crear(i, usuarioId) {
  await db.query(
    `INSERT INTO incidencias (matricula_id, reportado_por, tipo, descripcion, fecha)
     VALUES ($1, $2, $3, $4, (now() AT TIME ZONE 'America/Guayaquil')::date)`,
    [i.matricula_id, usuarioId, i.tipo, i.descripcion]);
}

/** No se borra: queda oculta en la base. */
async function retirar(id) {
  await db.query('UPDATE incidencias SET activo = FALSE WHERE id = $1', [id]);
}

module.exports = { porCurso, porMatricula, buscar, crear, retirar };
