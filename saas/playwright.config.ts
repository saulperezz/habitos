import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// Las credenciales de prueba1 y prueba2 viven en .env.e2e.local (no se sube; quickstart §0).
if (existsSync('.env.e2e.local')) process.loadEnvFile('.env.e2e.local');

export default defineConfig({
  testDir: 'e2e',
  testMatch: ['*.spec.ts', 'sembrar-referencias.setup.ts'],
  // Las pruebas de prueba2 escriben: una a una.
  workers: 1,
  fullyParallel: false,
  reporter: 'list',
  use: {
    baseURL: process.env.BASE_URL ?? 'http://localhost:3000',
    ...devices['Desktop Chrome'],
    trace: 'off',
  },
  snapshotPathTemplate: 'e2e/capturas-master/{testFilePath}/{arg}{ext}',
  expect: { toHaveScreenshot: { animations: 'disabled', maxDiffPixels: 0 } },
  projects: [
    { name: 'setup', testMatch: /auth\.setup\.ts/, testDir: 'e2e' },
    { name: 'chromium', testMatch: /(.*\.spec|sembrar-referencias\.setup)\.ts/, dependencies: ['setup'] },
  ],
});
