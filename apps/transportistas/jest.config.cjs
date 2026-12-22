// La sesión lo necesita para arrancar. Solo se usa en las pruebas.
process.env.SESSION_SECRET ??= 'secreto-de-prueba';

module.exports = {
  rootDir: '.',
  roots: ['<rootDir>/src', '<rootDir>/test'],
  testRegex: '.*(?:\\.spec\\.ts|\\.test\\.js)$',
  transform: {
    '^.+\\.ts$': 'ts-jest',
  },
  moduleFileExtensions: ['js', 'json', 'ts'],
  testEnvironment: 'node',
  collectCoverageFrom: ['src/**/*.ts', '!src/main.ts', '!src/**/*.spec.ts'],
  coverageDirectory: './coverage',
};
