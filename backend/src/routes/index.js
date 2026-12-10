const { Router } = require('express');
const usuarios = require('../controllers/usuario.controller');
const periodos = require('../controllers/periodo.controller');
const calendario = require('../controllers/calendario.controller');
const cursos = require('../controllers/curso.controller');
const { verifyToken, exigirClaveCambiada, requireRole } = require('../middlewares/auth.middleware');

const router = Router();

// --- Públicas ---
router.get('/health', (req, res) => res.json({ estado: 'ok' }));
router.use('/auth', require('./auth.routes'));

// --- Cualquier usuario con sesión ---
router.use(verifyToken, exigirClaveCambiada);
router.get('/periodos/activo', periodos.activo);
router.get('/calendario', calendario.obtener);

// --- Solo administración ---
const admin = requireRole(['ADMIN']);

router.get('/usuarios', admin, usuarios.listar);
router.post('/usuarios', admin, usuarios.crear);
router.put('/usuarios/:id', admin, usuarios.actualizar);
router.patch('/usuarios/:id/estado', admin, usuarios.cambiarEstado);
router.post('/usuarios/:id/restablecer-clave', admin, usuarios.restablecerClave);

router.get('/periodos', admin, periodos.listar);
router.post('/periodos', admin, periodos.guardar);
router.put('/periodos/:id', admin, periodos.guardar);
router.post('/periodos/:id/activar', admin, periodos.activar);

router.get('/cursos', admin, cursos.listar);
router.post('/cursos', admin, cursos.crear);
router.put('/cursos/:id', admin, cursos.actualizar);
router.patch('/cursos/:id/estado', admin, cursos.cambiarEstado);

router.put('/calendario', admin, calendario.marcar);

module.exports = router;
