const db = require('../config/db');

const SELECT = `
  SELECT c.id, c.periodo_id, c.nivel, c.grado, c.especialidad, c.figura_profesional, c.paralelo,
         c.tutor_id, c.activo, u.apellidos || ' ' || u.nombres AS tutor,
         (SELECT count(*) FROM matriculas m
          WHERE m.curso_id = c.id AND m.estado = 'MATRICULADO') AS total_estudiantes
  FROM cursos c
  LEFT JOIN usuarios u ON u.id = c.tutor_id`;

async function listar(periodoId) {
  const { rows } = await db.query(
    `${SELECT} WHERE c.periodo_id = $1
     ORDER BY c.activo DESC,
              array_position(ARRAY['8vo', '9no', '10mo', '1ro', '2do', '3ro'], c.grado::text),
              c.especialidad, c.figura_profesional NULLS FIRST, c.paralelo`,
    [periodoId],
  );
  return rows;
}

async function buscar(id) {
  const { rows } = await db.query(`${SELECT} WHERE c.id = $1`, [id]);
  return rows[0];
}

/** Cursos que un docente tutora o en los que dicta alguna materia. */
async function idsDeDocente(docenteId) {
  const { rows } = await db.query(
    `SELECT id FROM cursos WHERE tutor_id = $1
     UNION SELECT curso_id FROM asignaciones WHERE docente_id = $1`, [docenteId]);
  return rows.map((r) => r.id);
}

async function crear(c) {
  const { rows } = await db.query(
    `INSERT INTO cursos (periodo_id, nivel, grado, especialidad, figura_profesional, paralelo, tutor_id)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
    [c.periodo_id, c.nivel, c.grado, c.especialidad, c.figura_profesional, c.paralelo, c.tutor_id],
  );
  return buscar(rows[0].id);
}

/** El periodo no se edita: cambiarlo movería las matrículas de año. */
async function actualizar(id, c) {
  await db.query(
    `UPDATE cursos SET nivel = $2, grado = $3, especialidad = $4, figura_profesional = $5,
                       paralelo = $6, tutor_id = $7 WHERE id = $1`,
    [id, c.nivel, c.grado, c.especialidad, c.figura_profesional, c.paralelo, c.tutor_id],
  );
  return buscar(id);
}

async function cambiarEstado(id, activo) {
  await db.query('UPDATE cursos SET activo = $2 WHERE id = $1', [id, activo]);
  return buscar(id);
}

module.exports = { listar, buscar, idsDeDocente, crear, actualizar, cambiarEstado };
