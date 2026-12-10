const { PORT } = require('./src/config/env');
const app = require('./src/app');

app.listen(PORT, () => console.log(`API SGA escuchando en http://localhost:${PORT}`));
