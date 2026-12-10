const db = require('../config/db');

// Nunca incluye password_hash: es lo que se devuelve al cliente
const PUBLICO = `id, cedula, nombres, apellidos, correo, telefono, rol, cargo, titulos,
                 foto_url, debe_cambiar_clave, activo`;

/** Uso interno (login y sesión): incluye password_hash. */
async function buscarConClave(campo, valor) {
  if (campo !== 'id' && campo !== 'cedula') throw new Error(`Campo no permitido: ${campo}`);
  const { rows } = await db.query(`SELECT ${PUBLICO}, password_hash FROM usuarios WHERE ${campo} = $1`, [valor]);
  return rows[0];
}

async function listar({ rol }) {
  const { rows } = await db.query(
    `SELECT ${PUBLICO} FROM usuarios
     WHERE rol IN ('ADMIN', 'DOCENTE') AND ($1::text IS NULL OR rol = $1)
     ORDER BY activo DESC, apellidos, nombres`,
    [rol ?? null],
  );
  return rows;
}

async function crear(u, passwordHash) {
  const { rows } = await db.query(
    `INSERT INTO usuarios (cedula, nombres, apellidos, correo, telefono, rol, cargo, titulos, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING ${PUBLICO}`,
    [u.cedula, u.nombres, u.apellidos, u.correo, u.telefono, u.rol, u.cargo, JSON.stringify(u.titulos), passwordHash],
  );
  return rows[0];
}

async function actualizar(id, u) {
  const { rows } = await db.query(
    `UPDATE usuarios SET cedula = $2, nombres = $3, apellidos = $4, correo = $5, telefono = $6,
                         rol = $7, cargo = $8, titulos = $9
     WHERE id = $1 AND rol <> 'ESTUDIANTE' RETURNING ${PUBLICO}`,
    [id, u.cedula, u.nombres, u.apellidos, u.correo, u.telefono, u.rol, u.cargo, JSON.stringify(u.titulos)],
  );
  return rows[0];
}

/** Lo que cada quien puede editar de su propia cuenta. */
async function actualizarPerfil(id, u) {
  const { rows } = await db.query(
    `UPDATE usuarios SET correo = $2, telefono = $3, titulos = $4 WHERE id = $1 RETURNING ${PUBLICO}`,
    [id, u.correo, u.telefono, JSON.stringify(u.titulos)],
  );
  return rows[0];
}

async function cambiarEstado(id, activo) {
  const { rows } = await db.query(`UPDATE usuarios SET activo = $2 WHERE id = $1 RETURNING ${PUBLICO}`, [id, activo]);
  return rows[0];
}

async function cambiarClave(id, passwordHash, debeCambiar) {
  const { rows } = await db.query(
    `UPDATE usuarios SET password_hash = $2, debe_cambiar_clave = $3 WHERE id = $1
     RETURNING ${PUBLICO}, password_hash`,
    [id, passwordHash, debeCambiar],
  );
  return rows[0];
}

module.exports = { buscarConClave, listar, crear, actualizar, actualizarPerfil, cambiarEstado, cambiarClave };
