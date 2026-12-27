import { inflateSync } from 'node:zlib'
import { paraPdf } from '../src/dominio/texto'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import { AREAS, ATS } from '../src/regras/dados'
import { exemploDaArea } from '../src/regras/exemplos'
import { montar } from '../src/regras/montar'
import { gerarPdf } from '../src/saida/pdf'

const paginas = (pdf: Buffer) => pdf.toString('latin1').match(/\/Type \/Page\b(?!s)/g)?.length

describe('PDF', () => {
  for (const ats of ATS) it(`os exemplos da ${ats.nome} cabem em uma página`, async () => {
    for (const area of AREAS) {
      const b = await gerarPdf(montar(exemploDaArea(area.slug, ats), ats, area), ats, '')
      expect(paginas(Buffer.from(await b.arrayBuffer())), area.nome).toBe(1)
    }
  })
})

it('em currículo longo, nenhum título fica sozinho no fim da página', async () => {
  const area = AREAS.find((a) => a.slug === 'vendas')!
  for (const id of ['gupy', 'lever', 'workday', 'vagas-com']) for (let n = 3; n <= 14; n++) {
    const ats = ATS.find((a) => a.id === id)!
    const b = exemploDaArea('vendas', ats)
    const experiencias = Array.from({ length: n }, (_, i) => ({ ...b.experiencias[0], cargo: `Cargo ${i}`, empresa: `Empresa ${i} Ltda.`, itens: Array.from({ length: 1 + ((i * 7 + n) % 4) }, (_, k) => `Atividade ${k} com um texto de tamanho médio para ocupar a linha inteira do currículo e às vezes quebrar.`) }))
    const linhas = montar({ ...b, experiencias }, ats, area)
    const titulos = new Set(linhas.filter((l) => l.tipo === 'secao' || l.tipo === 'cargo').map((l) => l.texto))
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(await (await gerarPdf(linhas, ats, '')).arrayBuffer()), verbosity: 0 }).promise
    for (let p = 1; p < pdf.numPages; p++) {
      const itens = (await (await pdf.getPage(p)).getTextContent()).items as { str: string; transform: number[] }[]
      const y = Math.min(...itens.filter((i) => i.str.trim()).map((i) => i.transform[5]))
      const ultima = itens.filter((i) => Math.abs(i.transform[5] - y) < 1).map((i) => i.str).join('').trim()
      expect(titulos.has(ultima), `${id}, ${n} empregos, página ${p}: ${ultima}`).toBe(false)
    }
  }
}, 60_000)

it('letras como "fi" e "fl" saem separadas, para nenhum leitor perder uma delas', async () => {
  const ats = ATS.find((a) => a.id === 'solides')!
  const pdf = Buffer.from(await (await gerarPdf([{ tipo: 'texto', texto: 'profissional fluxo oficina afluente efeito offline', secao: 'resumo' }], ats, '')).arrayBuffer())
  const texto = pdf.toString('latin1')
  let mapas = ''
  for (const m of texto.matchAll(/stream\r?\n/g)) { try { mapas += inflateSync(pdf.subarray(m.index + m[0].length, pdf.indexOf('endstream', m.index))).toString('latin1') } catch { /* não é compactado */ } }
  expect(mapas).toContain('beginbf')
  expect(mapas).not.toMatch(/<0066 ?00(66|69|6c)/i)
})

describe('letras e símbolos que a fonte não tem', () => {
  const ler = async (texto: string) => {
    const pdf = await (await gerarPdf([{ tipo: 'texto', texto, secao: 'resumo' }], ATS.find((a) => a.id === 'gupy')!, '')).arrayBuffer()
    const d = await pdfjs.getDocument({ data: new Uint8Array(pdf), verbosity: 0 }).promise
    let t = ''
    for (let n = 1; n <= d.numPages; n++) t += (await (await d.getPage(n)).getTextContent()).items.map((i) => ('str' in i ? i.str : '')).join('')
    return t
  }
  it('nunca deixa quadrado vazio', async () => {
    expect(await ler('A → B ★★★☆☆ ✓ feito ▪ item ➤ fim 山田 😀')).toBe('A -> B feito item fim')
    expect(await ler('Łukasz Nguyễn Иван Ñandú “x” – € 5 ≥ 3 • ½')).toBe('Łukasz Nguyễn Иван Ñandú “x” – € 5 ≥ 3 • ½')
  })
  it('tudo o que o filtro aceita existe mesmo na fonte', async () => {
    const aceitos = Array.from({ length: 0x2700 - 0x21 }, (_, i) => String.fromCodePoint(i + 0x21)).filter((c) => paraPdf(c) === c)
    expect(aceitos.length).toBeGreaterThan(700)
    expect(await ler(aceitos.join(' '))).not.toContain('\u0000')
  })
})
