-- =====================================================================
-- SGA 6 de Agosto — 01_schema.sql
-- PostgreSQL 15 o superior (Supabase, Neon o local)
--
-- Ejecutar UNA vez sobre una base vacía. Va en una transacción: si algo
-- falla, no se crea nada. No contiene DROP, así que no puede borrar datos.
-- =====================================================================

BEGIN;

-- Permite combinar "=" y rangos en las restricciones EXCLUDE (anti-cruces)
CREATE EXTENSION IF NOT EXISTS btree_gist;


-- =====================================================================
-- 1. USUARIOS (personal administrativo, docentes y, en Fase 5, estudiantes)
-- =====================================================================
-- "Tutor" no es un rol: se deduce de cursos.tutor_id.
CREATE TABLE usuarios (
    id                  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cedula              VARCHAR(20)  NOT NULL UNIQUE,
    nombres             VARCHAR(100) NOT NULL,
    apellidos           VARCHAR(100) NOT NULL,
    correo              VARCHAR(150),
    telefono            VARCHAR(20),
    rol                 VARCHAR(12)  NOT NULL CHECK (rol IN ('ADMIN', 'DOCENTE', 'ESTUDIANTE')),
    cargo               VARCHAR(60),                          -- Ej. 'Rectorado', 'Inspección General'
    titulos             JSONB        NOT NULL DEFAULT '[]'    -- [{"nivel": "...", "titulo": "..."}]
                        CHECK (jsonb_typeof(titulos) = 'array'),
    foto_url            VARCHAR(500),
    password_hash       VARCHAR(100) NOT NULL,                -- bcrypt
    debe_cambiar_clave  BOOLEAN      NOT NULL DEFAULT TRUE,
    activo              BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en           TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT usuarios_cedula_formato CHECK (cedula ~ '^[0-9A-Z]{5,20}$')  -- admite pasaporte
);
-- Correo único sin distinguir mayúsculas (puede faltar)
CREATE UNIQUE INDEX usuarios_correo_uk ON usuarios (lower(correo));


-- =====================================================================
-- 2. PERIODO LECTIVO Y CALENDARIO
-- =====================================================================
CREATE TABLE periodos_lectivos (
    id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre        VARCHAR(20) NOT NULL UNIQUE,                -- '2026-2027'
    fecha_inicio  DATE        NOT NULL,
    fecha_fin     DATE        NOT NULL,
    estado        VARCHAR(12) NOT NULL DEFAULT 'PLANIFICADO'
                  CHECK (estado IN ('PLANIFICADO', 'ACTIVO', 'CERRADO')),
    creado_en     TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (fecha_fin > fecha_inicio)
);
-- Solo puede existir un periodo ACTIVO a la vez
CREATE UNIQUE INDEX periodos_un_solo_activo ON periodos_lectivos (estado) WHERE estado = 'ACTIVO';

CREATE TABLE trimestres (
    id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id    INT      NOT NULL REFERENCES periodos_lectivos (id),
    numero        SMALLINT NOT NULL CHECK (numero BETWEEN 1 AND 3),
    fecha_inicio  DATE     NOT NULL,
    fecha_fin     DATE     NOT NULL,
    CHECK (fecha_fin > fecha_inicio),
    UNIQUE (periodo_id, numero),
    -- Los trimestres de un mismo periodo no se pueden solapar
    CONSTRAINT trimestres_sin_solape EXCLUDE USING gist (
        periodo_id WITH =,
        daterange(fecha_inicio, fecha_fin, '[]') WITH &&
    )
);

-- Solo se guardan las EXCEPCIONES. Un día lunes-viernes dentro de un
-- trimestre y sin fila aquí es LABORABLE. (Una fila LABORABLE explícita
-- sirve para habilitar, por ejemplo, un sábado de recuperación.)
CREATE TABLE calendario_dias (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id      INT         NOT NULL REFERENCES periodos_lectivos (id),
    fecha           DATE        NOT NULL,
    estado          VARCHAR(12) NOT NULL
                    CHECK (estado IN ('LABORABLE', 'FERIADO', 'SUSPENSION', 'EXAMENES')),
    descripcion     VARCHAR(150),
    registrado_por  INT         REFERENCES usuarios (id),
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (periodo_id, fecha)
);


-- =====================================================================
-- 3. ESTRUCTURA ACADÉMICA
-- =====================================================================
CREATE TABLE asignaturas (
    id      INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    nombre  VARCHAR(100) NOT NULL UNIQUE,
    activo  BOOLEAN      NOT NULL DEFAULT TRUE
);

