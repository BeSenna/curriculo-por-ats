import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Curriculo } from '../src/dominio/curriculo'
import { AREAS, ATS, atsPeloEndereco, buscarArea, buscarAts } from '../src/regras/dados'
import { protegerPdf } from '../protecao-pdf'
import { limparTexto, semEmoji } from '../src/dominio/texto'
import { avisos } from '../src/regras/avisos'
import { exemploDaArea } from '../src/regras/exemplos'
import { montar } from '../src/regras/montar'
import { corpoLatex, escapar, gerarLatex } from '../src/saida/latex'

type Modelo = { area: string; curriculo: Curriculo; comDias: Curriculo; esperado: Record<string, string[]> }
const modelos: Modelo[] = JSON.parse(readFileSync('testes/fixtures/modelos.json', 'utf8'))
// Nos modelos, a sigla AWS é explicada na primeira vez que aparece; aqui o texto é o da pessoa.
const semSigla = (l: string[]) => l.map((t) => t.replaceAll('Amazon Web Services (AWS)', 'AWS'))

describe('estrutura igual à dos 288 modelos revisados', () => {
  for (const m of modelos)
    for (const ats of ATS)
      it(`${m.area} / ${ats.nome}`, () => {
        const linhas = montar(ats.datasCompletas ? m.comDias : m.curriculo, ats, buscarArea(m.area))
        expect(semSigla(linhas.map((l) => l.texto))).toEqual(semSigla(m.esperado[ats.id]))
      })
})

describe('plataforma pelo endereço da vaga', () => {
  it.each([
    ['https://empresa.gupy.io/jobs/123', 'gupy'],
    ['jobs.lever.co/empresa/abc', 'lever'],
    ['https://boards.greenhouse.io/x', 'greenhouse'],
    ['https://acme.wd5.myworkdayjobs.com/pt-BR/x', 'workday'],
    ['https://www.vagas.com.br/vagas/v1', 'vagas-com'],
    ['https://gupy.io.golpe.com/x', undefined],
    ['texto qualquer', undefined],
    // Encurtadores e vaga do Greenhouse no site da própria empresa.
    ['https://grnh.se/abc123', 'greenhouse'],
    ['https://smrtr.io/4TSPG', 'smartrecruiters'],
    ['https://empresa.com/vagas?gh_jid=6545544', 'greenhouse'],
    ['https://empresa.gupy.io/jobs/1?gh_jid=2', 'gupy'],
    ['https://empresa.com/vagas?gh_jid=', undefined],
    // Link no meio de um texto.
    ['Vaga: https://empresa.gupy.io/jobs/123', 'gupy'],
    ['Vaga:https://empresa.gupy.io/jobs/123.', 'gupy'],
    ['Dev Jr. na Empresa S.A.\nInscrição (https://jobs.lever.co/x/1), até sexta.', 'lever'],
    ['  EMPRESA.GUPY.IO/jobs/1  ', 'gupy'],
    // Nome parecido não basta.
    ['https://app.bullhornstaffing.com/x', 'bullhorn'],
    ['https://bullhorn-bar.com/vaga', undefined],
    ['https://fakegupy.io/1', undefined],
    ['https://minhasvagas.com.br/1', undefined],
    ['https://gupyxio.com/1', undefined],
    ['https://www.linkedin.com/jobs/view/1', undefined],
    ['https://site.com/?ir=https://empresa.gupy.io', undefined],
    ['', undefined],
  ])('%s', (url, id) => expect(atsPeloEndereco(url)?.id).toBe(id))
})

