-- =====================================================================
-- SGA 6 de Agosto — 05_listas_tomadas.sql
-- Constancia de qué docente tomó lista, en qué curso y cuándo.
-- Ejecutar UNA vez, después de 04. No borra datos.
-- =====================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS listas_tomadas (
    id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    curso_id    INT         NOT NULL REFERENCES cursos (id),
    fecha       DATE        NOT NULL,
    usuario_id  INT         NOT NULL REFERENCES usuarios (id),
    creado_en   TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (curso_id, fecha, usuario_id)
);
CREATE INDEX IF NOT EXISTS listas_tomadas_fecha_idx ON listas_tomadas (fecha);

ALTER TABLE listas_tomadas ENABLE ROW LEVEL SECURITY;

COMMIT;
