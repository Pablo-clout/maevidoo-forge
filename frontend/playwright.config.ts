import { existsSync } from 'node:fs';
import { defineConfig, devices } from '@playwright/test';

// The cloud container ships its own Chromium; elsewhere Playwright's installed browser is used.
const CHROMIUM_LOCAL = '/opt/pw-browsers/chromium';
const executablePath = process.env['PW_CHROMIUM'] ?? (existsSync(CHROMIUM_LOCAL) ? CHROMIUM_LOCAL : undefined);

/**
 * User journeys at 360 px. The API is simulated in the browser (`page.route`) after the contract
 * of epics/planned/recettes/T01/task.md § Shared shapes: the dev server needs no backend.
 */
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4200',
    trace: 'off',
    ...devices['Pixel 5'],
    viewport: { width: 360, height: 740 },
    launchOptions: executablePath ? { executablePath } : {},
  },
  webServer: {
    command: 'npm start',
    url: 'http://localhost:4200',
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