describe('estrutura conforme a documentação', () => {
  const texto = (id: string, c: Partial<Curriculo>) => montar({ ...modelos[0].curriculo, ...c }, buscarAts(id)!, buscarArea('administrativo')).map((l) => l.texto)
  it('Recrutei: competências comportamentais entram, logo depois das habilidades', () => {
    const t = texto('recrutei', { competencias: ['Organização: controlei prazos'] })
    expect(t.indexOf('Organização: controlei prazos')).toBeGreaterThan(t.indexOf('Habilidades'))
    expect(t.indexOf('Organização: controlei prazos')).toBeLessThan(t.indexOf('Experiência Profissional'))
  })
  it('Vagas.com: curso vai com a formação, certificado fica no fim, e nada some', () => {
    const itens = ['Curso de Excel', 'cursos livres de redação', 'Minicurso: oratória', 'Cursor avançado', 'ITIL 4 Foundation', 'Certificado do curso de vendas']
    const t = texto('vagas-com', { certificacoes: itens })
    const fim = t.indexOf('Informações Complementares')
    expect(itens.map((i) => t.filter((x) => x === i).length)).toEqual([1, 1, 1, 1, 1, 1])
    expect(itens.map((i) => t.indexOf(i) < fim)).toEqual([true, true, true, false, false, false])
    expect(texto('vagas-com', { formacoes: [], certificacoes: ['Curso de Excel'] })).toContain('Formação Acadêmica e Complementar')
    expect(texto('greenhouse', { certificacoes: itens }).indexOf('Curso de Excel')).toBeGreaterThan(texto('greenhouse', { certificacoes: itens }).indexOf('Cursos e Certificações'))
  })
})

describe('dicas por área', () => {
  it('o exemplo da área segue os modelos revisados, com dia só onde a plataforma pede', () => {
    for (const m of modelos) for (const ats of ATS) expect(exemploDaArea(m.area, ats)).toEqual(ats.datasCompletas ? m.comDias : m.curriculo)
  })
})

describe('LaTeX', () => {
  it('protege símbolos e descarta o que o pdfLaTeX não aceita', () => {
    expect(escapar('C# & 30% de R$ 5_0 {x} \\ 😀 “ok”')).toBe('C\\# \\& 30\\% de R\\$ 5\\_0 \\{x\\} \\textbackslash{}  \\textquotedblleft{}ok\\textquotedblright{}')
  })
  it('protege colchete, crase e apóstrofo, que mudam de sentido no LaTeX', () => {
    expect(escapar("[a] `b'")).toBe('{[}a{]} \\textasciigrave{}b\\textquotesingle{}')
  })
  it('abre e fecha todas as listas', () => {
    for (const m of modelos) for (const ats of ATS) {
      const t = gerarLatex(montar(m.curriculo, ats, buscarArea(m.area)), ats, m.curriculo.nome)
      expect(t.split('\\begin{itemize}').length).toBe(t.split('\\end{itemize}').length)
      expect(corpoLatex(montar(m.curriculo, ats, buscarArea(m.area)))).not.toMatch(/undefined/)
    }
  })
})

describe('nada some em silêncio', () => {
  it('avisa toda seção preenchida que não chega ao arquivo', () => {
    for (const m of modelos) for (const ats of ATS) {
      const area = buscarArea(m.area)
      const c = { ...m.curriculo, objetivo: 'marca objetivo', competencias: ['marca competencias'], disponibilidade: ['marca disponibilidade'] }
      const texto = montar(c, ats, area).map((l) => l.texto).join(' ')
      const perdidas = ['objetivo', 'competencias', 'disponibilidade'].filter((s) => !texto.includes(`marca ${s}`))
      expect(avisos(c, ats, area).filter((a) => a.nivel === 'fora').length, `${m.area} / ${ats.nome}`).toBe(perdidas.length)
    }
  })
  it('os exemplos não têm seção perdida', () => {
    for (const m of modelos) for (const ats of ATS) expect(montar(exemploDaArea(m.area, ats), ats, buscarArea(m.area)).length).toBeGreaterThan(10)
  })
})