CREATE TABLE cursos (
    id                  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id          INT         NOT NULL REFERENCES periodos_lectivos (id),
    nivel               VARCHAR(3)  NOT NULL CHECK (nivel IN ('EGB', 'BGU')),
    grado               VARCHAR(4)  NOT NULL,
    especialidad        VARCHAR(10) NOT NULL DEFAULT 'GENERAL',
    figura_profesional  VARCHAR(80),                          -- solo TECNICO, ej. 'Informática'
    paralelo            VARCHAR(2)  NOT NULL CHECK (paralelo ~ '^[A-Z]{1,2}$'),
    tutor_id            INT         REFERENCES usuarios (id),
    activo              BOOLEAN     NOT NULL DEFAULT TRUE,
    creado_en           TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT cursos_nivel_grado_valido CHECK (
        (nivel = 'EGB' AND grado IN ('8vo', '9no', '10mo') AND especialidad = 'GENERAL')
        OR
        (nivel = 'BGU' AND grado IN ('1ro', '2do', '3ro') AND especialidad IN ('CIENCIAS', 'TECNICO'))
    ),
    CONSTRAINT cursos_figura_solo_tecnico CHECK (figura_profesional IS NULL OR especialidad = 'TECNICO'),
    CONSTRAINT cursos_unico UNIQUE NULLS NOT DISTINCT
        (periodo_id, grado, especialidad, figura_profesional, paralelo),
    UNIQUE (id, periodo_id)                                   -- destino de FK compuestas
);
CREATE INDEX cursos_tutor_idx ON cursos (tutor_id);

-- Qué docente dicta qué asignatura en qué curso
CREATE TABLE asignaciones (
    id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    periodo_id     INT NOT NULL,
    curso_id       INT NOT NULL,
    asignatura_id  INT NOT NULL REFERENCES asignaturas (id),
    docente_id     INT NOT NULL REFERENCES usuarios (id),
    UNIQUE (curso_id, asignatura_id),
    FOREIGN KEY (curso_id, periodo_id) REFERENCES cursos (id, periodo_id),
    UNIQUE (id, curso_id),
    UNIQUE (id, periodo_id, curso_id, docente_id)
);
CREATE INDEX asignaciones_docente_idx ON asignaciones (docente_id, periodo_id);


-- =====================================================================
-- 4. ESTUDIANTES Y MATRÍCULAS
-- =====================================================================
-- El estudiante es único en el tiempo; su curso de cada año está en
-- "matriculas". Así, promoverlo no altera sus datos de años anteriores.
CREATE TABLE estudiantes (
    id                        INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    cedula                    VARCHAR(20)  NOT NULL UNIQUE,   -- llave del UPSERT de Excel
    nombres                   VARCHAR(100) NOT NULL,
    apellidos                 VARCHAR(100) NOT NULL,
    fecha_nacimiento          DATE,
    foto_url                  VARCHAR(500),
    representante_nombre      VARCHAR(150),
    representante_telefono    VARCHAR(20),
    usuario_id                INT          UNIQUE REFERENCES usuarios (id),  -- Fase 5
    activo                    BOOLEAN      NOT NULL DEFAULT TRUE,
    creado_en                 TIMESTAMPTZ  NOT NULL DEFAULT now(),
    actualizado_en            TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT estudiantes_cedula_formato CHECK (cedula ~ '^[0-9A-Z]{5,20}$')
);

CREATE TABLE matriculas (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    estudiante_id   INT         NOT NULL REFERENCES estudiantes (id),
    periodo_id      INT         NOT NULL,
    curso_id        INT         NOT NULL,
    estado          VARCHAR(12) NOT NULL DEFAULT 'MATRICULADO'
                    CHECK (estado IN ('MATRICULADO', 'RETIRADO')),
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now(),
    actualizado_en  TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (estudiante_id, periodo_id),                       -- un solo curso por año
    FOREIGN KEY (curso_id, periodo_id) REFERENCES cursos (id, periodo_id)
);
CREATE INDEX matriculas_curso_idx ON matriculas (curso_id);


-- =====================================================================
-- 5. HORARIOS (base mínima; se ajustará con la plantilla institucional)
-- =====================================================================
CREATE TABLE horas_pedagogicas (
    numero       SMALLINT PRIMARY KEY CHECK (numero BETWEEN 1 AND 6),
    hora_inicio  TIME NOT NULL,
    hora_fin     TIME NOT NULL,
    CHECK (hora_fin > hora_inicio)
);

