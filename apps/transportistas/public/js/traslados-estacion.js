// Recoger o dejar bicis desde el detalle de una estación inscrita.
const detalleEstacion = document.getElementById('detalle-estacion-acciones');

if (detalleEstacion) {
  const errorTraslado = document.getElementById('error-traslado');

  detalleEstacion.addEventListener('click', async (evento) => {
    const boton = evento.target.closest('button[data-accion-traslado]');
    if (!boton) return;

    errorTraslado.hidden = true;
    boton.disabled = true;

    const { estacionId } = detalleEstacion.dataset;
    const { bicicletaId, accionTraslado } = boton.dataset;
    const ruta = `/estaciones/${encodeURIComponent(estacionId)}/bicis/${encodeURIComponent(bicicletaId)}/${accionTraslado}`;

    try {
      await axios.post(ruta);
      window.location.reload();
    } catch (error) {
      if (error.response?.status === 401) {
        window.location.href = '/login';
        return;
      }

      errorTraslado.textContent =
        error.response?.data?.mensaje ??
        error.response?.data?.message ??
        detalleEstacion.dataset.errorConexion;
      errorTraslado.hidden = false;
      errorTraslado.scrollIntoView?.({ block: 'center' });
    } finally {
      boton.disabled = false;
    }
  });
}
