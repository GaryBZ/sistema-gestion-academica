const db = require('../config/db');
const HttpError = require('../utils/http-error');

const DIAS = ['', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes'];

async function horas() {
  const { rows } = await db.query(
    `SELECT nivel, numero, to_char(hora_inicio, 'HH24:MI') AS hora_inicio, to_char(hora_fin, 'HH24:MI') AS hora_fin
     FROM horas_pedagogicas ORDER BY nivel DESC, numero`);
  return rows;
}

/** Horario del periodo activo: completo, o solo el de un docente. */
async function listar(docenteId = null) {
  const { rows } = await db.query(
    `SELECT h.id, h.curso_id, concat_ws(' ', c.grado, c.paralelo, c.figura_profesional) AS curso, c.nivel,
            h.dia_semana, h.hora, to_char(hp.hora_inicio, 'HH24:MI') AS hora_inicio,
            to_char(hp.hora_fin, 'HH24:MI') AS hora_fin,
            a.asignatura_id, s.nombre AS asignatura, h.docente_id, u.apellidos || ' ' || u.nombres AS docente,
            u.nombres AS docente_nombres, u.apellidos AS docente_apellidos
     FROM horarios h
     JOIN periodos_lectivos p ON p.id = h.periodo_id AND p.estado = 'ACTIVO'
     JOIN cursos c ON c.id = h.curso_id AND c.activo
     JOIN horas_pedagogicas hp ON hp.nivel = c.nivel AND hp.numero = h.hora
     JOIN asignaciones a ON a.id = h.asignacion_id
     JOIN asignaturas s ON s.id = a.asignatura_id
     JOIN usuarios u ON u.id = h.docente_id
     WHERE $1::int IS NULL OR h.docente_id = $1
     ORDER BY h.dia_semana, hp.hora_inicio`, [docenteId]);
  return rows;
}

/** Rechaza el cambio si algún docente queda en dos cursos a la misma hora del reloj. */
async function exigirSinCruces(c, docenteId = null) {
  const { rows: [cruce] } = await c.query(
    `SELECT u.apellidos || ' ' || u.nombres AS docente, a.dia_semana, to_char(ha.hora_inicio, 'HH24:MI') AS hora,
            ca.grado || ' ' || ca.paralelo AS uno, cb.grado || ' ' || cb.paralelo AS otro
     FROM horarios a
     JOIN horarios b ON b.periodo_id = a.periodo_id AND b.docente_id = a.docente_id
                    AND b.dia_semana = a.dia_semana AND b.id > a.id
     JOIN cursos ca ON ca.id = a.curso_id AND ca.activo
     JOIN cursos cb ON cb.id = b.curso_id AND cb.activo
     JOIN horas_pedagogicas ha ON ha.nivel = ca.nivel AND ha.numero = a.hora
     JOIN horas_pedagogicas hb ON hb.nivel = cb.nivel AND hb.numero = b.hora
     JOIN usuarios u ON u.id = a.docente_id
     WHERE ha.hora_inicio < hb.hora_fin AND hb.hora_inicio < ha.hora_fin
       AND ($1::int IS NULL OR a.docente_id = $1)
     LIMIT 1`, [docenteId]);
  if (cruce) {
    throw new HttpError(409,
      `${cruce.docente} no puede estar en ${cruce.uno} y ${cruce.otro} a la vez (${DIAS[cruce.dia_semana]}, ${cruce.hora})`);
  }
}

/** Uno a la vez: así dos cambios simultáneos no esquivan la revisión de cruces. */
const bloquear = (c) => c.query("SELECT pg_advisory_xact_lock(hashtext('sga.horarios'))");

/**
 * Pone una materia en una o varias horas de un curso. Si en ese curso la
 * dictaba otro docente, pasa al nuevo en todas sus horas.
 */
function asignar({ curso_id, dia_semana, horas: numeros, asignatura_id, docente_id }) {
  return db.transaccion(async (c) => {
    await bloquear(c);
    const { rows: [{ validas }] } = await c.query(
      `SELECT count(*) AS validas FROM horas_pedagogicas h JOIN cursos cu ON cu.nivel = h.nivel
       WHERE cu.id = $1 AND h.numero = ANY($2::int[])`, [curso_id, numeros]);
    if (validas !== numeros.length) throw new HttpError(400, 'Esa hora de clase no existe');

    await c.query('DELETE FROM horarios WHERE curso_id = $1 AND dia_semana = $2 AND hora = ANY($3::int[])',
      [curso_id, dia_semana, numeros]);
    const { rows: [asignacion] } = await c.query(
      `INSERT INTO asignaciones (periodo_id, curso_id, asignatura_id, docente_id)
       SELECT periodo_id, id, $2, $3 FROM cursos WHERE id = $1
       ON CONFLICT (curso_id, asignatura_id) DO UPDATE SET docente_id = EXCLUDED.docente_id
       RETURNING id, periodo_id`, [curso_id, asignatura_id, docente_id]);
    await c.query(
      `INSERT INTO horarios (asignacion_id, periodo_id, curso_id, docente_id, dia_semana, hora)
       SELECT $1, $2, $3, $4, $5, n FROM unnest($6::int[]) n`,
      [asignacion.id, asignacion.periodo_id, curso_id, docente_id, dia_semana, numeros]);
    await exigirSinCruces(c, docente_id);
  });
}

/**
 * Carga muchas clases a la vez (desde Excel). Reemplaza solo las horas que
 * vienen en la lista y crea las materias que falten.
 */
function importar(clases) {
  const json = JSON.stringify(clases);
  const LISTA = `jsonb_to_recordset($1::jsonb)
    AS x(curso_id int, dia_semana int, hora int, asignatura text, docente_id int)`;
  return db.transaccion(async (c) => {
    await bloquear(c);
    const { rows: [{ validas }] } = await c.query(
      `SELECT count(*) AS validas FROM ${LISTA}
       JOIN cursos cu ON cu.id = x.curso_id AND cu.activo
       JOIN periodos_lectivos p ON p.id = cu.periodo_id AND p.estado = 'ACTIVO'
       JOIN horas_pedagogicas h ON h.nivel = cu.nivel AND h.numero = x.hora
       JOIN usuarios u ON u.id = x.docente_id AND u.rol = 'DOCENTE' AND u.activo`, [json]);
    if (validas !== clases.length) {
      throw new HttpError(400, 'Hay clases con un curso, una hora o un docente que no existe');
    }
    await c.query(
      `INSERT INTO asignaturas (nombre) SELECT DISTINCT asignatura FROM ${LISTA} ON CONFLICT (nombre) DO NOTHING`, [json]);
    await c.query(
      `DELETE FROM horarios h USING ${LISTA}
       WHERE h.curso_id = x.curso_id AND h.dia_semana = x.dia_semana AND h.hora = x.hora`, [json]);
    await c.query(
      `INSERT INTO asignaciones (periodo_id, curso_id, asignatura_id, docente_id)
       SELECT DISTINCT ON (cu.id, s.id) cu.periodo_id, cu.id, s.id, x.docente_id
       FROM ${LISTA} JOIN cursos cu ON cu.id = x.curso_id JOIN asignaturas s ON s.nombre = x.asignatura
       ON CONFLICT (curso_id, asignatura_id) DO UPDATE SET docente_id = EXCLUDED.docente_id`, [json]);
    await c.query(
      `INSERT INTO horarios (asignacion_id, periodo_id, curso_id, docente_id, dia_semana, hora)
       SELECT a.id, a.periodo_id, a.curso_id, a.docente_id, x.dia_semana, x.hora
       FROM ${LISTA} JOIN asignaturas s ON s.nombre = x.asignatura
       JOIN asignaciones a ON a.curso_id = x.curso_id AND a.asignatura_id = s.id`, [json]);
    await exigirSinCruces(c);
  });
}

async function quitar(id) {
  await db.query('DELETE FROM horarios WHERE id = $1', [id]);
}

/** Reemplaza las horas de clase de un nivel. */
function guardarHoras(nivel, lista) {
  return db.transaccion(async (c) => {
    await bloquear(c);
    const { rows } = await c.query(
      `SELECT 1 FROM horarios h JOIN cursos cu ON cu.id = h.curso_id
       WHERE cu.nivel = $1 AND h.hora > $2 LIMIT 1`, [nivel, lista.length]);
    if (rows.length) throw new HttpError(409, 'Hay clases en las horas que quieres quitar: muévelas primero');
    await c.query('DELETE FROM horas_pedagogicas WHERE nivel = $1', [nivel]);
    await c.query(
      `INSERT INTO horas_pedagogicas (nivel, numero, hora_inicio, hora_fin)
       SELECT $1, x.n, x.i::time, x.f::time FROM unnest($2::text[], $3::text[]) WITH ORDINALITY x(i, f, n)`,
      [nivel, lista.map((h) => h.hora_inicio), lista.map((h) => h.hora_fin)]);
    await exigirSinCruces(c);
  });
}

module.exports = { horas, listar, asignar, importar, quitar, guardarHoras };