describe('avisos', () => {
  const base = modelos[0].curriculo
  const gupy = ATS.find((a) => a.id === 'gupy')!
  it('ficha em branco não gera erro', () => {
    const c = { ...base, experiencias: [...base.experiencias, { cargo: '', empresa: '', inicio: '', fim: '', local: '', itens: [] }] }
    expect(avisos(c, gupy)).toEqual(avisos(base, gupy))
  })
  it('não repete o mesmo aviso', () => {
    const e = { cargo: 'Vendedor', empresa: '', inicio: '01/2020', fim: 'Atual', local: '', itens: ['x'] }
    const textos = avisos({ ...base, experiencias: [e, { ...e }] }, gupy).map((a) => a.texto)
    expect(new Set(textos).size).toBe(textos.length)
  })
  it('na Gupy, encontra data também na descrição de projeto', () => {
    const c = { ...base, projetos: [{ nome: 'P', tipo: '', inicio: '01/2024', fim: '02/2024', local: '', itens: ['Entregue em 02/2024'] }] }
    expect(avisos(c, gupy).some((a) => a.texto.includes('tire as datas'))).toBe(true)
  })
  it('o registro profissional não se confunde com o endereço de um perfil', () => {
    const area = buscarArea('engenharia-civil')!
    const pede = (links: string[]) => avisos({ ...base, titulo: 'Engenheira', links }, gupy, area).some((a) => a.texto.includes('registro profissional'))
    expect(pede(['github.com/crearte'])).toBe(true)
    expect(pede(['CREA-MG 000000'])).toBe(false)
  })
})

describe('limpeza de texto', () => {
  it('tira controles e ícones, sem mudar palavras', () => {
    expect(limparTexto('of\u0002icina \u200bcafe\u0301 \ufb01m 2019\u20112020')).toBe('oficina café fim 2019-2020')
    expect(semEmoji('🚀 Vendas ® 2024')).toBe('Vendas ® 2024')
    expect(semEmoji('👩🏽‍💻 Dev 🇧🇷 1️⃣')).toMatch(/^\u200d? ?Dev 1$/)
  })
  it('no LaTeX, troca a letra sem suporte em vez de sumir com ela', () => {
    expect(escapar('Ionuș 2019‑2020 10−5')).toBe('Ionus 2019-2020 10-5')
  })
})

it('comando do LaTeX escrito no currículo vira texto comum', () => {
  const t = gerarLatex([{ tipo: 'item', texto: 'x}\\input{arquivo}\\csname ^^5c', secao: 'habilidades' }], buscarAts('gupy')!, 'Ana}\\input{arquivo}')
  const corpo = t.slice(t.indexOf('\\hypersetup'))
  expect(corpo).not.toMatch(/\\(input|csname)|\^\^/)
  expect(corpo).toContain('\\textbackslash{}input\\{arquivo\\}')
})

it('aponta data que não existe e período invertido', () => {
  const base = modelos[0].curriculo
  const com = (inicio: string, fim: string) => avisos({ ...base, experiencias: [{ ...base.experiencias[0], inicio, fim }] }, buscarAts('gupy')!).map((a) => a.texto).join(' ')
  expect(com('13/2020', '02/2021')).toContain('não existe')
  expect(com('05/2021', '02/2020')).toContain('o fim vem antes do início')
  expect(com('05/2020', 'Atual')).not.toMatch(/não existe|antes do início/)
  for (const m of modelos) for (const c of [m.curriculo, m.comDias]) expect(avisos(c, buscarAts('gupy')!).map((a) => a.texto).join(' ')).not.toMatch(/não existe|antes do início/)
})

describe('limite dentro do pdf.js', () => {
  const codigo = readFileSync('node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs', 'utf8')
  it('encaixa na versão instalada', () => { expect(protegerPdf(codigo).split('medidaPdf').length - 1).toBe(7) })
  it('para a montagem se a biblioteca mudar', () => { expect(() => protegerPdf(codigo.replace('const buffer2', 'const outro'))).toThrow('O pdf.js mudou') })
})

it('áreas e plataformas aparecem em ordem alfabética', () => {
  expect(ATS.map((a) => a.nome)).toEqual(['Abler', 'Bullhorn', 'Greenhouse', 'Gupy', 'InHire', 'Lever', 'Quickin', 'Recrutei', 'SmartRecruiters', 'Sólides', 'Vagas.com', 'Workday'])
  expect(AREAS.at(-1)!.nome).toBe('Outra área')
  const areas = AREAS.filter((a) => !a.geral).map((a) => a.nome)
  expect(areas).toEqual([...areas].sort((a, b) => a.localeCompare(b, 'pt-BR')))
})
