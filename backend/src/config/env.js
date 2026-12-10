require('dotenv').config({ quiet: true });

const { DATABASE_URL, JWT_SECRET } = process.env;

if (!DATABASE_URL) throw new Error('Falta DATABASE_URL en backend/.env (mira .env.example)');
if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres en backend/.env (mira .env.example)');
}

module.exports = {
  DATABASE_URL,
  JWT_SECRET,
  JWT_EXPIRES: process.env.JWT_EXPIRES || '10h',
  DB_SSL: process.env.DB_SSL || 'off',
  PORT: Number(process.env.PORT) || 3000,
  CORS_ORIGIN: (process.env.CORS_ORIGIN || 'http://localhost:4200').split(',').map((o) => o.trim()),
};
