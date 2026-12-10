const { Router } = require('express');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const auth = require('../controllers/auth.controller');
const { verifyToken, exigirClaveCambiada } = require('../middlewares/auth.middleware');

// 10 intentos fallidos por IP + cédula cada 15 min. Se incluye la cédula
// porque todo el colegio sale a internet con la misma IP.
const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.cedula ?? '').trim().toUpperCase()}`,
  message: { mensaje: 'Demasiados intentos. Espera 15 minutos y vuelve a probar' },
});

const router = Router();
router.post('/login', limiteLogin, auth.login);
router.get('/me', verifyToken, auth.yo);
router.put('/me', verifyToken, exigirClaveCambiada, auth.actualizarPerfil);
router.put('/clave', verifyToken, auth.cambiarClave);

module.exports = router;
