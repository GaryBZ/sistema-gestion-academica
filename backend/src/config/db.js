const { Pool, types } = require('pg');
const { DATABASE_URL, DB_SSL } = require('./env');

// DATE como texto 'AAAA-MM-DD': evita que la zona horaria corra el día
types.setTypeParser(types.builtins.DATE, (v) => v);
// count() y sum() como número en lugar de texto
types.setTypeParser(types.builtins.INT8, Number);
types.setTypeParser(types.builtins.NUMERIC, Number);

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: DB_SSL === 'off' ? false : { rejectUnauthorized: DB_SSL === 'verify' },
  max: 10,
});

// Sin esto, una conexión inactiva que se corta tumba el proceso
pool.on('error', (err) => console.error('Conexión inactiva a PostgreSQL:', err.message));

/** Ejecuta fn(cliente) dentro de una transacción. */
async function transaccion(fn) {
  const cliente = await pool.connect();
  try {
    await cliente.query('BEGIN');
    const resultado = await fn(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (err) {
    await cliente.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    cliente.release();
  }
}

module.exports = { query: (sql, params) => pool.query(sql, params), transaccion };
