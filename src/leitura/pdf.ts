import type * as PdfJs from 'pdfjs-dist'
import { separarMarcador, type Documento, type LinhaLida } from './linha'
import { pararDeVigiar, pdfPassaDoLimite, vigiarPdf } from './medir-pdf'
import { ehTitulo } from './vocabulario'

type Trecho = { x0: number; x1: number; y: number; tam: number; negrito: boolean; texto: string }
type Item = { str: string; transform: number[]; width: number; height: number; fontName: string }

/** Agrupa os pedaços de texto do PDF em trechos contínuos na mesma linha. */
function trechos(itens: Item[], negrito: (fonte: string) => boolean): Trecho[] {
  const ps = itens
    .filter((i) => i.str.trim())
    .map((i) => ({ x0: i.transform[4], x1: i.transform[4] + i.width, y: i.transform[5], tam: Math.hypot(i.transform[2], i.transform[3]) || i.height, negrito: negrito(i.fontName), texto: i.str }))
    .sort((a, b) => b.y - a.y || a.x0 - b.x0)
  const linhas: Trecho[][] = []
  for (const p of ps) {
    const l = linhas.findLast((g) => Math.abs(g[0].y - p.y) <= Math.max(g[0].tam, p.tam) * 0.3)
    if (l) l.push(p)
    else linhas.push([p])
  }
  const saida: Trecho[] = []
  for (const l of linhas) {
    l.sort((a, b) => a.x0 - b.x0)
    let atual: (Trecho & { letrasNegrito: number }) | undefined
    for (const p of l) {
      const vao = atual ? p.x0 - atual.x1 : 0
      const n = p.negrito ? p.texto.length : 0
      if (atual && vao < p.tam * 0.95) {
        const espaco = vao > p.tam * 0.12 || /\s$/.test(atual.texto) || /^\s/.test(p.texto)
        atual.texto = atual.texto.trimEnd() + (espaco ? ' ' : '') + p.texto.trimStart()
        atual.x1 = Math.max(atual.x1, p.x1)
        atual.tam = Math.max(atual.tam, p.tam)
        atual.letrasNegrito += n
      } else {
        if (atual) saida.push(atual)
        atual = { ...p, letrasNegrito: n }
      }
      atual.negrito = atual.letrasNegrito > atual.texto.length * 0.6
    }
    if (atual) saida.push(atual)
  }
  return saida
}

const MARCA_SOLTA = /^[•●▪■◦○∙·‣➢➤►✓✔\-–—*§Øü\uf0a7\uf0a8\uf0b7\uf0d8\uf0fc]$/

/** Procura um corredor vertical vazio que separe duas colunas de texto de verdade. */
function dividir(ts: Trecho[], nivel = 0): Trecho[][] {
  if (ts.length < 12 || nivel > 3) return [ts]
  const esq = Math.min(...ts.map((t) => t.x0))
  const dir = Math.max(...ts.map((t) => t.x1))
  const larg = dir - esq
  const ord = [...ts].sort((a, b) => b.y - a.y)
  let melhor: { nota: number; x: number; i: number; j: number } | undefined
  for (let f = 0.2; f <= 0.8; f += 0.01) {
    const x = esq + larg * f
    let ini = 0
    for (let k = 0; k <= ord.length; k++) {
      const cruza = k === ord.length || (ord[k].x0 < x && ord[k].x1 > x)
      if (!cruza) continue
      const faixa = ord.slice(ini, k)
      const a = faixa.filter((t) => t.x1 <= x)
      const b = faixa.filter((t) => t.x0 >= x)
      const letras = (g: Trecho[]) => g.reduce((s, t) => s + t.texto.length, 0) / (g.length || 1)
      // Datas alinhadas à direita não formam coluna: são poucas e curtas.
      // Linhas curtas à direita só valem como coluna se houver um título de seção ali, como "Contato" ou "Idiomas".
      const larga = letras(b) > 16 || (letras(b) > 6 && b.some((t) => ehTitulo(t.texto)))
      if (a.length >= 5 && b.length >= 5 && letras(a) > 9 && larga && !soDatas(a) && !soDatas(b)) {
        const folga = Math.min(...b.map((t) => t.x0)) - Math.max(...a.map((t) => t.x1))
        const nota = Math.min(a.length, b.length) + faixa.length * 0.5 + Math.min(folga, 40) * 0.05
        if (!melhor || nota > melhor.nota) melhor = { nota, x, i: ini, j: k }
      }
      ini = k + 1
    }
  }
  if (!melhor) return [ts]
  const { x, i, j } = melhor
  const faixa = ord.slice(i, j)
  return [
    ...(i ? dividir(ord.slice(0, i), nivel + 1) : []),
    ...dividir(faixa.filter((t) => t.x1 <= x), nivel + 1),
    ...dividir(faixa.filter((t) => t.x0 >= x), nivel + 1),
    ...(j < ord.length ? dividir(ord.slice(j), nivel + 1) : []),
  ]
}
const soDatas = (g: Trecho[]) => g.filter((t) => /\d{4}|atual|presente/i.test(t.texto) && t.texto.length < 30).length > g.length * 0.6

