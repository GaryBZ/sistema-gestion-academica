const estadisticaModel = require('../models/estadistica.model');
const { z, fecha, id: idSchema } = require('../utils/esquemas');

const filtroSchema = z.object({ periodo_id: idSchema, desde: fecha, hasta: fecha })
  .refine((f) => f.desde <= f.hasta, 'La fecha final debe ser posterior a la inicial');

async function resumen(req, res) {
  const f = filtroSchema.parse(req.query);
  res.json(await estadisticaModel.resumen(f.periodo_id, f.desde, f.hasta));
}

async function estudiantes(req, res) {
  const f = filtroSchema.parse(req.query);
  res.json(await estadisticaModel.estudiantes(f.periodo_id, f.desde, f.hasta));
}

module.exports = { resumen, estudiantes };
