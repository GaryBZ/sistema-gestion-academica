const usuarioModel = require('../models/usuario.model');
const HttpError = require('../utils/http-error');
const { verificar, huella } = require('../utils/token');

/**
 * Exige sesión válida y deja el usuario en req.usuario. Lo lee de la base
 * en cada petición: desactivarlo o cambiarle el rol surte efecto al instante.
 */
async function verifyToken(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) throw new HttpError(401, 'Debes iniciar sesión');

  let datos;
  try {
    datos = verificar(token);
  } catch {
    throw new HttpError(401, 'Tu sesión expiró, vuelve a ingresar');
  }

  const usuario = await usuarioModel.buscarConClave('id', Number(datos.sub));
  if (!usuario || !usuario.activo || huella(usuario.password_hash) !== datos.h) {
    throw new HttpError(401, 'Tu sesión ya no es válida, vuelve a ingresar');
  }
  req.usuario = usuario;
  req.recordar = datos.r === 1;
  next();
}

/** Bloquea todo lo demás mientras el usuario no cambie su clave inicial. */
function exigirClaveCambiada(req, res, next) {
  if (req.usuario.debe_cambiar_clave) {
    throw new HttpError(403, 'Debes cambiar tu contraseña para continuar', 'DEBE_CAMBIAR_CLAVE');
  }
  next();
}

const requireRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.usuario.rol)) throw new HttpError(403, 'No tienes permiso para esta acción');
  next();
};

module.exports = { verifyToken, exigirClaveCambiada, requireRole };
