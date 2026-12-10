const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { CORS_ORIGIN } = require('./config/env');
const rutas = require('./routes');
const { noEncontrado, manejarErrores } = require('./middlewares/error.middleware');

const app = express();

// Render/Koyeb ponen un proxy delante: así req.ip es la del usuario real
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));

app.use('/api', rutas);
app.use(noEncontrado);
app.use(manejarErrores);

module.exports = app;
