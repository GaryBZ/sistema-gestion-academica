const db = require('../config/db');
const HttpError = require('../utils/http-error');

async function estudiantes(cursoId) {
  const { rows } = await db.query(
    `SELECT m.id AS matricula_id, e.apellidos, e.nombres
     FROM matriculas m JOIN estudiantes e ON e.id = m.estudiante_id
     WHERE m.curso_id = $1 AND m.estado = 'MATRICULADO'
     ORDER BY e.apellidos, e.nombres`,
    [cursoId]);
  return rows;
}

async function novedades(cursoId) {
  const { rows } = await db.query(
    `SELECT n.matricula_id, n.fecha, n.tipo, n.hora, n.justificada
     FROM novedades n JOIN matriculas m ON m.id = n.matricula_id
     WHERE m.curso_id = $1 AND m.estado = 'MATRICULADO'
     ORDER BY n.fecha, n.tipo, n.hora`,
    [cursoId]);
  return rows;
}

/** Curso y situación del día en el periodo; undefined si el curso no existe. */
async function dia(cursoId, fecha) {
  const { rows } = await db.query(
    `SELECT estado_dia(periodo_id, $2::date) AS estado,
            $2::date - (now() AT TIME ZONE 'America/Guayaquil')::date AS dias_desde_hoy
     FROM cursos WHERE id = $1`,
    [cursoId, fecha]);
  return rows[0];
}

/**
 * Pone o quita UNA marca. No reemplaza el día completo: así dos docentes
 * que registran a la vez no se borran lo que anotó el otro.
 */
async function marcar({ matricula_id, fecha, tipo, hora, justificada, activa }, usuario) {
  const esAdmin = usuario.rol === 'ADMIN';
  await db.transaccion(async (c) => {
    await c.query('SELECT 1 FROM matriculas WHERE id = $1 FOR UPDATE', [matricula_id]);
    const { rows } = await c.query(
      'SELECT id, tipo, hora, justificada, registrado_por FROM novedades WHERE matricula_id = $1 AND fecha = $2',
      [matricula_id, fecha]);
    const actual = rows.find((n) => n.tipo === tipo && n.hora === hora);

    if (actual && !esAdmin && actual.justificada) {
      throw new HttpError(403, 'Esta falta ya fue justificada por Inspección');
    }
    if (!activa) {
      if (!actual) return;
      if (!esAdmin && actual.registrado_por !== usuario.id) {
        throw new HttpError(403, 'Lo registró otra persona: pide a Inspección que lo corrija');
      }
      await c.query('DELETE FROM novedades WHERE id = $1', [actual.id]);
    } else if (actual) {
      await c.query('UPDATE novedades SET justificada = $2 WHERE id = $1', [actual.id, justificada]);
    } else {
      if (rows.some((n) => (n.tipo === 'FALTA') !== (tipo === 'FALTA'))) {
        throw new HttpError(409, tipo === 'FALTA'
          ? 'Ya tiene fuga o comportamiento ese día: no puede ser falta de todo el día'
          : 'Está registrado como falta de todo el día');
      }
      await c.query(
        `INSERT INTO novedades (matricula_id, fecha, tipo, hora, justificada, registrado_por)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [matricula_id, fecha, tipo, hora, justificada, usuario.id]);
    }
  });
}

async function confirmarLista(cursoId, fecha, usuarioId) {
  await db.query(
    `INSERT INTO listas_tomadas (curso_id, fecha, usuario_id) VALUES ($1, $2, $3)
     ON CONFLICT DO NOTHING`, [cursoId, fecha, usuarioId]);
}

/** Quién tomó lista y qué se registró en esos cursos una fecha. */
async function control(cursoIds, fecha) {
  const [listas, registros] = await Promise.all([
    db.query(
      `SELECT l.curso_id, l.usuario_id, u.apellidos || ' ' || u.nombres AS usuario, l.creado_en
       FROM listas_tomadas l JOIN usuarios u ON u.id = l.usuario_id
       WHERE l.fecha = $2 AND l.curso_id = ANY($1::int[]) ORDER BY l.creado_en`, [cursoIds, fecha]),
    db.query(
      `SELECT m.curso_id, n.matricula_id, n.tipo, n.hora, n.justificada,
              e.apellidos, e.nombres, e.representante_telefono,
              u.apellidos || ' ' || u.nombres AS registrado_por
       FROM novedades n
       JOIN matriculas m ON m.id = n.matricula_id AND m.estado = 'MATRICULADO'
       JOIN estudiantes e ON e.id = m.estudiante_id
       LEFT JOIN usuarios u ON u.id = n.registrado_por
       WHERE n.fecha = $2 AND m.curso_id = ANY($1::int[])
       ORDER BY e.apellidos, e.nombres, n.hora`, [cursoIds, fecha]),
  ]);
  return { listas: listas.rows, registros: registros.rows };
}

module.exports = { estudiantes, novedades, dia, marcar, confirmarLista, control };
