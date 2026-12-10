-- =====================================================================
-- SGA 6 de Agosto — 06_horarios.sql
-- Horas de clase distintas para EGB y Bachillerato (hasta 8 por día).
-- Ejecutar UNA vez, después de 05. No borra datos.
-- =====================================================================

BEGIN;

ALTER TABLE horarios DROP CONSTRAINT IF EXISTS horarios_hora_fkey;
ALTER TABLE horarios DROP CONSTRAINT IF EXISTS horarios_hora_check;
ALTER TABLE horarios ADD CONSTRAINT horarios_hora_check CHECK (hora BETWEEN 1 AND 8);

-- La 1.ª hora de EGB y la de Bachillerato pueden ser a distinta hora del
-- reloj: el cruce de un docente se valida en la API por la hora real.
ALTER TABLE horarios DROP CONSTRAINT IF EXISTS horarios_docente_sin_cruce;
CREATE INDEX IF NOT EXISTS horarios_docente_idx ON horarios (periodo_id, docente_id, dia_semana);

ALTER TABLE horas_pedagogicas ADD COLUMN IF NOT EXISTS nivel VARCHAR(3) NOT NULL DEFAULT 'EGB'
    CHECK (nivel IN ('EGB', 'BGU'));
ALTER TABLE horas_pedagogicas ALTER COLUMN nivel DROP DEFAULT;
ALTER TABLE horas_pedagogicas DROP CONSTRAINT IF EXISTS horas_pedagogicas_numero_check;
ALTER TABLE horas_pedagogicas ADD CONSTRAINT horas_pedagogicas_numero_check CHECK (numero BETWEEN 1 AND 8);
ALTER TABLE horas_pedagogicas DROP CONSTRAINT IF EXISTS horas_pedagogicas_pkey;
ALTER TABLE horas_pedagogicas ADD CONSTRAINT horas_pedagogicas_pkey PRIMARY KEY (nivel, numero);

-- Bachillerato empieza con las mismas horas; se cambian desde la app
INSERT INTO horas_pedagogicas (nivel, numero, hora_inicio, hora_fin)
SELECT 'BGU', numero, hora_inicio, hora_fin FROM horas_pedagogicas
WHERE nivel = 'EGB' AND NOT EXISTS (SELECT 1 FROM horas_pedagogicas WHERE nivel = 'BGU');

ALTER TABLE novedades DROP CONSTRAINT IF EXISTS novedades_hora_check;
ALTER TABLE novedades ADD CONSTRAINT novedades_hora_check CHECK (hora BETWEEN 1 AND 8);

COMMIT;
