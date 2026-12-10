const periodoModel = require('../models/periodo.model');
const HttpError = require('../utils/http-error');
const { z, texto, fecha, id: idSchema } = require('../utils/esquemas');

const periodoSchema = z.object({
  nombre: texto('Nombre', 20),
  fecha_inicio: fecha,
  fecha_fin: fecha,
  trimestres: z.array(z.object({
    numero: z.number().int().min(1).max(3),
    fecha_inicio: fecha,
    fecha_fin: fecha,
  })).length(3, 'Debes indicar los 3 trimestres'),
}).superRefine((p, ctx) => {
  const error = (message) => ctx.addIssue({ code: 'custom', message });
  if (p.fecha_fin <= p.fecha_inicio) return error('El periodo debe terminar después de su inicio');

  let anterior = null;
  for (const [i, t] of p.trimestres.entries()) {
    if (t.numero !== i + 1) return error('Los trimestres deben ir en orden: 1, 2 y 3');
    if (t.fecha_fin <= t.fecha_inicio) return error(`El trimestre ${t.numero} debe terminar después de su inicio`);
    if (t.fecha_inicio < p.fecha_inicio || t.fecha_fin > p.fecha_fin) {
      return error(`El trimestre ${t.numero} está fuera de las fechas del periodo`);
    }
    if (anterior && t.fecha_inicio <= anterior.fecha_fin) {
      return error(`El trimestre ${t.numero} debe empezar después de que termine el ${anterior.numero}`);
    }
    anterior = t;
  }
});

async function listar(req, res) {
  res.json(await periodoModel.listar());
}

async function activo(req, res) {
  res.json((await periodoModel.buscarActivo()) ?? null);
}

async function guardar(req, res) {
  const id = req.params.id ? idSchema.parse(req.params.id) : null;
  const guardado = await periodoModel.guardar(id, periodoSchema.parse(req.body ?? {}));
  if (!guardado) throw new HttpError(404, 'Periodo no encontrado');
  res.status(id ? 200 : 201).json(await periodoModel.buscar(guardado));
}

async function activar(req, res) {
  const id = idSchema.parse(req.params.id);
  if (!(await periodoModel.activar(id))) throw new HttpError(404, 'Periodo no encontrado');
  res.json(await periodoModel.buscar(id));
}

module.exports = { listar, activo, guardar, activar };
