# SGA 6 de Agosto

Sistema de Gestión Académica y Control de Asistencia del Colegio de Bachillerato 6 de Agosto.

## Levantar en local

**1. Base de datos** (PostgreSQL 15 o superior): crear una base vacía y ejecutar en orden los
scripts de `database/`: `01_schema.sql`, `02_seed.sql`, `03_regimen_costa.sql`, `04_novedades.sql`, `05_listas_tomadas.sql` y `06_horarios.sql`.

**2. Backend** (`http://localhost:3000`)

    cd backend
    npm install
    # copiar .env.example como .env y completar los valores
    npm run dev

**3. Frontend** (`http://localhost:4200`)

    cd frontend
    npm install
    npm start

Primer ingreso: cédula `9999999999`, contraseña `9999999999` (pide cambiarla).