-- Una fila por hora pedagógica (un bloque de 80 min = 2 filas)
CREATE TABLE horarios (
    id             INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    asignacion_id  INT      NOT NULL,
    periodo_id     INT      NOT NULL,
    curso_id       INT      NOT NULL,
    docente_id     INT      NOT NULL,
    dia_semana     SMALLINT NOT NULL CHECK (dia_semana BETWEEN 1 AND 5),  -- 1 = lunes
    hora           SMALLINT NOT NULL REFERENCES horas_pedagogicas (numero),
    -- Si se reemplaza al docente en la asignación, su horario lo sigue
    FOREIGN KEY (asignacion_id, periodo_id, curso_id, docente_id)
        REFERENCES asignaciones (id, periodo_id, curso_id, docente_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT horarios_curso_sin_cruce   UNIQUE (curso_id, dia_semana, hora),
    CONSTRAINT horarios_docente_sin_cruce UNIQUE (periodo_id, docente_id, dia_semana, hora)
);


-- =====================================================================
-- 6. ASISTENCIA
-- =====================================================================
-- Encabezado de cada toma de lista. Un bloque de 2 horas es UNA fila.
CREATE TABLE clases (
    id                      INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    asignacion_id           INT         NOT NULL,
    curso_id                INT         NOT NULL,
    docente_id              INT         NOT NULL REFERENCES usuarios (id),  -- quien dictó la clase
    fecha                   DATE        NOT NULL,
    hora_desde              SMALLINT    NOT NULL CHECK (hora_desde BETWEEN 1 AND 6),
    horas_clase             SMALLINT    NOT NULL DEFAULT 1 CHECK (horas_clase BETWEEN 1 AND 6),
    -- Anula de golpe todos los registros del bloque sin borrarlos
    anulado_por_calendario  BOOLEAN     NOT NULL DEFAULT FALSE,
    activo                  BOOLEAN     NOT NULL DEFAULT TRUE,  -- FALSE = lista creada por error
    creado_en               TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (hora_desde + horas_clase <= 7),
    FOREIGN KEY (asignacion_id, curso_id) REFERENCES asignaciones (id, curso_id),
    -- Evita listas duplicadas o cruzadas (p. ej. doble toque en "Guardar")
    CONSTRAINT clases_curso_sin_cruce EXCLUDE USING gist (
        curso_id WITH =, fecha WITH =, int4range(hora_desde, hora_desde + horas_clase) WITH &&
    ) WHERE (activo),
    CONSTRAINT clases_docente_sin_cruce EXCLUDE USING gist (
        docente_id WITH =, fecha WITH =, int4range(hora_desde, hora_desde + horas_clase) WITH &&
    ) WHERE (activo)
);
CREATE INDEX clases_fecha_idx      ON clases (fecha);
CREATE INDEX clases_asignacion_idx ON clases (asignacion_id);

-- Un registro por estudiante y clase (incluye PRESENTE: es el denominador
-- del porcentaje y la constancia de que sí estaba en la lista ese día).
CREATE TABLE asistencias (
    id                    BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    clase_id              INT         NOT NULL REFERENCES clases (id),
    matricula_id          INT         NOT NULL REFERENCES matriculas (id),
    estado                VARCHAR(12) NOT NULL DEFAULT 'PRESENTE'
                          CHECK (estado IN ('PRESENTE', 'FALTA', 'ATRASO', 'FUGA', 'JUSTIFICADO')),
    motivo_justificacion  VARCHAR(300),
    aprobado_inspeccion   BOOLEAN     NOT NULL DEFAULT FALSE,
    revisado_por          INT         REFERENCES usuarios (id),
    revisado_en           TIMESTAMPTZ,
    actualizado_por       INT         REFERENCES usuarios (id),  -- lo usa el historial
    UNIQUE (clase_id, matricula_id),
    CONSTRAINT asistencias_motivo_obligatorio CHECK (
        estado <> 'JUSTIFICADO' OR length(trim(coalesce(motivo_justificacion, ''))) > 0
    ),
    -- Pendiente = JUSTIFICADO + aprobado FALSE
    -- Aprobada  = JUSTIFICADO + aprobado TRUE  + revisado_por
    -- Rechazada = FALTA       + aprobado FALSE + revisado_por
    CONSTRAINT asistencias_aprobacion_valida CHECK (
        NOT aprobado_inspeccion OR (estado = 'JUSTIFICADO' AND revisado_por IS NOT NULL)
    )
);
CREATE INDEX asistencias_matricula_idx ON asistencias (matricula_id);
-- Bandeja de Visto Bueno
CREATE INDEX asistencias_pendientes_idx ON asistencias (id)
    WHERE estado = 'JUSTIFICADO' AND NOT aprobado_inspeccion;

-- Auditoría: quién cambió un registro y qué decía antes (se llena sola)
CREATE TABLE asistencias_historial (
    id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    asistencia_id    BIGINT      NOT NULL REFERENCES asistencias (id),
    estado_anterior  VARCHAR(12) NOT NULL,
    estado_nuevo     VARCHAR(12) NOT NULL,
    motivo_anterior  VARCHAR(300),
    aprobado_nuevo   BOOLEAN     NOT NULL,
    cambiado_por     INT         REFERENCES usuarios (id),
    cambiado_en      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX asistencias_historial_idx ON asistencias_historial (asistencia_id);


-- =====================================================================
-- 7. INCIDENCIAS
-- =====================================================================
CREATE TABLE incidencias (
    id              INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    matricula_id    INT         NOT NULL REFERENCES matriculas (id),
    reportado_por   INT         NOT NULL REFERENCES usuarios (id),
    clase_id        INT         REFERENCES clases (id),       -- opcional
    tipo            VARCHAR(15) NOT NULL CHECK (tipo IN ('ACADEMICA', 'DISCIPLINARIA', 'FUGA')),
    descripcion     TEXT        NOT NULL CHECK (length(trim(descripcion)) > 0),
    fecha           DATE        NOT NULL,
    activo          BOOLEAN     NOT NULL DEFAULT TRUE,
    creado_en       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX incidencias_matricula_idx ON incidencias (matricula_id, fecha DESC);


-- =====================================================================
-- 8. REGLAS AUTOMÁTICAS
-- =====================================================================

-- Estado efectivo de un día:
-- LABORABLE | FERIADO | SUSPENSION | EXAMENES | FIN_DE_SEMANA | NO_LECTIVO
CREATE FUNCTION estado_dia(p_periodo_id INT, p_fecha DATE) RETURNS TEXT
LANGUAGE sql STABLE AS $$
    SELECT CASE
        WHEN c.estado IS NOT NULL             THEN c.estado::text
        WHEN extract(isodow FROM p_fecha) > 5 THEN 'FIN_DE_SEMANA'
        WHEN EXISTS (SELECT 1 FROM trimestres t
                     WHERE t.periodo_id = p_periodo_id
                       AND p_fecha BETWEEN t.fecha_inicio AND t.fecha_fin) THEN 'LABORABLE'
        ELSE 'NO_LECTIVO'
    END
    FROM (SELECT 1) AS base
    LEFT JOIN calendario_dias c ON c.periodo_id = p_periodo_id AND c.fecha = p_fecha;
$$;

-- Regla PREVENTIVA: no se puede pasar lista en un día no laborable
CREATE FUNCTION fn_clase_valida_calendario() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
    v_estado TEXT;
BEGIN
    SELECT estado_dia(periodo_id, NEW.fecha) INTO v_estado FROM cursos WHERE id = NEW.curso_id;
    IF v_estado NOT IN ('LABORABLE', 'EXAMENES') THEN
        RAISE EXCEPTION 'No se puede tomar lista el %: el día está marcado como %', NEW.fecha, v_estado
            USING ERRCODE = 'P0001', HINT = 'DIA_NO_LABORABLE';
    END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER trg_clase_valida_calendario
    BEFORE INSERT OR UPDATE OF fecha, curso_id ON clases
    FOR EACH ROW EXECUTE FUNCTION fn_clase_valida_calendario();

-- Regla RETROACTIVA: declarar FERIADO/SUSPENSION anula las listas ya
-- tomadas ese día; revertirlo (o quitar la fila) las vuelve a habilitar.
CREATE FUNCTION fn_calendario_anula_clases() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP IN ('UPDATE', 'DELETE') THEN
        UPDATE clases c SET anulado_por_calendario = FALSE
        FROM cursos cu
        WHERE cu.id = c.curso_id AND cu.periodo_id = OLD.periodo_id
          AND c.fecha = OLD.fecha AND c.anulado_por_calendario;
    END IF;
    IF TG_OP IN ('INSERT', 'UPDATE') AND NEW.estado IN ('FERIADO', 'SUSPENSION') THEN
        UPDATE clases c SET anulado_por_calendario = TRUE
        FROM cursos cu
        WHERE cu.id = c.curso_id AND cu.periodo_id = NEW.periodo_id
          AND c.fecha = NEW.fecha;
    END IF;
    RETURN NULL;
END $$;

CREATE TRIGGER trg_calendario_anula_clases
    AFTER INSERT OR UPDATE OR DELETE ON calendario_dias
    FOR EACH ROW EXECUTE FUNCTION fn_calendario_anula_clases();

-- Auditoría de cambios de asistencia
CREATE FUNCTION fn_asistencia_historial() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO asistencias_historial
        (asistencia_id, estado_anterior, estado_nuevo, motivo_anterior, aprobado_nuevo, cambiado_por)
    VALUES
        (OLD.id, OLD.estado, NEW.estado, OLD.motivo_justificacion, NEW.aprobado_inspeccion, NEW.actualizado_por);
    RETURN NULL;
END $$;

CREATE TRIGGER trg_asistencia_historial
    AFTER UPDATE ON asistencias
    FOR EACH ROW
    WHEN ((OLD.estado, OLD.motivo_justificacion, OLD.aprobado_inspeccion)
          IS DISTINCT FROM (NEW.estado, NEW.motivo_justificacion, NEW.aprobado_inspeccion))
    EXECUTE FUNCTION fn_asistencia_historial();

-- Mantiene actualizado_en
CREATE FUNCTION fn_actualizado_en() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
    NEW.actualizado_en := now();
    RETURN NEW;
END $$;

CREATE TRIGGER trg_usuarios_actualizado    BEFORE UPDATE ON usuarios        FOR EACH ROW EXECUTE FUNCTION fn_actualizado_en();
CREATE TRIGGER trg_calendario_actualizado  BEFORE UPDATE ON calendario_dias FOR EACH ROW EXECUTE FUNCTION fn_actualizado_en();
CREATE TRIGGER trg_estudiantes_actualizado BEFORE UPDATE ON estudiantes     FOR EACH ROW EXECUTE FUNCTION fn_actualizado_en();
CREATE TRIGGER trg_matriculas_actualizado  BEFORE UPDATE ON matriculas      FOR EACH ROW EXECUTE FUNCTION fn_actualizado_en();


-- =====================================================================
-- 9. VISTAS PARA REPORTES
-- =====================================================================

-- Asistencia VÁLIDA (sin anuladas), con todo lo que filtra el dashboard
CREATE VIEW v_asistencia_detalle WITH (security_invoker = true) AS
SELECT a.id AS asistencia_id, a.matricula_id, a.estado, a.aprobado_inspeccion,
       c.id AS clase_id, c.fecha, c.hora_desde, c.horas_clase, c.curso_id, c.docente_id,
       asg.asignatura_id, cu.periodo_id,
       t.numero AS trimestre,
       extract(month FROM c.fecha)::int AS mes
FROM asistencias a
JOIN clases       c   ON c.id = a.clase_id
JOIN asignaciones asg ON asg.id = c.asignacion_id
JOIN cursos       cu  ON cu.id = c.curso_id
LEFT JOIN trimestres t ON t.periodo_id = cu.periodo_id
                      AND c.fecha BETWEEN t.fecha_inicio AND t.fecha_fin
WHERE c.activo AND NOT c.anulado_por_calendario;

-- Resumen por estudiante para el Panel de Tutoría (alerta del 10 %).
-- Las horas cuentan según la duración del bloque; los atrasos, por evento.
-- Cuentan como injustificadas: FALTA + FUGA. Una justificación pendiente
-- NO cuenta como injustificada hasta que Inspección la rechace.
CREATE VIEW v_resumen_asistencia WITH (security_invoker = true) AS
SELECT m.id AS matricula_id, m.estudiante_id, m.curso_id, m.periodo_id,
       e.cedula, e.apellidos, e.nombres, e.foto_url,
       r.horas_registradas, r.horas_falta, r.horas_fuga, r.horas_justificadas,
       r.atrasos, r.justificaciones_pendientes, r.porcentaje_injustificado,
       CASE WHEN r.porcentaje_injustificado >= 10 THEN 'ROJO'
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


-- =====================================================================
-- 10. SEGURIDAD EN SUPABASE
-- =====================================================================
-- Supabase puede publicar el esquema "public" por su API REST. Con RLS
-- activo y SIN políticas, nadie accede por ahí (son datos de menores).
-- El backend no se ve afectado: se conecta como dueño de las tablas.
DO $$
DECLARE t TEXT;
BEGIN
    FOREACH t IN ARRAY ARRAY[
        'usuarios', 'periodos_lectivos', 'trimestres', 'calendario_dias', 'asignaturas',
        'cursos', 'asignaciones', 'estudiantes', 'matriculas', 'horas_pedagogicas',
        'horarios', 'clases', 'asistencias', 'asistencias_historial', 'incidencias']
    LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    END LOOP;
END $$;

COMMIT;
