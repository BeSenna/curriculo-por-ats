import { carregar } from '../dominio/carregar'
import { interpretar } from './interpretar'
import type { Documento } from './linha'
import { lerPdf } from './pdf'
import { lerWord } from './word'

const LIMITE = 10 * 1024 * 1024

const LIMITE_ABERTO = 60 * 1024 * 1024 // com imagens
const LIMITE_XML = 6 * 1024 * 1024 // só texto e formatação: um currículo longo não chega a 1 MB

/** O que não for imagem nem fonte conta como texto. O nome não basta: vale também o primeiro byte, que em XML é "<", espaço ou marca de codificação. */
const IMAGEM = /^word\/(media|fonts|embeddings)\//
const INICIO_DE_TEXTO = [0x3c, 0xef, 9, 10, 13, 32]

/** Leitura em partes do JSZip, que a biblioteca não descreve nos tipos. */
type Fluxo = { on: (evento: string, f: (d: Uint8Array) => void) => Fluxo; pause: () => void; resume: () => void }

/**
 * Descompacta em partes, só para medir, e para ao passar do limite. Não confia no tamanho que o arquivo declara:
 * um .docx de 1 MB pode esconder gigabytes e mentir sobre isso.
 */
export async function passaDoLimite(dados: ArrayBuffer): Promise<boolean> {
  const { default: JSZip } = await carregar(() => import('jszip'))
  const zip = await JSZip.loadAsync(dados)
  let total = 0
  let xml = 0
  for (const parte of Object.values(zip.files)) {
    if (parte.dir) continue
    let texto: boolean | undefined
    const passou = await new Promise<boolean>((ok) => {
      const fluxo = (parte as unknown as { internalStream: (t: 'uint8array') => Fluxo }).internalStream('uint8array')
      fluxo
        .on('data', (d) => { if (d.length) texto ??= !IMAGEM.test(parte.name) || INICIO_DE_TEXTO.includes(d[0]); total += d.length; if (texto) xml += d.length; if (total > LIMITE_ABERTO || xml > LIMITE_XML) { fluxo.pause(); ok(true) } })
        .on('end', () => ok(false))
        .on('error', () => ok(false)) // danificado: quem explica é a leitura
        .resume()
    })
    if (passou) return true
  }
  return false
}

/** Dez páginas cheias têm uns 30 mil caracteres. Muito acima disso não é currículo, e a tela ficaria lenta. */
export function semExagero(d: Documento): Documento {
  if (d.linhas.length > 5000 || d.linhas.reduce((s, l) => s + l.texto.length, 0) > 150_000) throw new Error('O arquivo tem texto demais para um currículo. Confira se escolheu o arquivo certo.')
  return d
}

const DO_LIBREOFFICE = 'Este é o formato do LibreOffice (.odt), que ainda não é lido aqui. Abra o arquivo, vá em Arquivo > Salvar como, escolha "Documento do Word (.docx)" e envie o novo arquivo.'

/** O que já dá para explicar só pelo nome do arquivo. */
export function formatoRecusado(nome: string): string | undefined {
  if (/\.doc$/i.test(nome)) return 'Este é o formato antigo do Word (.doc). Abra o arquivo, salve como .docx e envie de novo.'
  if (/\.(odt|ott)$/i.test(nome)) return DO_LIBREOFFICE
  return undefined
}

/** Lê o arquivo escolhido. Tudo acontece no navegador: nada é enviado. */
export async function lerArquivo(arquivo: File) {
  const nome = arquivo.name.toLowerCase()
  if (arquivo.size > LIMITE) throw new Error('O arquivo tem mais de 10 MB. Envie uma versão menor.')
  const recusa = formatoRecusado(nome)
  if (recusa) throw new Error(recusa)
  const dados = await arquivo.arrayBuffer()
  // Vale o conteúdo, não a extensão: há PDF salvo como .docx e vice-versa.
  const comeco = new TextDecoder('latin1').decode(dados.slice(0, 1024))
  // Pelo conteúdo: um .odt renomeado para .docx continua sendo .odt.
  if (comeco.startsWith('PK') && comeco.includes('mimetypeapplication/vnd.oasis.opendocument')) throw new Error(DO_LIBREOFFICE)
  const aceito = /\.(pdf|docx)$/.test(nome)
  if (aceito && comeco.startsWith('PK')) {
    if (await passaDoLimite(dados)) throw new Error('O arquivo é grande demais depois de aberto. Tire as imagens, salve de novo e envie outra vez.')
    const { default: mammoth } = await carregar(() => import('mammoth'))
    const { default: JSZip } = await carregar(() => import('jszip'))
    return interpretar(semExagero(await lerWord(dados, mammoth as never, DOMParser, JSZip)))
  }
  if (aceito && comeco.includes('%PDF')) {
    const { lerEmSegundoPlano } = await carregar(() => import('./segundo-plano'))
    const documento = await lerEmSegundoPlano(dados)
    if (documento) return interpretar(semExagero(documento))
    // Navegador sem segundo plano: lê junto com a tela.
    const [pdfjs, trabalhador] = await carregar(() => Promise.all([import('pdfjs-dist/legacy/build/pdf.mjs'), // @ts-expect-error o módulo não publica tipos
      import('pdfjs-dist/legacy/build/pdf.worker.mjs')]))
    ;(globalThis as Record<string, unknown>).pdfjsWorker = trabalhador
    return interpretar(semExagero(await lerPdf(dados, pdfjs as never, { verbosity: 0 })))
  }
  if (aceito) throw new Error('Este arquivo está vazio ou danificado. Abra o original, salve de novo e envie outra vez.')
  throw new Error('Formato não aceito. Envie um arquivo PDF ou Word (.docx).')
}
