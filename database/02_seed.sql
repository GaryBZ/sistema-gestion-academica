-- =====================================================================
-- SGA 6 de Agosto — 02_seed.sql
-- Datos iniciales. Ejecutar después de 01_schema.sql.
-- Se puede volver a ejecutar: no duplica ni pisa lo que ya exista.
-- =====================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------
-- Administrador inicial
--   Usuario: 9999999999   Clave: 9999999999  (obliga a cambiarla)
--   Es una cédula ficticia: no subas cédulas reales a GitHub. En
--   producción, entra y cambia la clave apenas ejecutes este script.
-- ---------------------------------------------------------------------
INSERT INTO usuarios (cedula, nombres, apellidos, rol, cargo, password_hash)
VALUES ('9999999999', 'Administrador', 'SGA', 'ADMIN', 'Administrador del sistema',
        crypt('9999999999', gen_salt('bf', 10)))
ON CONFLICT (cedula) DO NOTHING;

-- ---------------------------------------------------------------------
-- Periodo lectivo, trimestres y calendario
--   PROVISIONAL: fechas tomadas de la demo (septiembre–junio, régimen
--   Sierra). Si el colegio es régimen Costa, hay que cambiarlas.
-- ---------------------------------------------------------------------
INSERT INTO periodos_lectivos (nombre, fecha_inicio, fecha_fin, estado)
VALUES ('2026-2027', '2026-09-01', '2027-06-25', 'ACTIVO')
ON CONFLICT DO NOTHING;

INSERT INTO trimestres (periodo_id, numero, fecha_inicio, fecha_fin)
SELECT p.id, t.numero, t.inicio, t.fin
FROM periodos_lectivos p
CROSS JOIN (VALUES
    (1, DATE '2026-09-01', DATE '2026-12-18'),
    (2, DATE '2027-01-04', DATE '2027-03-19'),
    (3, DATE '2027-03-29', DATE '2027-06-25')
) AS t (numero, inicio, fin)
WHERE p.nombre = '2026-2027'
ON CONFLICT DO NOTHING;

INSERT INTO calendario_dias (periodo_id, fecha, estado, descripcion)
SELECT p.id, d.fecha, d.estado, d.descripcion
FROM periodos_lectivos p
CROSS JOIN (
    VALUES
        (DATE '2026-10-09', 'FERIADO', 'Independencia de Guayaquil'),
        (DATE '2026-11-02', 'FERIADO', 'Día de los Difuntos'),
        (DATE '2026-11-03', 'FERIADO', 'Independencia de Cuenca'),
        (DATE '2026-12-25', 'FERIADO', 'Navidad'),
        (DATE '2027-01-01', 'FERIADO', 'Año Nuevo'),
        (DATE '2027-02-08', 'FERIADO', 'Carnaval'),
        (DATE '2027-02-09', 'FERIADO', 'Carnaval'),
        (DATE '2027-03-26', 'FERIADO', 'Viernes Santo'),
        (DATE '2027-05-24', 'FERIADO', 'Batalla de Pichincha')
    UNION ALL
    SELECT g::date, 'EXAMENES', 'Exámenes del 1er Trimestre'
    FROM generate_series(TIMESTAMP '2026-12-14', '2026-12-18', '1 day') g
    UNION ALL
    SELECT g::date, 'EXAMENES', 'Exámenes del 2do Trimestre'
    FROM generate_series(TIMESTAMP '2027-03-15', '2027-03-19', '1 day') g
    UNION ALL
    SELECT g::date, 'EXAMENES', 'Exámenes del 3er Trimestre'
    FROM generate_series(TIMESTAMP '2027-06-21', '2027-06-25', '1 day') g
) AS d (fecha, estado, descripcion)
WHERE p.nombre = '2026-2027'
ON CONFLICT (periodo_id, fecha) DO NOTHING;

-- ---------------------------------------------------------------------
-- Horas pedagógicas (6 × 40 min)
--   PROVISIONAL: sin recreo, porque falta confirmar a qué hora es.
-- ---------------------------------------------------------------------
INSERT INTO horas_pedagogicas (numero, hora_inicio, hora_fin) VALUES
    (1, '07:00', '07:40'),
    (2, '07:40', '08:20'),
    (3, '08:20', '09:00'),
    (4, '09:00', '09:40'),
    (5, '09:40', '10:20'),
    (6, '10:20', '11:00')
ON CONFLICT (numero) DO NOTHING;

-- ---------------------------------------------------------------------
-- Asignaturas del tronco común (los módulos técnicos se crean desde la app)
-- ---------------------------------------------------------------------
INSERT INTO asignaturas (nombre) VALUES
    ('Lengua y Literatura'),
    ('Matemática'),
    ('Ciencias Naturales'),
    ('Estudios Sociales'),
    ('Inglés'),
    ('Educación Física'),
    ('Educación Cultural y Artística'),
    ('Física'),
    ('Química'),
    ('Biología'),
    ('Historia'),
    ('Filosofía'),
    ('Educación para la Ciudadanía'),
    ('Emprendimiento y Gestión')
ON CONFLICT (nombre) DO NOTHING;

COMMIT;
