// Piezas de validación reutilizables (Zod)
const { z } = require('zod');

const texto = (campo, max) =>
  z.string({ error: `${campo} es obligatorio` }).trim().min(1, `${campo} es obligatorio`)
    .max(max, `${campo}: máximo ${max} caracteres`);

/** Texto opcional: '' y undefined se guardan como NULL. */
const opcional = (campo, max) =>
  z.string().trim().max(max, `${campo}: máximo ${max} caracteres`).nullish().transform((v) => v || null);

const cedula = z.string({ error: 'La cédula es obligatoria' }).trim().toUpperCase()
  .regex(/^[0-9A-Z]{5,20}$/, 'La cédula solo admite números y letras (5 a 20)');

const fecha = z.iso.date({ error: 'Fecha inválida (AAAA-MM-DD)' });

const id = z.coerce.number({ error: 'Identificador inválido' }).int('Identificador inválido')
  .positive('Identificador inválido').max(2147483647, 'Identificador inválido');

const correo = opcional('Correo', 150).refine((v) => !v || z.email().safeParse(v).success, 'El correo no es válido');

const titulos = z.array(z.object({ nivel: texto('Nivel del título', 50), titulo: texto('Título', 150) })).max(10);

/** Falta (todo el día), o fuga / comportamiento con su hora de clase. */
const marca = z.object({
  tipo: z.enum(['FALTA', 'FUGA', 'COMPORTAMIENTO'], { error: 'Tipo de registro inválido' }),
  hora: z.int().min(1, 'La hora va de 1 a 8').max(8, 'La hora va de 1 a 8').nullable(),
  justificada: z.boolean().default(false),
}).refine((m) => (m.tipo === 'FALTA') === (m.hora === null), 'Indica la hora de la fuga o del comportamiento')
  .refine((m) => m.tipo === 'FALTA' || !m.justificada, 'Solo se justifican las faltas');

module.exports = { z, texto, opcional, cedula, fecha, id, correo, titulos, marca };
