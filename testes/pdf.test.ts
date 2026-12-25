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
