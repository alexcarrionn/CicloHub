const { of } = require('rxjs');

/** Doble de HttpService: guarda las cuentas en memoria, como json-server. */
function crearJsonServerSimulado() {
  const transportistas = [];

  return {
    transportistas,
    get: (_ruta, { params }) =>
      of({
        data: transportistas.filter(({ email }) => email === params.email),
      }),
    post: (_ruta, datos) => {
      const creado = { ...datos };
      transportistas.push(creado);
      return of({ data: creado });
    },
  };
}

module.exports = { crearJsonServerSimulado };
