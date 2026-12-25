import type { Plugin } from 'vite'

/**
 * Coloca um limite dentro do pdf.js, no ponto por onde passa todo conteúdo descompactado. Assim ele vale para qualquer
 * tipo de compactação e para PDF com senha de permissão, que não dá para medir por fora. Quem conta é `src/leitura/medir-pdf.ts`.
 *
 * Se uma versão nova do pdf.js mudar estes trechos, a montagem do site para com erro, para a proteção não sumir calada.
 */
const TROCAS: { de: string; para: string; vezes: number }[] = [
  // Toda descompactação cresce por aqui.
  { de: 'const buffer2 = new Uint8Array(size);', para: 'globalThis.medidaPdf?.somar(size - buffer.byteLength);\n    const buffer2 = new Uint8Array(size);', vezes: 1 },
  // O descompactador do navegador não para no meio. Sem ele, o pdf.js usa o próprio, que passa pela linha acima.
  { de: 'new DecompressionStream(name)', para: 'new (globalThis.medidaPdf ? null : DecompressionStream)(name)', vezes: 1 },
  // Brotli e imagens não passam pela conta. Imagem não tem texto, e Brotli quase não existe em PDF.
  { de: 'const decodedData = BrotliDecode(', para: "globalThis.medidaPdf?.recusar();\n    const decodedData = BrotliDecode(", vezes: 1 },
  { de: '  decodeImage(bytes) {', para: '  decodeImage(bytes) {\n    globalThis.medidaPdf?.recusar();', vezes: 1 },
  { de: 'async decodeImage(bytes, length, _decoderOptions) {', para: 'async decodeImage(bytes, length, _decoderOptions) {\n    globalThis.medidaPdf?.recusar();', vezes: 2 },
  { de: 'async decodeImage(bytes, _length, decoderOptions) {', para: 'async decodeImage(bytes, _length, decoderOptions) {\n    globalThis.medidaPdf?.recusar();', vezes: 1 },
]

export function protegerPdf(codigo: string): string {
  for (const { de, para, vezes } of TROCAS) {
    const n = codigo.split(de).length - 1
    if (n !== vezes) throw new Error(`O pdf.js mudou: esperava ${vezes} vez(es) "${de}" e achei ${n}. Revise protecao-pdf.ts antes de atualizar a biblioteca.`)
    codigo = codigo.replaceAll(de, () => para)
  }
  return codigo
}

export const protecaoPdf = (): Plugin => ({
  name: 'protecao-pdf',
  transform(codigo, id) {
    if (!/pdfjs-dist\/legacy\/build\/pdf\.worker\.mjs/.test(id.replaceAll('\\', '/'))) return
    return { code: protegerPdf(codigo), map: null }
  },
})
