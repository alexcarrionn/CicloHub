// Inscribirse y desinscribirse desde el listado de estaciones.
const contenedor = document.getElementById('estaciones');

// Al inscribirse, la estación pasa a «mis estaciones», y al revés.
const ACCIONES = {
  inscribir: {
    metodo: 'post',
    destino: 'mis-estaciones',
    contraria: 'desinscribir',
    aviso: contenedor.dataset.inscrito,
  },
  desinscribir: {
    metodo: 'delete',
    destino: 'otras-estaciones',
    contraria: 'inscribir',
    aviso: contenedor.dataset.desinscrito,
  },
};

// Pone la tarjeta en su sitio: las listas van por orden de nombre,
// con las no disponibles al final.
function colocarEnLista(tarjeta, lista) {
  const siguiente = [...lista.children].find(
    (otra) =>
      'noDisponible' in otra.dataset ||
      otra.dataset.nombre.localeCompare(tarjeta.dataset.nombre, 'es') > 0,
  );
  lista.insertBefore(tarjeta, siguiente ?? null);
}

function actualizarListasVacias() {
  contenedor.querySelectorAll('[data-vacia]').forEach((texto) => {
    const lista = document.getElementById(texto.dataset.vacia);
    texto.hidden = lista.children.length > 0;
  });
}

function mostrarError(mensaje) {
  const error = document.getElementById('error-estaciones');
  error.textContent = mensaje;
  error.hidden = mensaje === '';
}

function actualizarEnlaceDetalle(tarjeta, mostrar) {
  const enlace = tarjeta.querySelector('[data-cy="ver-detalle-estacion"]');
  if (!mostrar) {
    enlace?.remove();
    return;
  }
  if (enlace) return;

  const nuevoEnlace = document.createElement('a');
  nuevoEnlace.className = 'btn btn-outline min-h-11 w-full sm:w-auto';
  nuevoEnlace.href = `/estaciones/${encodeURIComponent(tarjeta.dataset.estacion)}`;
  nuevoEnlace.dataset.cy = 'ver-detalle-estacion';
  nuevoEnlace.textContent = contenedor.dataset.detalle;
  const nombreAccesible = document.createElement('span');
  nombreAccesible.className = 'sr-only';
  nombreAccesible.textContent = `: ${tarjeta.dataset.nombre}`;
  nuevoEnlace.append(nombreAccesible);
  tarjeta.querySelector('.card-actions').before(nuevoEnlace);
}

function alternarVistaEstaciones(boton) {
  const mostrarLista = boton.getAttribute('aria-pressed') !== 'true';
  const listas = contenedor.querySelectorAll('.lista-estaciones');
  const etiqueta = boton.querySelector('[data-cy="etiqueta-vista-estaciones"]');
  const aviso = document.getElementById('aviso-vista-estaciones');

  listas.forEach((lista) =>
    lista.classList.toggle('vista-lista', mostrarLista),
  );
  boton.setAttribute('aria-pressed', String(mostrarLista));
  etiqueta.textContent = mostrarLista
    ? boton.dataset.vistaCuadricula
    : boton.dataset.vistaLista;
  aviso.textContent = mostrarLista
    ? aviso.dataset.vistaLista
    : aviso.dataset.vistaCuadricula;
}

// Delegación de eventos: un solo listener para los botones de las dos listas.
// Sigue valiendo cuando una tarjeta cambia de lista.
contenedor.addEventListener('click', async (evento) => {
  const botonVista = evento.target.closest('#alternar-vista-estaciones');
  if (botonVista) {
    alternarVistaEstaciones(botonVista);
    return;
  }

  const boton = evento.target.closest('button[data-accion]');
  if (!boton) return;

  const accion = ACCIONES[boton.dataset.accion];
  const tarjeta = boton.closest('[data-estacion]');
  const { estacion, nombre } = tarjeta.dataset;
  const aviso = document.getElementById('aviso-estaciones');
  aviso.textContent = '';
  mostrarError('');
  boton.disabled = true;

  try {
    await axios[accion.metodo](
      `/estaciones/${encodeURIComponent(estacion)}/inscripcion`,
    );
    // Al mover o quitar la tarjeta se pierde el foco: se deja en su nuevo botón
    // o, si ya no hay tarjeta, en el título de la lista.
    let foco = document.getElementById('titulo-mis-estaciones');
    if ('noDisponible' in tarjeta.dataset) {
      tarjeta.remove(); // no pasa a «otras»: ya no se puede volver a inscribir
    } else {
      foco = tarjeta.querySelector(`[data-accion="${accion.contraria}"]`);
      boton.hidden = true;
      foco.hidden = false;
      actualizarEnlaceDetalle(tarjeta, boton.dataset.accion === 'inscribir');
      colocarEnLista(tarjeta, document.getElementById(accion.destino));
    }
    actualizarListasVacias();
    aviso.textContent = `${accion.aviso}: ${nombre}`;
    foco.focus();
  } catch (error) {
    if (error.response?.status === 401) {
      window.location.href = '/login'; // la sesión ha caducado
      return;
    }
    mostrarError(
      error.response?.data?.message ?? contenedor.dataset.errorConexion,
    );
    document
      .getElementById('error-estaciones')
      .scrollIntoView?.({ block: 'center' });
  } finally {
    boton.disabled = false;
  }
});
