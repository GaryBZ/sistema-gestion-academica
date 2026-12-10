const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { JWT_SECRET, JWT_EXPIRES } = require('../config/env');

// Huella de la clave dentro del token: al cambiar o restablecer la clave,
// los tokens emitidos antes dejan de servir.
const huella = (passwordHash) =>
  crypto.createHash('sha256').update(passwordHash).digest('hex').slice(0, 16);

const firmar = (usuario) =>
  jwt.sign({ h: huella(usuario.password_hash) }, JWT_SECRET, {
    subject: String(usuario.id),
    expiresIn: JWT_EXPIRES,
  });

const verificar = (token) => jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] });

module.exports = { firmar, verificar, huella };
