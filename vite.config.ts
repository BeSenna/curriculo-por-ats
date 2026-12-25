import { createHash } from 'node:crypto'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'
import { protecaoPdf } from './protecao-pdf'

/**
 * Política de segurança do site publicado. Mesmo que uma biblioteca tenha uma falha, o navegador
 * impede código de fora e qualquer envio de dados: `connect-src 'none'` é a garantia de que o currículo não sai.
 */
const politica = (): Plugin => ({
  name: 'politica-de-seguranca',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler(bruto) {
      const html = bruto.replaceAll('\r\n', '\n') // no Windows, a quebra de linha mudaria a assinatura do script
      const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`)
      const regras = [
        "default-src 'none'", `script-src 'self' ${scripts.join(' ')}`, "style-src 'self' 'unsafe-inline'", "font-src 'self' data: blob:",
        "img-src 'self' data: blob:", "connect-src 'none'", "form-action 'none'", "base-uri 'none'", "object-src 'none'", "worker-src blob:",
      ]
      return html.replace(/(<meta charset="utf-8" \/>)/i, `$1\n    <meta http-equiv="Content-Security-Policy" content="${regras.join('; ')}" />\n    <meta name="referrer" content="no-referrer" />`)
    },
  },
})

export default defineConfig(({ mode }) => ({
  base: './', // funciona em qualquer pasta do GitHub Pages
  // A prévia hospedada tem a política dela.
  plugins: [react(), tailwindcss(), protecaoPdf(), ...(mode === 'previa' ? [] : [politica()])],
  build: { outDir: mode === 'previa' ? 'dist-previa' : 'dist', chunkSizeWarningLimit: 2500, license: { fileName: 'licencas.txt' } },
  worker: { format: 'es', plugins: () => [protecaoPdf()] },
  test: { include: ['testes/**/*.test.ts'], testTimeout: 30000 },
}))
