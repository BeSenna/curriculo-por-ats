/** Roda em segundo plano (Web Worker): lê o PDF sem congelar a tela. Quem chama é `segundo-plano.ts`. */
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
// @ts-expect-error o módulo não publica tipos
import * as trabalhador from 'pdfjs-dist/legacy/build/pdf.worker.mjs'
import { lerPdf } from './pdf'

;(globalThis as Record<string, unknown>).pdfjsWorker = trabalhador

/** Chamada pelo código do `blob:`. A conversa usa uma porta própria, porque o pdf.js também escuta as mensagens gerais deste processo. */
;(globalThis as Record<string, unknown>).atender = (porta: MessagePort) => {
  porta.onmessage = async ({ data }: MessageEvent<ArrayBuffer>) => {
    try { porta.postMessage({ documento: await lerPdf(data, pdfjs as never, { verbosity: 0, disableFontFace: true }) }) }
    catch (erro) { porta.postMessage({ erro: erro instanceof Error ? erro.message : String(erro) }) }
  }
  porta.postMessage({ pronto: true })
}