function emLinhas(bloco: Trecho[]): LinhaLida[] {
  const esq = Math.min(...bloco.map((t) => t.x0))
  const larg = Math.max(...bloco.map((t) => t.x1)) - esq || 1
  const grupos: Trecho[][] = []
  for (const t of [...bloco].sort((a, b) => b.y - a.y || a.x0 - b.x0)) {
    const g = grupos.at(-1)
    if (g && Math.abs(g[0].y - t.y) <= Math.max(g[0].tam, t.tam) * 0.3) g.push(t)
    else grupos.push([t])
  }
  let yAnterior: number | undefined
  return grupos.map((g) => {
    g.sort((a, b) => a.x0 - b.x0)
    const solta = g.length > 1 && MARCA_SOLTA.test(g[0].texto.trim())
    const corpo = solta ? g.slice(1) : g
    const { marcador, texto } = separarMarcador(corpo.map((t) => t.texto.trim()).join(' | '))
    const tam = Math.max(...corpo.map((t) => t.tam))
    const salto = yAnterior === undefined ? 9 : (yAnterior - g[0].y) / tam
    yAnterior = g[0].y
    return {
      texto: texto.replace(/\s+/g, ' ').trim(), negrito: corpo.every((t) => t.negrito), tamanho: tam, marcador: marcador || solta,
      x: corpo[0].x0 - esq + (marcador && !solta ? tam : 0), ocupa: (Math.max(...corpo.map((t) => t.x1)) - esq) / larg, salto,
    }
  })
}

const GRANDE = 'Este PDF é grande demais depois de aberto. Abra o arquivo, salve de novo em PDF ou Word e envie outra vez.'

/** Lê o PDF com dois limites de tamanho: um antes de abrir, que é rápido, e outro durante, que vale para qualquer formato. */
export async function lerPdf(dados: ArrayBuffer, pdfjs: Pick<typeof PdfJs, 'getDocument'>, extras: Record<string, unknown> = {}): Promise<Documento> {
  if (pdfPassaDoLimite(dados)) throw new Error(GRANDE)
  const medida = vigiarPdf()
  try {
    const documento = await abrirPdf(dados, pdfjs, extras)
    if (medida.passou) throw new Error(GRANDE) // o pdf.js tolera erros e devolveria um texto pela metade
    return documento
  } catch (e) {
    throw medida.passou ? new Error(GRANDE) : e
  } finally { pararDeVigiar() }
}

async function abrirPdf(dados: ArrayBuffer, pdfjs: Pick<typeof PdfJs, 'getDocument'>, extras: Record<string, unknown>): Promise<Documento> {
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(dados), fontExtraProperties: true, maxImageSize: 0, ...extras }).promise
  if (pdf.numPages > 30) throw new Error(`Este PDF tem ${pdf.numPages} páginas. Envie só o currículo, com até 30.`)
  const linhas: LinhaLida[] = []
  const links = new Set<string>()
  const avisos: string[] = []
  for (let n = 1; n <= pdf.numPages; n++) {
    const pagina = await pdf.getPage(n)
    const conteudo = await pagina.getTextContent()
    // Carrega os nomes das fontes, que indicam negrito. Se falhar por causa de uma imagem, o texto continua válido.
    await pagina.getOperatorList().catch(() => undefined)
    const nomes = new Map<string, string>()
    const nomeDaFonte = (f: string) => {
      if (!nomes.has(f)) {
        let nome = ''
        try { nome = (pagina.commonObjs.get(f) as { name?: string } | null)?.name ?? '' } catch { /* fonte sem nome */ }
        nomes.set(f, nome)
      }
      return nomes.get(f)!
    }
    const negrito = (f: string) => /bold|black|heavy|demi|(cm|sf|ec|lm)\w*bx/i.test(nomeDaFonte(f))
    const icone = (f: string) => /awesome|icon|material|symbol(?!mt)|glyph/i.test(nomeDaFonte(f))
    const itens = (conteudo.items as Item[]).filter((i) => 'str' in i && !icone(i.fontName))
    const ts = trechos(itens, negrito)
    if (ts.length) {
      const blocos = dividir(ts).filter((b) => b.length)
      if (blocos.length > 1 && !avisos.length) avisos.push('Seu currículo tem colunas. O texto foi colocado em ordem, mas confira se nada trocou de lugar.')
      blocos.forEach((b) => linhas.push(...emLinhas(b)))
    }
    for (const a of await pagina.getAnnotations()) if (typeof a.url === 'string') links.add(a.url)
  }
  await pdf.loadingTask.destroy()
  const letras = linhas.reduce((s, l) => s + l.texto.length, 0)
  if (letras < 80) throw new Error('Este PDF não tem texto que possa ser lido. Ele deve ser uma imagem ou uma digitalização. Envie o arquivo em Word ou preencha os campos à mão.')
  return { linhas: linhas.filter((l) => l.texto), links: [...links], avisos }
}
