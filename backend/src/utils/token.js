const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES } = require('../config/env');

// Huella de la clave dentro del token: al cambiar o restablecer la clave,
// los tokens emitidos antes dejan de servir.
const huella = (passwordHash) =>
  crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);

/** Con "Recordarme" la sesión dura 30 días; si no, lo que diga JWT_EXPIRES. */
const RECORDADA = '30d';

const firmar = (usuario, recordar = false) =>
  jwt.sign({ h: huella(usuario.password_hash), ...(recordar && { r: 1 }) }, JWT_SECRET, {
    subject: String(usuario.id),
    expiresIn: recordar ? RECORDADA : JWT_EXPIRES,
  });

const verificar = (token) => jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });

module.exports = { firmar, verificar, huella };
