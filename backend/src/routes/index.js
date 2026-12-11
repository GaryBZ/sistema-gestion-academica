const { Router } = require('express');
const usuarios = require('../controllers/usuario.controller');
const periodos = require('../controllers/periodo.controller');
const calendario = require('../controllers/calendario.controller');
const asistencia = require('../controllers/asistencia.controller');
const estudiantes = require('../controllers/estudiante.controller');
const incidencias = require('../controllers/incidencia.controller');
const asignaciones = require('../controllers/asignacion.controller');
const horarios = require('../controllers/horario.controller');
const estadisticas = require('../controllers/estadistica.controller');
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

// --- Administración y docentes (cada docente, solo en sus cursos) ---
const personal = requireRole(['ADMIN', 'DOCENTE']);

router.get('/asistencia', personal, asistencia.obtener);
router.put('/asistencia', personal, asistencia.registrar);
router.get('/asistencia/cursos', personal, asistencia.cursos);
router.get('/asistencia/listas', personal, asistencia.control);
router.post('/asistencia/listas', personal, asistencia.confirmarLista);

router.get('/horas', personal, horarios.horas);
router.get('/horarios', personal, horarios.listar);

router.get('/estudiantes', personal, estudiantes.listar);
router.get('/estudiantes/:id', personal, estudiantes.ficha);

router.get('/incidencias', personal, incidencias.listar);
router.post('/incidencias', personal, incidencias.crear);
router.delete('/incidencias/:id', personal, incidencias.retirar);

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

router.put('/horas', admin, horarios.guardarHoras);
router.post('/horarios', admin, horarios.asignar);
router.post('/horarios/importar', admin, horarios.importar);
router.delete('/horarios/:id', admin, horarios.quitar);

router.get('/asignaturas', admin, asignaciones.asignaturas);
router.post('/asignaturas', admin, asignaciones.crearAsignatura);
router.get('/asignaciones', admin, asignaciones.listar);
router.post('/asignaciones', admin, asignaciones.crear);
router.delete('/asignaciones/:id', admin, asignaciones.eliminar);

router.post('/estudiantes', admin, estudiantes.crear);
router.post('/estudiantes/importar', admin, estudiantes.importar);
router.put('/estudiantes/:id', admin, estudiantes.actualizar);

router.get('/estadisticas', admin, estadisticas.resumen);
router.get('/estadisticas/estudiantes', admin, estadisticas.estudiantes);

router.put('/calendario', admin, calendario.marcar);

module.exports = router;
