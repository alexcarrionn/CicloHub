const { defineConfig } = require('cypress');

module.exports = defineConfig({
  allowCypressEnv: false,
  video: true,
  e2e: {
    baseUrl: `http://${process.env.HOST ?? '127.0.0.1'}:${process.env.PORT ?? '3005'}`,
    supportFile: 'cypress/support/commands.ts',
    specPattern: 'cypress/e2e/**/*.cy.ts',
  },
});
