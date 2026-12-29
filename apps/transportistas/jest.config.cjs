// La sesión lo necesita para arrancar. Solo se usa en las pruebas.
process.env.SESSION_SECRET ??= 'secreto-de-prueba';
// Las pruebas corren siempre en UTC, sea cual sea la hora del ordenador. Así,
// las que comprueban que el informe cuenta los meses en hora de Madrid fallan
// si el código usa la zona del sistema (en un PC con hora española no se notaría).
process.env.TZ = 'UTC';

module.exports = {
  rootDir: '.',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testRegex: '(?:\\.spec|\\.e2e-spec|\\.test)\\.ts$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  setupFilesAfterEnv: ['<rootDir>/test/setup-jest-dom.ts'],
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.spec.ts'],
  coverageDirectory: './coverage',
  // Rutas desde la raíz del repositorio, para que Codecov encuentre los ficheros.
  coverageReporters: ['text', ['lcov', { projectRoot: '../..' }]],
};
