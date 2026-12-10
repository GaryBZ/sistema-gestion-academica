const db = require('../config/db');

async function listarDias(periodoId) {
  const { rows } = await db.query(
    'SELECT fecha, estado, descripcion FROM calendario_dias WHERE periodo_id = $1 ORDER BY fecha', [periodoId]);
  return rows;
}

/** Cuántas listas de asistencia hay tomadas por día. */
async function contarListas(periodoId) {
  const { rows } = await db.query(
    `SELECT c.fecha, count(*) AS total
     FROM clases c JOIN cursos cu ON cu.id = c.curso_id
     WHERE cu.periodo_id = $1 AND c.activo GROUP BY c.fecha`,
    [periodoId]);
  return rows;
}

/**
 * Marca un día o un rango. En los rangos se omiten los fines de semana.
 * La base anula o restaura sola las listas afectadas (trg_calendario_anula_clases).
 */
async function marcar({ periodo_id, desde, hasta, estado, descripcion }, usuarioId) {
  await db.query(
    `INSERT INTO calendario_dias (periodo_id, fecha, estado, descripcion, registrado_por)
     SELECT $1, g::date, $4, $5, $6
     FROM generate_series($2::date::timestamp, $3::date::timestamp, '1 day') g
     WHERE $2::date = $3::date OR extract(isodow FROM g) < 6
     ON CONFLICT (periodo_id, fecha) DO UPDATE
     SET estado = EXCLUDED.estado, descripcion = EXCLUDED.descripcion, registrado_por = EXCLUDED.registrado_por`,
    [periodo_id, desde, hasta, estado, descripcion, usuarioId]);
}

/** Quita lo marcado: cada día vuelve a su estado normal. */
async function limpiar({ periodo_id, desde, hasta }) {
  await db.query(
    `DELETE FROM calendario_dias
     WHERE periodo_id = $1 AND fecha BETWEEN $2 AND $3
       AND ($2::date = $3::date OR extract(isodow FROM fecha) < 6)`,
    [periodo_id, desde, hasta]);
}

module.exports = { listarDias, contarListas, marcar, limpiar };
