// Regresión por selección: ejecuta solo las pruebas a las que afecta un cambio.
// La estrategia y sus límites están en docs/ccps/pruebas-regresion.md.
//
//   npm run test:regresion                      lo que cambia respecto a main
//   npm run test:regresion -- --desde HEAD      solo lo que no tiene commit
//   npm run test:regresion -- --desde A --hasta B   un cambio ya hecho
//
//   --api      añade las pruebas de API (necesitan las bases de pruebas)
//   --listar   enseña las pruebas elegidas, sin ejecutarlas
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

const TRANSPORTISTAS = 'apps/transportistas/';

/** Afectan a todo y no se ven en los `import`: se ejecutan todas las pruebas. */
const GLOBALES = [
  /^package(-lock)?\.json$/,
  /^tsconfig.*\.json$/,
  /^jest-e2e\.json$/,
  /^\.test\.env\.example$/,
  /^db\//,
];

/** La app de transportistas los usa por HTTP, y sus pruebas los simulan. */
const DETRAS_DE_TRANSPORTISTAS =
  /^(apps\/(gateway|usuarios|estaciones-bici)\/src|libs)\//;

const { values: opciones } = parseArgs({
  options: {
    desde: { type: 'string' },
    hasta: { type: 'string' },
    api: { type: 'boolean', default: false },
    listar: { type: 'boolean', default: false },
  },
});

function git(...argumentos) {
  return execFileSync('git', argumentos, { encoding: 'utf8' })
    .split('\n')
    .filter(Boolean);
}

/** Ficheros que cambian. Sin `--hasta`, incluye lo que no tiene commit. */
function ficherosCambiados() {
  const desde = opciones.desde ?? git('merge-base', 'origin/main', 'HEAD')[0];
  const nombres = ['-c', 'core.quotePath=false', 'diff', '--name-only'];
  if (opciones.hasta) {
    return git(...nombres, desde, opciones.hasta);
  }
  return [
    ...git(...nombres, desde),
    ...git('ls-files', '--others', '--exclude-standard'),
  ];
}

const cambiados = ficherosCambiados();
const todas = cambiados.some((fichero) =>
  GLOBALES.some((patron) => patron.test(fichero)),
);
// Los borrados no se pueden buscar, pero quien los importaba también cambia
const codigo = cambiados.filter(
  (fichero) => fichero.endsWith('.ts') && existsSync(fichero),
);
const delFront = cambiados.filter((fichero) =>
  fichero.startsWith(TRANSPORTISTAS),
);
// Una vista o un estilo no se importan: afectan a todas las pruebas del front
const todoElFront = delFront.some((fichero) => !/\.(ts|md)$/.test(fichero));
const codigoDelFront = codigo.filter((fichero) =>
  fichero.startsWith(TRANSPORTISTAS),
);
const codigoDelBack = codigo.filter(
  (fichero) => !fichero.startsWith(TRANSPORTISTAS),
);

const grupos = [
  {
    nombre: 'Unitarias',
    carpeta: '.',
    argumentos: [],
    ficheros: codigoDelBack,
    completo: todas,
  },
  {
    nombre: 'API',
    carpeta: '.',
    argumentos: ['--config', 'jest-e2e.json', '--runInBand'],
    ficheros: codigoDelBack,
    completo: todas,
    omitir: !opciones.api && 'necesitan las bases de pruebas: añade --api',
  },
  {
    nombre: 'Transportistas',
    carpeta: TRANSPORTISTAS,
    argumentos: ['--config', 'jest.config.cjs'],
    ficheros: codigoDelFront,
    completo: todoElFront,
  },
];

/** Ejecuta el Jest de esa carpeta. Sin `npx`, para que valga en Windows. */
function jest(carpeta, argumentos, salida) {
  return spawnSync(
    process.execPath,
    [resolve(carpeta, 'node_modules/jest/bin/jest.js'), ...argumentos],
    { cwd: carpeta, encoding: 'utf8', stdio: ['ignore', salida, 'inherit'] },
  );
}

function listar(carpeta, argumentos) {
  const { status, stdout } = jest(
    carpeta,
    [...argumentos, '--listTests'],
    'pipe',
  );
  if (status !== 0) {
    throw new Error(`Jest no ha podido listar las pruebas de ${carpeta}`);
  }
  return stdout.split(/\r?\n/).filter(Boolean);
}

let correcto = true;
console.log(`Ficheros cambiados: ${cambiados.length}`);

for (const grupo of grupos) {
  const { nombre, carpeta, argumentos, ficheros, completo, omitir } = grupo;
  const seleccion = completo
    ? argumentos
    : [
        ...argumentos,
        '--findRelatedTests',
        ...ficheros.map((fichero) => resolve(fichero)),
      ];
  const elegidas =
    completo || ficheros.length > 0 ? listar(carpeta, seleccion) : [];
  if (elegidas.length === 0) {
    console.log(`\n${nombre}: ninguna`);
    continue;
  }

  const total = listar(carpeta, argumentos).length;
  console.log(`\n${nombre}: ${elegidas.length} de ${total} ficheros`);
  if (opciones.listar) {
    elegidas.sort().forEach((prueba) => console.log(`  ${prueba}`));
  } else if (omitir) {
    console.log(`  Sin ejecutar: ${omitir}`);
  } else {
    correcto = jest(carpeta, seleccion, 'inherit').status === 0 && correcto;
  }
}

if (cambiados.some((fichero) => DETRAS_DE_TRANSPORTISTAS.test(fichero))) {
  console.log(
    '\nJest no ve lo que va por HTTP. Si cambia una respuesta de la API que usa' +
      '\ntransportistas, ejecuta también Cypress en su carpeta: npm run test:browser',
  );
}

process.exitCode = correcto ? 0 : 1;
