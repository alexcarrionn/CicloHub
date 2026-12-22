// La sesión lo necesita para arrancar. Solo se usa en las pruebas.
process.env.SESSION_SECRET ??= 'secreto-de-prueba';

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
};
