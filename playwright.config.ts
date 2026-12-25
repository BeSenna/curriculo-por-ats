import { defineConfig } from '@playwright/test'

/**
 * `npm run test:e2e` usa só o Chrome. Os outros são escolhidos pelo nome: npx playwright test --project=firefox
 * O Brave não vem com o Playwright: informe onde ele está instalado em BRAVE. O mesmo vale para o Opera, em OPERA.
 */
const instalado = (name: string, caminho?: string) => (caminho ? [{ name, use: { launchOptions: { executablePath: caminho } } }] : [])

export default defineConfig({
  testDir: 'testes/e2e',
  timeout: 60_000,
  use: { baseURL: 'http://localhost:4173', acceptDownloads: true },
  projects: [
    { name: 'chrome', use: { channel: 'chrome' } },
    { name: 'edge', use: { channel: 'msedge' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    ...instalado('brave', process.env.BRAVE),
    ...instalado('opera', process.env.OPERA),
  ],
  webServer: { command: 'npx vite preview --port 4173', url: 'http://localhost:4173', reuseExistingServer: true },
})
