// Cierra la sesión desde el botón de la cabecera.
document.addEventListener('click', async (evento) => {
  const boton = evento.target.closest('[data-accion="cerrar-sesion"]');
  if (!boton) return;

  boton.disabled = true;
  try {
    await axios.post('/logout');
    window.location.href = '/login';
  } catch {
    // Al recargar se ve si la sesión sigue abierta o si no hay conexión.
    window.location.reload();
  }
});
