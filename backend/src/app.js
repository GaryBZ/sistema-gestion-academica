const fs = require('fs');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { CORS_ORIGIN } = require('./config/env');
const rutas = require('./routes');
const { noEncontrado, manejarErrores } = require('./middlewares/error.middleware');

const app = express();

// Render/Koyeb ponen un proxy delante: así req.ip es la del usuario real
app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    // El service worker de la app descarga las letras de Google
    directives: { 'connect-src': ["'self'", 'https://fonts.gstatic.com'], 'upgrade-insecure-requests': null },
  },
}));
app.use(cors({ origin: CORS_ORIGIN }));
app.use(express.json({ limit: '1mb' }));

app.use('/api', rutas);

// En producción, la API también entrega la app ya compilada
const WEB = path.join(__dirname, '../../frontend/dist/sga-frontend/browser');
if (process.env.NODE_ENV === 'production' && fs.existsSync(WEB)) {
  app.use((req, res, next) => {
    res.set('X-Robots-Tag', 'noindex'); // que no aparezca en Google
    next();
  });
  app.use(express.static(WEB));
  // Las pantallas (/estudiantes, /reportes...) las resuelve Angular
  app.get('/{*ruta}', (req, res, next) =>
    req.path.startsWith('/api') || path.extname(req.path) ? next() : res.sendFile('index.html', { root: WEB }));
}

app.use(noEncontrado);
app.use(manejarErrores);

module.exports = app;
