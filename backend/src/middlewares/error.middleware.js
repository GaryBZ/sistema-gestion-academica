const { ZodError } = require('zod');
const HttpError = require('../utils/http-error');

// Restricciones de la base que el usuario puede provocar → mensaje claro
const MENSAJES = {
  usuarios_cedula_key: 'Ya existe un usuario con esa cédula',
  usuarios_correo_uk: 'Ya existe un usuario con ese correo',
  asignaturas_nombre_key: 'Ya existe una materia con ese nombre',
  estudiantes_cedula_key: 'Ya existe un estudiante con esa cédula',
  periodos_lectivos_nombre_key: 'Ya existe un periodo con ese nombre',
  periodos_un_solo_activo: 'Ya hay otro periodo activo',
  trimestres_sin_solape: 'Las fechas de los trimestres se cruzan entre sí',
  cursos_unico: 'Ya existe un curso con ese grado, especialidad y paralelo',
  cursos_nivel_grado_valido: 'El grado o la especialidad no corresponden al nivel',
};

// Código de PostgreSQL → [HTTP, mensaje por defecto]
const POSTGRES = {
  23505: [409, 'El registro ya existe'],
  23503: [409, 'El registro está relacionado con otros datos o la referencia no existe'],
  23514: [400, 'Los datos no cumplen las reglas del sistema'],
  '23P01': [409, 'El registro se cruza con otro existente'],
  '22P02': [400, 'Formato de datos inválido'],
  22007: [400, 'Fecha inválida'],
};

function noEncontrado(req, res, next) {
  next(new HttpError(404, 'Ruta no encontrada'));
}

// Express reconoce los manejadores de error por sus 4 parámetros
function manejarErrores(err, req, res, _next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ mensaje: err.message, codigo: err.codigo });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({ mensaje: err.issues[0].message });
  }
  if (POSTGRES[err.code]) {
    const [status, porDefecto] = POSTGRES[err.code];
    return res.status(status).json({ mensaje: MENSAJES[err.constraint] || porDefecto });
  }
  // Errores de Express/body-parser (JSON mal formado, cuerpo muy grande)
  if (err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ mensaje: 'Solicitud inválida' });
  }
  console.error(err);
  res.status(500).json({ mensaje: 'Ocurrió un error en el servidor' });
}

module.exports = { noEncontrado, manejarErrores };
