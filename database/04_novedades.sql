-- =====================================================================
-- SGA 6 de Agosto — 04_novedades.sql
-- Registro diario de inasistencias, con la misma leyenda del Excel:
--   f = falta · J = justificado · F-h = fuga · C-h = comportamiento
-- Ejecutar UNA vez, después de 01, 02 y 03. No borra datos.
-- =====================================================================

BEGIN;

-- Las listas del colegio no traen cédula: se completa después desde la app
ALTER TABLE estudiantes ALTER COLUMN cedula DROP NOT NULL;

-- Solo se guarda lo que ocurre; sin fila = el estudiante asistió con normalidad
CREATE TABLE IF NOT EXISTS novedades (
    id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id    INT         NOT NULL REFERENCES matriculas (id),
    fecha           DATE        NOT NULL,
    tipo            VARCHAR(15) NOT NULL CHECK (tipo IN ('FALTA', 'FUGA', 'COMPORTAMIENTO')),
    hora            SMALLINT    CHECK (hora BETWEEN 1 AND 6),
    justificada     BOOLEAN     NOT NULL DEFAULT FALSE,
    registrado_por  INT         REFERENCES usuarios (id),
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    -- La falta es de todo el día; fuga y comportamiento exigen la hora
    CONSTRAINT novedades_hora CHECK ((tipo = 'FALTA') = (hora IS NULL)),
    CONSTRAINT novedades_solo_falta_justificada CHECK (NOT justificada OR tipo = 'FALTA'),
    CONSTRAINT novedades_unica UNIQUE NULLS NOT DISTINCT (matricula_id, fecha, tipo, hora)
);
CREATE INDEX IF NOT EXISTS novedades_fecha_idx ON novedades (fecha);

CREATE OR REPLACE TRIGGER trg_novedades_actualizado
    BEFORE UPDATE ON novedades FOR EACH ROW EXECUTE FUNCTION fn_actualizado_en();

ALTER TABLE novedades ENABLE ROW LEVEL SECURITY;

COMMIT;
