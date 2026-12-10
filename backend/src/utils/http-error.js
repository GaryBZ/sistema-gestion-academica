/** Error con código HTTP y mensaje apto para mostrar al usuario. */
class HttpError extends Error {
  constructor(status, mensaje, codigo) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

module.exports = HttpError;
