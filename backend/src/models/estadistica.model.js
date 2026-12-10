const db = require('../config/db');

/**
 * Novedades del periodo entre dos fechas, solo de estudiantes matriculados,
 * cursos activos y días con clases. Parámetros: $1 periodo, $2 desde, $3 hasta.
 */
const BASE = `
  fechas AS (
    SELECT f FROM (
      SELECT DISTINCT n.fecha AS f FROM novedades n JOIN matriculas m ON m.id = n.matricula_id
      WHERE m.periodo_id = $1 AND n.fecha BETWEEN $2 AND $3
      UNION
      SELECT l.fecha FROM listas_tomadas l JOIN cursos c ON c.id = l.curso_id
      WHERE c.periodo_id = $1 AND l.fecha BETWEEN $2 AND $3
    ) x WHERE estado_dia($1, f) IN ('LABORABLE', 'EXAMENES')
  ),
  base AS (
    SELECT n.matricula_id, n.fecha, n.tipo, n.hora, n.justificada, m.curso_id
    FROM novedades n
    JOIN matriculas m ON m.id = n.matricula_id AND m.periodo_id = $1 AND m.estado = 'MATRICULADO'
    JOIN cursos c ON c.id = m.curso_id AND c.activo
    JOIN fechas ON f = n.fecha
  )`;

const CONTEOS = `
  count(*) FILTER (WHERE b.tipo = 'FALTA' AND NOT b.justificada) AS faltas,
  count(*) FILTER (WHERE b.tipo = 'FALTA' AND b.justificada)     AS justificadas,
  count(*) FILTER (WHERE b.tipo = 'FUGA')                        AS fugas,
  count(*) FILTER (WHERE b.tipo = 'COMPORTAMIENTO')              AS comportamiento`;

async function resumen(periodoId, desde, hasta) {
  const consultar = async (sql) => (await db.query(`WITH ${BASE} ${sql}`, [periodoId, desde, hasta])).rows;
  const [dias, horas, cursos] = await Promise.all([
    consultar(`SELECT b.fecha, ${CONTEOS} FROM base b GROUP BY b.fecha ORDER BY b.fecha`),
    consultar(`SELECT b.hora, ${CONTEOS} FROM base b WHERE b.hora IS NOT NULL GROUP BY b.hora ORDER BY b.hora`),
    // dias_registrados: días en que el curso tiene alguna novedad o la lista confirmada
    consultar(`
      SELECT c.id AS curso_id, concat_ws(' ', c.grado, c.paralelo, c.figura_profesional) AS curso,
             u.apellidos || ' ' || u.nombres AS tutor, e.estudiantes, r.dias_registrados, k.*
      FROM cursos c
      LEFT JOIN usuarios u ON u.id = c.tutor_id
      CROSS JOIN LATERAL (SELECT count(*) AS estudiantes FROM matriculas m
                          WHERE m.curso_id = c.id AND m.estado = 'MATRICULADO') e
      CROSS JOIN LATERAL (SELECT count(*) AS dias_registrados FROM (
                            SELECT b.fecha FROM base b WHERE b.curso_id = c.id
                            UNION SELECT l.fecha FROM listas_tomadas l JOIN fechas ON f = l.fecha
                            WHERE l.curso_id = c.id) x) r
      CROSS JOIN LATERAL (SELECT ${CONTEOS} FROM base b WHERE b.curso_id = c.id) k
      WHERE c.periodo_id = $1 AND c.activo
      ORDER BY array_position(ARRAY['8vo', '9no', '10mo', '1ro', '2do', '3ro'], c.grado::text),
               c.especialidad, c.figura_profesional NULLS FIRST, c.paralelo`),
  ]);
  return { dias, horas, cursos };
}

/** Totales de cada estudiante que tiene alguna novedad. */
async function estudiantes(periodoId, desde, hasta) {
  const { rows } = await db.query(
    `WITH ${BASE}
     SELECT b.matricula_id, e.apellidos, e.nombres, e.representante_nombre, e.representante_telefono,
            b.curso_id, concat_ws(' ', c.grado, c.paralelo, c.figura_profesional) AS curso, ${CONTEOS}
     FROM base b
     JOIN matriculas m ON m.id = b.matricula_id
     JOIN estudiantes e ON e.id = m.estudiante_id
     JOIN cursos c ON c.id = b.curso_id
     GROUP BY b.matricula_id, e.id, b.curso_id, c.id
     ORDER BY e.apellidos, e.nombres`, [periodoId, desde, hasta]);
  return rows;
}

module.exports = { resumen, estudiantes };
