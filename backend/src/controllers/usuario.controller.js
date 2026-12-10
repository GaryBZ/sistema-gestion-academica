const bcrypt = require('bcrypt');
const usuarioModel = require('../models/usuario.model');
const HttpError = require('../utils/http-error');
const { z, texto, opcional, cedula, id: idSchema } = require('../utils/esquemas');

const usuarioSchema = z.object({
  cedula,
  nombres: texto('Nombres', 100),
  apellidos: texto('Apellidos', 100),
  correo: opcional('Correo', 150).refine((v) => !v || z.email().safeParse(v).success, 'El correo no es válido'),
  telefono: opcional('Teléfono', 20),
  rol: z.enum(['ADMIN', 'DOCENTE'], { error: 'El rol debe ser ADMIN o DOCENTE' }),
  cargo: opcional('Cargo', 60),
  titulos: z.array(z.object({ nivel: texto('Nivel del título', 50), titulo: texto('Título', 150) })).max(10).default([]),
});
const filtroSchema = z.object({ rol: z.enum(['ADMIN', 'DOCENTE']).optional() });
const estadoSchema = z.object({ activo: z.boolean({ error: 'Indica si está activo' }) });

const o404 = (usuario) => {
  if (!usuario) throw new HttpError(404, 'Usuario no encontrado');
  return usuario;
};

async function listar(req, res) {
  res.json(await usuarioModel.listar(filtroSchema.parse(req.query)));
}

async function crear(req, res) {
  const datos = usuarioSchema.parse(req.body ?? {});
  // Clave inicial = cédula; se obliga a cambiarla en el primer ingreso
  const hash = await bcrypt.hash(datos.cedula, 10);
  res.status(201).json(await usuarioModel.crear(datos, hash));
}

async function actualizar(req, res) {
  const id = idSchema.parse(req.params.id);
  const datos = usuarioSchema.parse(req.body ?? {});
  if (id === req.usuario.id && datos.rol !== 'ADMIN') {
    throw new HttpError(400, 'No puedes quitarte a ti mismo el rol de administrador');
  }
  res.json(o404(await usuarioModel.actualizar(id, datos)));
}

async function cambiarEstado(req, res) {
  const id = idSchema.parse(req.params.id);
  const { activo } = estadoSchema.parse(req.body ?? {});
  if (id === req.usuario.id) throw new HttpError(400, 'No puedes desactivar tu propia cuenta');
  res.json(o404(await usuarioModel.cambiarEstado(id, activo)));
}

async function restablecerClave(req, res) {
  const id = idSchema.parse(req.params.id);
  if (id === req.usuario.id) throw new HttpError(400, 'Para tu cuenta, usa la opción de cambiar contraseña');
  const usuario = o404(await usuarioModel.buscarConClave('id', id));
  await usuarioModel.cambiarClave(id, await bcrypt.hash(usuario.cedula, 10), true);
  res.json({ mensaje: 'La contraseña volvió a ser el número de cédula' });
}

module.exports = { listar, crear, actualizar, cambiarEstado, restablecerClave };
