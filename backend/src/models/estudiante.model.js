const db = require('../config/db');

async function listar(periodoId) {
  const { rows } = await db.query(
    `SELECT m.id AS matricula_id, m.curso_id, m.estado, e.cedula, e.apellidos, e.nombres,
            e.representante_nombre, e.representante_telefono
     FROM matriculas m JOIN estudiantes e ON e.id = m.estudiante_id
     WHERE m.periodo_id = $1 ORDER BY e.apellidos, e.nombres`,
    [periodoId]);
  return rows;
}

/** Ficha completa con su historial de novedades. */
async function ficha(matriculaId) {
  const { rows: [estudiante] } = await db.query(
    `SELECT m.id AS matricula_id, m.curso_id, m.estado, e.cedula, e.apellidos, e.nombres,
            e.representante_nombre, e.representante_telefono
     FROM matriculas m JOIN estudiantes e ON e.id = m.estudiante_id WHERE m.id = $1`, [matriculaId]);
  if (!estudiante) return undefined;
  const { rows: novedades } = await db.query(
    `SELECT n.matricula_id, n.fecha, n.tipo, n.hora, n.justificada, u.apellidos || ' ' || u.nombres AS autor
     FROM novedades n LEFT JOIN usuarios u ON u.id = n.registrado_por
     WHERE n.matricula_id = $1 ORDER BY n.fecha DESC, n.hora DESC`, [matriculaId]);
  return { estudiante, novedades };
}

async function buscar(matriculaId) {
  const { rows } = await db.query('SELECT * FROM matriculas WHERE id = $1', [matriculaId]);
  return rows[0];
}

async function crear(c, e, curso) {
  const { rows: [nuevo] } = await c.query(
    `INSERT INTO estudiantes (cedula, apellidos, nombres, representante_nombre, representante_telefono)
     VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [e.cedula ?? null, e.apellidos, e.nombres, e.representante_nombre ?? null, e.representante_telefono ?? null]);
  const { rows: [matricula] } = await c.query(
    'INSERT INTO matriculas (estudiante_id, periodo_id, curso_id) VALUES ($1, $2, $3) RETURNING id',
    [nuevo.id, curso.periodo_id, curso.id]);
  return matricula.id;
}

const matricular = (e, curso) => db.transaccion((c) => crear(c, e, curso));

async function actualizar(matricula, e) {
  await db.transaccion(async (c) => {
    await c.query(
      `UPDATE estudiantes SET cedula = $2, apellidos = $3, nombres = $4,
              representante_nombre = $5, representante_telefono = $6 WHERE id = $1`,
      [matricula.estudiante_id, e.cedula, e.apellidos, e.nombres, e.representante_nombre, e.representante_telefono]);
    await c.query('UPDATE matriculas SET curso_id = $2, estado = $3 WHERE id = $1', [matricula.id, e.curso_id, e.estado]);
  });
}

module.exports = { listar, ficha, buscar, crear, matricular, actualizar };
