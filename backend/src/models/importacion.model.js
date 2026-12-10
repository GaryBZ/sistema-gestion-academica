const db = require('../config/db');
const estudianteModel = require('./estudiante.model');

/** Para comparar nombres sin importar tildes, mayúsculas ni espacios de más. */
const normalizar = (t) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();

/** "PEREZ LOPEZ JUAN CARLOS" → apellidos y nombres. "DE LA CRUZ" cuenta como uno. */
function separar(nombre) {
  const partes = nombre.trim().replace(/\s+/g, ' ')
    .replace(/\b(DE LA|DE LOS|DE LAS|DEL|DE|LA|SAN) /gi, (p) => p.trimEnd().replace(/ /g, '_') + '_').split(' ');
  const n = partes.length > 2 ? 2 : 1;
  const unir = (p) => p.join(' ').replace(/_/g, ' ').slice(0, 100);
  return { apellidos: unir(partes.slice(0, n)), nombres: unir(partes.slice(n)) };
}

/** "Lcda. ANA PEREZ" → ["ANA", "PEREZ"] */
const palabrasTutor = (tutor) =>
  normalizar(tutor).replace(/\b(LCD[AO]|LIC|MGS|MSC|ING|PROF|ABG|DRA?|TNLG[AO]?)\b\.?/g, ' ').split(/[\s.]+/).filter(Boolean);

/**
 * Carga cursos, estudiantes y novedades. Se puede repetir: no duplica a quien
 * ya existe ni quita lo que se haya registrado desde la app.
 */
function importar({ periodo_id, cursos }, usuarioId) {
  return db.transaccion(async (c) => {
    const resumen = { cursos: 0, estudiantes: 0, novedades: 0, avisos: [] };
    const { rows: docentes } = await c.query(
      "SELECT id, nombres || ' ' || apellidos AS nombre FROM usuarios WHERE rol = 'DOCENTE' AND activo");
    const { rows: existentes } = await c.query(
      `SELECT m.id, m.curso_id, e.apellidos || ' ' || e.nombres AS nombre
       FROM matriculas m JOIN estudiantes e ON e.id = m.estudiante_id WHERE m.periodo_id = $1`, [periodo_id]);
    const matriculas = new Map(existentes.map((m) => [normalizar(m.nombre), m]));
    const marcas = [];

    for (const datos of cursos) {
      const etiqueta = `${datos.grado} ${datos.paralelo}`;
      const curso = await cursoDe(c, periodo_id, datos, resumen);

      if (datos.tutor && !curso.tutor_id) {
        const palabras = palabrasTutor(datos.tutor);
        const posibles = docentes.filter((d) => {
          const nombre = normalizar(d.nombre).split(' ');
          return palabras.every((p) => nombre.includes(p));
        });
        if (palabras.length > 1 && posibles.length === 1) {
          await c.query('UPDATE cursos SET tutor_id = $2 WHERE id = $1', [curso.id, posibles[0].id]);
        } else {
          resumen.avisos.push(`${etiqueta}: el tutor ${datos.tutor} aún no está en Personal`);
        }
      }

      const vistos = new Set();
      for (const { nombre, marcas: suyas } of datos.estudiantes) {
        const separado = separar(nombre);
        const llave = normalizar(`${separado.apellidos} ${separado.nombres}`);
        if (vistos.has(llave)) {
          resumen.avisos.push(`${etiqueta}: ${nombre} está repetido; se cargó una sola vez`);
          continue;
        }
        vistos.add(llave);
        let matricula = matriculas.get(llave);
        if (!matricula) {
          matricula = { id: await estudianteModel.crear(c, separado, curso), curso_id: curso.id };
          matriculas.set(llave, matricula);
          resumen.estudiantes++;
        } else if (matricula.curso_id !== curso.id) {
          resumen.avisos.push(`${etiqueta}: ${nombre} ya está en otro curso; no se cambió`);
          continue;
        }
        for (const m of suyas) marcas.push({ ...m, matricula_id: matricula.id });
      }
    }

    resumen.novedades = await guardarMarcas(c, periodo_id, marcas, usuarioId);
    if (resumen.novedades.omitidas) {
      resumen.avisos.push(`${resumen.novedades.omitidas} registros no se cargaron: caen en días sin clases o en fechas futuras`);
    }
    resumen.novedades = resumen.novedades.guardadas;
    return resumen;
  });
}

async function cursoDe(c, periodoId, { grado, paralelo }, resumen) {
  const { rows } = await c.query(
    `SELECT id, periodo_id, tutor_id FROM cursos
     WHERE periodo_id = $1 AND grado = $2 AND especialidad = 'GENERAL' AND paralelo = $3`, [periodoId, grado, paralelo]);
  if (rows[0]) return rows[0];
  resumen.cursos++;
  const nuevo = await c.query(
    `INSERT INTO cursos (periodo_id, nivel, grado, paralelo) VALUES ($1, 'EGB', $2, $3)
     RETURNING id, periodo_id, tutor_id`, [periodoId, grado, paralelo]);
  return nuevo.rows[0];
}

async function guardarMarcas(c, periodoId, marcas, usuarioId) {
  const columna = (k) => marcas.map((m) => m[k]);
  // Una justificación hecha en la app no se pierde al volver a subir el Excel
  const { rows: [r] } = await c.query(
    `WITH x AS (
       SELECT x.*, estado_dia($1, x.fecha) IN ('LABORABLE', 'EXAMENES')
                   AND x.fecha <= (now() AT TIME ZONE 'America/Guayaquil')::date AS valida
       FROM unnest($2::int[], $3::date[], $4::text[], $5::int[], $6::bool[]) x(matricula_id, fecha, tipo, hora, justificada)
     ), guardadas AS (
       INSERT INTO novedades (matricula_id, fecha, tipo, hora, justificada, registrado_por)
       SELECT DISTINCT ON (matricula_id, fecha, tipo, hora) matricula_id, fecha, tipo, hora, justificada, $7::int
       FROM x
       WHERE valida AND NOT EXISTS (
         SELECT 1 FROM novedades n WHERE n.matricula_id = x.matricula_id AND n.fecha = x.fecha
           AND (n.tipo = 'FALTA') <> (x.tipo = 'FALTA'))
       ORDER BY matricula_id, fecha, tipo, hora, justificada DESC
       ON CONFLICT ON CONSTRAINT novedades_unica DO UPDATE SET justificada = TRUE
       WHERE EXCLUDED.justificada AND NOT novedades.justificada
       RETURNING 1
     )
     SELECT (SELECT count(*) FROM guardadas) AS guardadas, (SELECT count(*) FROM x WHERE NOT valida) AS omitidas`,
    [periodoId, columna('matricula_id'), columna('fecha'), columna('tipo'), columna('hora'), columna('justificada'), usuarioId]);
  return r;
}

module.exports = { importar };
