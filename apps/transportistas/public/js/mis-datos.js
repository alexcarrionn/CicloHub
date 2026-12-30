// Gráficas de traslados y ocupación de la vista «Mis datos».
const contenedorGraficas = document.getElementById('graficas-transportista');

if (contenedorGraficas) {
  const COLOR_PRIMARIO = '#163300';
  const COLOR_INFO = '#0b4c72';
  const datosIniciales = JSON.parse(
    document.getElementById('datos-graficas').textContent,
  );
  const canvasTraslados = document.getElementById('grafica-traslados');
  const canvasOcupacion = document.getElementById('grafica-ocupacion');
  const contenedorOcupacion = document.getElementById(
    'contenedor-grafica-ocupacion',
  );
  const avisoOcupacion = document.getElementById('aviso-ocupacion');
  const resumenTraslados = document.getElementById('resumen-traslados');
  const resumenOcupacion = document.getElementById('resumen-ocupacion');
  const errorGraficas = document.getElementById('error-graficas');
  const formateadorMes = new Intl.DateTimeFormat(
    document.documentElement.lang === 'en' ? 'en-GB' : 'es-ES',
    { month: 'short', year: 'numeric', timeZone: 'UTC' },
  );
  let graficaTraslados = null;
  let graficaOcupacion = null;

  function configurarChartJs() {
    if (!window.Chart?.defaults) return;
    window.Chart.defaults.font.family = getComputedStyle(
      document.body,
    ).fontFamily;
    window.Chart.defaults.font.size = 14;
    window.Chart.defaults.color = '#0e0f0c';
    if (window.Chart.defaults.plugins?.legend?.labels) {
      window.Chart.defaults.plugins.legend.labels.boxWidth = 12;
    }
  }

  function crearGrafica(lienzo, configuracion) {
    window.Chart.getChart?.(lienzo)?.destroy();
    return new window.Chart(lienzo, configuracion);
  }

  function esDatosValidos(datos) {
    if (datos === null || typeof datos !== 'object') return false;
    if (!Array.isArray(datos.trasladosPorMes)) return false;
    const trasladosValidos = datos.trasladosPorMes.every(
      (elemento) =>
        elemento !== null &&
        typeof elemento === 'object' &&
        typeof elemento.mes === 'string' &&
        typeof elemento.total === 'number',
    );
    if (!trasladosValidos) return false;
    return (
      datos.ocupacion === null ||
      (datos.ocupacion !== null &&
        typeof datos.ocupacion === 'object' &&
        typeof datos.ocupacion.bicicletas === 'number' &&
        typeof datos.ocupacion.huecosLibres === 'number')
    );
  }

  function etiquetaMes(mes) {
    return formateadorMes.format(new Date(`${mes}-01T00:00:00Z`));
  }

  function resumenDeTraslados(traslados) {
    if (traslados.length === 0) {
      return contenedorGraficas.dataset.sinTraslados;
    }
    return traslados
      .map(({ mes, total }) => `${etiquetaMes(mes)}: ${total}`)
      .join('; ');
  }

  function resumenDeOcupacion(ocupacion) {
    const { etiquetaBicicletas, etiquetaHuecos } = contenedorGraficas.dataset;
    return `${etiquetaBicicletas}: ${ocupacion.bicicletas}. ${etiquetaHuecos}: ${ocupacion.huecosLibres}.`;
  }

  function configuracionTraslados(datos) {
    return {
      type: 'bar',
      data: {
        labels: datos.trasladosPorMes.map(({ mes }) => etiquetaMes(mes)),
        datasets: [
          {
            label: contenedorGraficas.dataset.etiquetaTraslados,
            data: datos.trasladosPorMes.map(({ total }) => total),
            backgroundColor: COLOR_PRIMARIO,
            borderRadius: 4,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: true },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (contexto) =>
                `${contexto.dataset.label}: ${contexto.parsed.y}`,
            },
          },
        },
        scales: {
          x: {
            title: {
              display: true,
              text: contenedorGraficas.dataset.ejeMeses,
            },
          },
          y: {
            beginAtZero: true,
            ticks: { precision: 0 },
            title: {
              display: true,
              text: contenedorGraficas.dataset.etiquetaTraslados,
            },
          },
        },
      },
    };
  }

  function configuracionOcupacion(ocupacion) {
    const { etiquetaBicicletas, etiquetaHuecos } = contenedorGraficas.dataset;
    return {
      type: 'doughnut',
      data: {
        labels: [etiquetaBicicletas, etiquetaHuecos],
        datasets: [
          {
            data: [ocupacion.bicicletas, ocupacion.huecosLibres],
            backgroundColor: [COLOR_PRIMARIO, COLOR_INFO],
            borderColor: '#ffffff',
            borderWidth: 2,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: 'nearest', intersect: true },
        plugins: {
          legend: { position: 'bottom' },
          tooltip: {
            callbacks: {
              label: (contexto) => `${contexto.label}: ${contexto.parsed}`,
            },
          },
        },
      },
    };
  }

  function actualizarTraslados(datos) {
    resumenTraslados.textContent = resumenDeTraslados(datos.trasladosPorMes);
    if (!graficaTraslados) {
      graficaTraslados = crearGrafica(
        canvasTraslados,
        configuracionTraslados(datos),
      );
      return;
    }
    graficaTraslados.data.labels = datos.trasladosPorMes.map(({ mes }) =>
      etiquetaMes(mes),
    );
    graficaTraslados.data.datasets[0].data = datos.trasladosPorMes.map(
      ({ total }) => total,
    );
    graficaTraslados.update();
  }

  function actualizarOcupacion(datos) {
    const { ocupacion } = datos;
    const disponible = ocupacion !== null;
    contenedorOcupacion.hidden = !disponible;
    avisoOcupacion.hidden = disponible;
    resumenOcupacion.hidden = !disponible;
    if (!disponible) {
      resumenOcupacion.textContent = '';
      graficaOcupacion?.destroy();
      graficaOcupacion = null;
      return;
    }
    resumenOcupacion.textContent = resumenDeOcupacion(ocupacion);
    if (!graficaOcupacion) {
      graficaOcupacion = crearGrafica(
        canvasOcupacion,
        configuracionOcupacion(ocupacion),
      );
      return;
    }
    graficaOcupacion.data.datasets[0].data = [
      ocupacion.bicicletas,
      ocupacion.huecosLibres,
    ];
    graficaOcupacion.update();
  }

  function actualizarDatos(datos) {
    actualizarTraslados(datos);
    actualizarOcupacion(datos);
  }

  async function actualizarDesdeServidor() {
    try {
      const { data } = await axios.get('/mis-datos/datos', {
        headers: { Accept: 'application/json' },
      });
      if (!esDatosValidos(data)) {
        throw new Error('Respuesta inesperada del servidor');
      }
      actualizarDatos(data);
      errorGraficas.hidden = true;
    } catch (error) {
      if (error.response?.status === 401) {
        window.location.href = '/login';
        return;
      }
      errorGraficas.textContent = contenedorGraficas.dataset.errorConexion;
      errorGraficas.hidden = false;
    }
  }

  configurarChartJs();
  actualizarDatos(datosIniciales);
  window.addEventListener('pageshow', (evento) => {
    if (evento.persisted) {
      actualizarDesdeServidor();
    }
  });
}
