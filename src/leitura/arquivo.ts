import { interpretar } from './interpretar'
import { lerPdf } from './pdf'
import { lerWord } from './word'

const LIMITE = 10 * 1024 * 1024

const LIMITE_ABERTO = 60 * 1024 * 1024

/** Leitura em partes do JSZip, que a biblioteca não descreve nos tipos. */
type Fluxo = { on: (evento: string, f: (d: Uint8Array) => void) => Fluxo; pause: () => void; resume: () => void }

/**
 * Descompacta em partes, só para medir, e para ao passar do limite. Não confia no tamanho que o arquivo declara:
 * um .docx de 1 MB pode esconder gigabytes e mentir sobre isso.
 */
export async function passaDoLimite(dados: ArrayBuffer, limite = LIMITE_ABERTO): Promise<boolean> {
  const { default: JSZip } = await import('jszip')
  const zip = await JSZip.loadAsync(dados)
  let total = 0
  for (const parte of Object.values(zip.files)) {
    if (parte.dir) continue
    const passou = await new Promise<boolean>((ok) => {
      const fluxo = (parte as unknown as { internalStream: (t: 'uint8array') => Fluxo }).internalStream('uint8array')
      fluxo
        .on('data', (d) => { total += d.length; if (total > limite) { fluxo.pause(); ok(true) } })
        .on('end', () => ok(false))
        .on('error', () => ok(false)) // danificado: quem explica é a leitura
        .resume()
    })
    if (passou) return true
  }
  return false
}

/** Lê o arquivo escolhido. Tudo acontece no navegador: nada é enviado. */
export async function lerArquivo(arquivo: File) {
  const nome = arquivo.name.toLowerCase()
  if (arquivo.size > LIMITE) throw new Error('O arquivo tem mais de 10 MB. Envie uma versão menor.')
  if (nome.endsWith('.doc')) throw new Error('Este é o formato antigo do Word (.doc). Abra o arquivo, salve como .docx e envie de novo.')
  const dados = await arquivo.arrayBuffer()
  // Vale o conteúdo, não a extensão: há PDF salvo como .docx e vice-versa.
  const comeco = new TextDecoder('latin1').decode(dados.slice(0, 1024))
  const aceito = /\.(pdf|docx)$/.test(nome)
  if (aceito && comeco.startsWith('PK')) {
    if (await passaDoLimite(dados)) throw new Error('O arquivo é grande demais depois de aberto. Tire as imagens, salve de novo e envie outra vez.')
    const { default: mammoth } = await import('mammoth')
    return interpretar(await lerWord(dados, mammoth as never, DOMParser))
  }
  if (aceito && comeco.includes('%PDF')) {
    const [pdfjs, trabalhador] = await Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), // @ts-expect-error o módulo não publica tipos
      import('pdfjs-dist/legacy/build/pdf.worker.mjs')])
    ;(globalThis as Record<string, unknown>).pdfjsWorker = trabalhador
    return interpretar(await lerPdf(dados, pdfjs as never, { verbosity: 0 }))
  }
  if (aceito) throw new Error('Este arquivo está vazio ou danificado. Abra o original, salve de novo e envie outra vez.')
  throw new Error('Formato não aceito. Envie um arquivo PDF ou Word (.docx).')
}
