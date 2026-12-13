const bcrypt = require('bcrypt');
const usuarioModel = require('../models/usuario.model');
const HttpError = require('../utils/http-error');
const { firmar } = require('../utils/token');
const { z, opcional, cedula, correo, titulos } = require('../utils/esquemas');

const RONDAS = 10;
// Se compara contra esto si la cédula no existe, para que el tiempo de
// respuesta no revele qué cédulas están registradas.
const HASH_FALSO = bcrypt.hashSync('usuario-inexistente', RONDAS);

const loginSchema = z.object({
  cedula,
  clave: z.string({ error: 'La contraseña es obligatoria' }).min(1, 'La contraseña es obligatoria').max(200),
  recordar: z.boolean().optional().default(false),
});

const claveSchema = z.object({
  clave_actual: z.string({ error: 'Ingresa tu contraseña actual' }).max(200),
  clave_nueva: z.string({ error: 'Ingresa la nueva contraseña' })
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres')
    .refine((v) => Buffer.byteLength(v) <= 72, 'La nueva contraseña es demasiado larga'),
});

// Nombres y cédula no: son datos oficiales que solo cambia administración
const perfilSchema = z.object({ correo, telefono: opcional('Teléfono', 20), titulos });

const publico = ({ password_hash, ...usuario }) => usuario;
const sesion = (usuario, recordar) => ({ token: firmar(usuario, recordar), usuario: publico(usuario) });

async function login(req, res) {
  const datos = loginSchema.parse(req.body ?? {});
  const usuario = await usuarioModel.buscarConClave('cedula', datos.cedula);
  const claveOk = await bcrypt.compare(datos.clave, usuario?.password_hash ?? HASH_FALSO);
  if (!usuario || !claveOk) throw new HttpError(401, 'Cédula o contraseña incorrecta');
  if (!usuario.activo) throw new HttpError(403, 'Tu cuenta está desactivada. Comunícate con Secretaría');
  res.json(sesion(usuario, datos.recordar));
}

async function cambiarClave(req, res) {
  const { clave_actual, clave_nueva } = claveSchema.parse(req.body ?? {});
  const { usuario } = req;
  // 400 y no 401: el 401 haría que el frontend cierre la sesión
  if (!(await bcrypt.compare(clave_actual, usuario.password_hash))) {
    throw new HttpError(400, 'La contraseña actual no es correcta');
  }
  if (clave_nueva === usuario.cedula) throw new HttpError(400, 'La nueva contraseña no puede ser tu cédula');
  if (clave_nueva === clave_actual) throw new HttpError(400, 'La nueva contraseña debe ser distinta a la actual');

  const hash = await bcrypt.hash(clave_nueva, RONDAS);
  res.json(sesion(await usuarioModel.cambiarClave(usuario.id, hash, false), req.recordar));
}

function yo(req, res) {
  res.json(publico(req.usuario));
}

async function actualizarPerfil(req, res) {
  res.json(await usuarioModel.actualizarPerfil(req.usuario.id, perfilSchema.parse(req.body ?? {})));
}

module.exports = { login, cambiarClave, yo, actualizarPerfil };
