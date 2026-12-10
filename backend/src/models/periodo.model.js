const db = require('../config/db');

const SELECT = `
  SELECT p.id, p.nombre, p.fecha_inicio, p.fecha_fin, p.estado,
         coalesce(json_agg(json_build_object('numero', t.numero, 'fecha_inicio', t.fecha_inicio,
                                             'fecha_fin', t.fecha_fin) ORDER BY t.numero)
                  FILTER (WHERE t.id IS NOT NULL), '[]') AS trimestres
  FROM periodos_lectivos p
  LEFT JOIN trimestres t ON t.periodo_id = p.id`;

async function listar() {
  const { rows } = await db.query(`${SELECT} GROUP BY p.id ORDER BY p.fecha_inicio DESC`);
  return rows;
}

async function buscar(id) {
  const { rows } = await db.query(`${SELECT} WHERE p.id = $1 GROUP BY p.id`, [id]);
  return rows[0];
}

async function buscarActivo() {
  const { rows } = await db.query(`${SELECT} WHERE p.estado = 'ACTIVO' GROUP BY p.id`);
  return rows[0];
}

/** Crea (id = null) o actualiza un periodo junto con sus 3 trimestres. Devuelve su id. */
async function guardar(id, p) {
  return db.transaccion(async (c) => {
    const datos = [p.nombre, p.fecha_inicio, p.fecha_fin];
    const { rows } = id
      ? await c.query(
          `UPDATE periodos_lectivos SET nombre = $1, fecha_inicio = $2, fecha_fin = $3
           WHERE id = $4 RETURNING id`, [...datos, id])
      : await c.query(
          'INSERT INTO periodos_lectivos (nombre, fecha_inicio, fecha_fin) VALUES ($1, $2, $3) RETURNING id', datos);
    if (!rows[0]) return null;

    // Se reinsertan completos: actualizarlos uno a uno choca con la regla anti-solape
    await c.query('DELETE FROM trimestres WHERE periodo_id = $1', [rows[0].id]);
    for (const t of p.trimestres) {
      await c.query(
        'INSERT INTO trimestres (periodo_id, numero, fecha_inicio, fecha_fin) VALUES ($1, $2, $3, $4)',
        [rows[0].id, t.numero, t.fecha_inicio, t.fecha_fin]);
    }
    return rows[0].id;
  });
}

/** Cierra el periodo activo y activa el indicado. Devuelve false si no existe. */
async function activar(id) {
  return db.transaccion(async (c) => {
    const { rows } = await c.query('SELECT 1 FROM periodos_lectivos WHERE id = $1', [id]);
    if (!rows[0]) return false;
    await c.query("UPDATE periodos_lectivos SET estado = 'CERRADO' WHERE estado = 'ACTIVO' AND id <> $1", [id]);
    await c.query("UPDATE periodos_lectivos SET estado = 'ACTIVO' WHERE id = $1", [id]);
    return true;
  });
}

module.exports = { listar, buscar, buscarActivo, guardar, activar };
