-- =====================================================================
-- SGA 6 de Agosto — 03_regimen_costa.sql
-- Ajustes confirmados por el colegio (El Guabo, El Oro — régimen Costa).
-- Ejecutar UNA vez, después de 01 y 02.
-- =====================================================================

BEGIN;

-- ---------------------------------------------------------------------
-- 1. Periodo y trimestres 2026-2027
--    1.º y 2.º: cronograma Costa-Galápagos del Ministerio de Educación.
--    3.º: 16 nov – 19 feb, según el colegio.
-- ---------------------------------------------------------------------
UPDATE periodos_lectivos
SET fecha_inicio = '2026-05-04', fecha_fin = '2027-02-19'
WHERE nombre = '2026-2027';

DELETE FROM trimestres
WHERE periodo_id = (SELECT id FROM periodos_lectivos WHERE nombre = '2026-2027');

INSERT INTO trimestres (periodo_id, numero, fecha_inicio, fecha_fin)
SELECT p.id, t.numero, t.inicio, t.fin
FROM periodos_lectivos p
CROSS JOIN (VALUES
    (1, DATE '2026-05-04', DATE '2026-08-07'),
    (2, DATE '2026-08-11', DATE '2026-11-13'),
    (3, DATE '2026-11-16', DATE '2027-02-19')
) AS t (numero, inicio, fin)
WHERE p.nombre = '2026-2027';

-- ---------------------------------------------------------------------
-- 2. Calendario: quita solo lo cargado por 02_seed.sql (lo que registre
--    un usuario tiene registrado_por) y deja los feriados nacionales que
--    caen en el periodo. Los exámenes se marcarán desde la app.
-- ---------------------------------------------------------------------
DELETE FROM calendario_dias
WHERE registrado_por IS NULL
  AND periodo_id = (SELECT id FROM periodos_lectivos WHERE nombre = '2026-2027');

INSERT INTO calendario_dias (periodo_id, fecha, estado, descripcion)
SELECT p.id, d.fecha, 'FERIADO', d.descripcion
FROM periodos_lectivos p
CROSS JOIN (VALUES
    (DATE '2026-05-25', 'Batalla de Pichincha (trasladado)'),
    (DATE '2026-08-10', 'Primer Grito de Independencia'),
    (DATE '2026-10-09', 'Independencia de Guayaquil'),
    (DATE '2026-11-02', 'Día de los Difuntos'),
    (DATE '2026-11-03', 'Independencia de Cuenca'),
    (DATE '2026-12-25', 'Navidad'),
    (DATE '2027-01-01', 'Año Nuevo'),
    (DATE '2027-02-08', 'Carnaval'),
    (DATE '2027-02-09', 'Carnaval')
) AS d (fecha, descripcion)
WHERE p.nombre = '2026-2027'
ON CONFLICT (periodo_id, fecha) DO NOTHING;

-- ---------------------------------------------------------------------
-- 3. Jornada 07:15 – 12:15: 3 horas de 40 min, recreo y otras 3.
--    5 h de jornada − 4 h de clase = recreo de 09:15 a 10:15.
-- ---------------------------------------------------------------------
INSERT INTO horas_pedagogicas (numero, hora_inicio, hora_fin) VALUES
    (1, '07:15', '07:55'),
    (2, '07:55', '08:35'),
    (3, '08:35', '09:15'),
    (4, '10:15', '10:55'),
    (5, '10:55', '11:35'),
    (6, '11:35', '12:15')
ON CONFLICT (numero) DO UPDATE
SET hora_inicio = EXCLUDED.hora_inicio, hora_fin = EXCLUDED.hora_fin;

-- ---------------------------------------------------------------------
-- 4. Alerta del 10 %: se calcula sobre las horas dictadas hasta la fecha,
--    pero no avisa hasta acumular 30 (una semana de clases). Así una sola
--    falta al inicio del año no dispara una alerta roja.
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW v_resumen_asistencia WITH (security_invoker = true) AS
SELECT m.id AS matricula_id, m.estudiante_id, m.curso_id, m.periodo_id,
       e.cedula, e.apellidos, e.nombres, e.foto_url,
       r.horas_registradas, r.horas_falta, r.horas_fuga, r.horas_justificadas,
       r.atrasos, r.justificaciones_pendientes, r.porcentaje_injustificado,
       CASE WHEN r.horas_registradas < 30 THEN 'NORMAL'
            WHEN r.porcentaje_injustificado >= 10 THEN 'ROJO'
            WHEN r.porcentaje_injustificado >= 7  THEN 'AMARILLO'
            ELSE 'NORMAL' END AS alerta
FROM matriculas m
JOIN estudiantes e ON e.id = m.estudiante_id
CROSS JOIN LATERAL (
    SELECT s.*, coalesce(round(100.0 * (s.horas_falta + s.horas_fuga)
                               / nullif(s.horas_registradas, 0), 2), 0) AS porcentaje_injustificado
    FROM (
        SELECT coalesce(sum(d.horas_clase), 0)                                           AS horas_registradas,
               coalesce(sum(d.horas_clase) FILTER (WHERE d.estado = 'FALTA'), 0)         AS horas_falta,
               coalesce(sum(d.horas_clase) FILTER (WHERE d.estado = 'FUGA'), 0)          AS horas_fuga,
               coalesce(sum(d.horas_clase) FILTER (WHERE d.estado = 'JUSTIFICADO'), 0)   AS horas_justificadas,
               count(*) FILTER (WHERE d.estado = 'ATRASO')                               AS atrasos,
               count(*) FILTER (WHERE d.estado = 'JUSTIFICADO' AND NOT d.aprobado_inspeccion)
                                                                                         AS justificaciones_pendientes
        FROM v_asistencia_detalle d
        WHERE d.matricula_id = m.id
    ) s
) r
WHERE m.estado = 'MATRICULADO';

COMMIT;
