// Funciones comunes de los formularios de registro y login.

// Extrae el texto de un error de Nest. Sin respuesta (servidor caído o sin
// conexión), usa el aviso que trae el formulario en su idioma.
function mensajeError(formulario, error) {
  return error.response?.data?.message ?? formulario.dataset.errorConexion;
}

function marcarCampo(campo, mensaje) {
  const error = document.getElementById(`error-${campo.id}`);
  const ayuda = document.getElementById(`ayuda-${campo.id}`);
  error.textContent = mensaje;
  error.hidden = false;
  campo.classList.add('input-error');
  campo.setAttribute('aria-invalid', 'true');
  campo.setAttribute(
    'aria-describedby',
    ayuda ? `${error.id} ${ayuda.id}` : error.id,
  );
}

function desmarcarCampo(campo) {
  if (campo.getAttribute('aria-invalid') !== 'true') return;

  const error = document.getElementById(`error-${campo.id}`);
  const ayuda = document.getElementById(`ayuda-${campo.id}`);
  error.textContent = '';
  error.hidden = true;
  campo.classList.remove('input-error');
  campo.removeAttribute('aria-invalid');
  if (ayuda) campo.setAttribute('aria-describedby', ayuda.id);
  else campo.removeAttribute('aria-describedby');
}

// Bloquea el botón mientras se envía, para no mandar el formulario dos veces.
function marcarEnvio(formulario, enviando) {
  const boton = formulario.querySelector('button[type="submit"]');
  boton.disabled = enviando;
  boton.querySelector('.loading').hidden = !enviando;
}

// Marca los campos con error o, si no hay ninguno, enseña el aviso general.
// Se conserva lo escrito, menos la contraseña.
function mostrarErrores(formulario, error) {
  const errores = error.response?.data?.errores ?? {};
  const aviso = formulario.querySelector('[role="alert"]');

  Object.entries(errores).forEach(([nombre, mensaje]) => {
    marcarCampo(formulario.elements[nombre], mensaje);
  });
  aviso.hidden = Object.keys(errores).length > 0;
  aviso.textContent = aviso.hidden ? '' : mensajeError(formulario, error);

  formulario.querySelectorAll('[type="password"]').forEach((campo) => {
    campo.value = '';
  });
  formulario.querySelector('[aria-invalid="true"]')?.focus();
}
