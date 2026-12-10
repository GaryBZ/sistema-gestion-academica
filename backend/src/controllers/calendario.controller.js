const calendarioModel = require('../models/calendario.model');
const periodoModel = require('../models/periodo.model');
const HttpError = require('../utils/http-error');
const { z, opcional, fecha, id: idSchema } = require('../utils/esquemas');

// NORMAL = quitar la marca (laborable, fin de semana o vacaciones, según la fecha)
const marcaSchema = z.object({
  periodo_id: idSchema,
  desde: fecha,
  hasta: fecha,
  estado: z.enum(['NORMAL', 'LABORABLE', 'FERIADO', 'SUSPENSION', 'EXAMENES'], { error: 'Elige un estado para el día' }),
  descripcion: opcional('Descripción', 150),
}).superRefine((m, ctx) => {
  const error = (message) => ctx.addIssue({ code: 'custom', message });
  if (m.hasta < m.desde) return error('La fecha final debe ser posterior a la inicial');
  if (m.estado !== 'NORMAL' && !m.descripcion) error('Agrega una descripción, por ejemplo el motivo');
});

async function calendario(periodoId) {
  const [dias, registros] = await Promise.all([
    calendarioModel.listarDias(periodoId),
    calendarioModel.contarRegistros(periodoId),
  ]);
  return { dias, registros };
}

async function obtener(req, res) {
  res.json(await calendario(idSchema.parse(req.query.periodo_id)));
}

async function marcar(req, res) {
  const marca = marcaSchema.parse(req.body ?? {});
  const periodo = await periodoModel.buscar(marca.periodo_id);
  if (!periodo) throw new HttpError(404, 'Periodo no encontrado');
  // Quitar marcas se permite siempre: pudieron quedar fuera al acortar el periodo
  if (marca.estado !== 'NORMAL' && (marca.desde < periodo.fecha_inicio || marca.hasta > periodo.fecha_fin)) {
    throw new HttpError(400, 'La fecha está fuera del periodo lectivo');
  }
  if (marca.estado === 'NORMAL') await calendarioModel.limpiar(marca);
  else await calendarioModel.marcar(marca, req.usuario.id);
  res.json(await calendario(marca.periodo_id));
}

module.exports = { obtener, marcar };
