const db = require('../config/db');

async function asignaturas() {
  const { rows } = await db.query('SELECT id, nombre FROM asignaturas WHERE activo ORDER BY nombre');
  return rows;
}

async function crearAsignatura(nombre) {
  const { rows } = await db.query('INSERT INTO asignaturas (nombre) VALUES ($1) RETURNING id, nombre', [nombre]);
  return rows[0];
}

async function porCurso(cursoId) {
  const { rows } = await db.query('SELECT asignatura_id, docente_id FROM asignaciones WHERE curso_id = $1', [cursoId]);
  return rows;
}

async function porDocente(docenteId) {
  const { rows } = await db.query(
    `SELECT a.id, a.curso_id, a.asignatura_id, s.nombre AS asignatura
     FROM asignaciones a
     JOIN asignaturas s ON s.id = a.asignatura_id
     JOIN periodos_lectivos p ON p.id = a.periodo_id AND p.estado = 'ACTIVO'
     WHERE a.docente_id = $1 ORDER BY s.nombre`, [docenteId]);
  return rows;
}

/** Docentes que ya dictan esa materia en esos cursos. */
async function ocupadas(asignaturaId, cursoIds) {
  const { rows } = await db.query(
    `SELECT c.grado || ' ' || c.paralelo || ' (' || u.apellidos || ' ' || u.nombres || ')' AS detalle
     FROM asignaciones a JOIN cursos c ON c.id = a.curso_id JOIN usuarios u ON u.id = a.docente_id
     WHERE a.asignatura_id = $1 AND a.curso_id = ANY($2::int[])`, [asignaturaId, cursoIds]);
  return rows.map((r) => r.detalle);
}

async function crear(docenteId, asignaturaId, cursoIds) {
  await db.query(
    `INSERT INTO asignaciones (periodo_id, curso_id, asignatura_id, docente_id)
     SELECT c.periodo_id, c.id, $2, $1 FROM cursos c WHERE c.id = ANY($3::int[])`,
    [docenteId, asignaturaId, cursoIds]);
}

async function eliminar(id) {
  await db.query('DELETE FROM asignaciones WHERE id = $1', [id]);
}

module.exports = { asignaturas, crearAsignatura, porCurso, porDocente, ocupadas, crear, eliminar };
