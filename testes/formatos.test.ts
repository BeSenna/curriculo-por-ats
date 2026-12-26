import { describe, expect, it } from 'vitest'
import { interpretar } from '../src/leitura/interpretar'
import { avisos } from '../src/regras/avisos'
import { buscarAts } from '../src/regras/dados'

/** Combina aparências de título, cabeçalhos de emprego e de curso comuns em currículos reais. Dados fictícios. */
type L = { texto: string; negrito?: boolean; tamanho?: number; salto?: number; marcador?: boolean }
const linha = ({ texto, negrito = false, tamanho = 10, salto = 1.3, marcador = false }: L) => ({ texto, negrito, tamanho, salto, marcador, x: marcador ? 20 : 0, ocupa: Math.min(1, texto.length / 110) })

const TITULOS: Record<string, (t: string) => L> = {
  'maiúsculas em negrito, do tamanho do texto': (t) => ({ texto: t.toUpperCase(), negrito: true, salto: 2.4 }),
  'maiúsculas maiores, sem negrito': (t) => ({ texto: t.toUpperCase(), tamanho: 12, salto: 3 }),
  'maiores em negrito': (t) => ({ texto: t, negrito: true, tamanho: 14, salto: 2.5 }),
  'maiores sem negrito': (t) => ({ texto: t, tamanho: 13, salto: 2.5 }),
}
const EMPREGOS: Record<string, (c: string, e: string, p: string) => L[]> = {
  'cargo | data, empresa — descrição | cidade': (c, e, p) => [{ texto: `${c} | ${p}`, salto: 1.9 }, { texto: `${e} — Comércio de roupas e calçados | Curitiba, Brasil` }],
  'empresa — cargo, data abaixo': (c, e, p) => [{ texto: `${e} — ${c}`, tamanho: 11, salto: 2.6 }, { texto: p }],
  'cargo em negrito, empresa, data': (c, e, p) => [{ texto: c, negrito: true, salto: 1.9 }, { texto: e }, { texto: p }],
  'empresa em negrito, cargo, data': (c, e, p) => [{ texto: e, negrito: true, salto: 1.9 }, { texto: c }, { texto: p }],
  'empresa | data, cargo': (c, e, p) => [{ texto: `${e} | ${p}`, negrito: true, salto: 1.9 }, { texto: c }],
  'cargo - empresa (data)': (c, e, p) => [{ texto: `${c} - ${e} (${p})`, negrito: true, salto: 1.9 }],
  'data, cargo, empresa': (c, e, p) => [{ texto: p, salto: 1.9 }, { texto: c, negrito: true }, { texto: e }],
  'cargo | empresa | data': (c, e, p) => [{ texto: `${c} | ${e} | ${p}`, salto: 1.9 }],
  'cargo na empresa, data': (c, e, p) => [{ texto: `${c} na ${e}`, negrito: true, salto: 1.9 }, { texto: p }],
}
const CURSOS: Record<string, (c: string, i: string, p: string) => L[]> = {
  'curso, faculdade | data': (c, i, p) => [{ texto: `${c}, ${i} | ${p}`, salto: 1.6 }],
  'faculdade — curso, data': (c, i, p) => [{ texto: `${i} — ${c}`, tamanho: 11, salto: 2.6 }, { texto: p }],
  'curso, faculdade, data': (c, i, p) => [{ texto: c, negrito: true, salto: 1.9 }, { texto: i }, { texto: p }],
  'faculdade, curso | data': (c, i, p) => [{ texto: i, negrito: true, salto: 1.9 }, { texto: `${c} | ${p}` }],
}

function curriculo(titulo: (t: string) => L, emprego: (typeof EMPREGOS)[string], curso: (typeof CURSOS)[string], extra: string, datas = ['Nov 2024 – Atual', 'Jun 2023 – Nov 2024']) {
  const t = (x: string) => titulo(x)
  return interpretar({ links: [], avisos: [], linhas: [
    { texto: 'Ana Teste Ramos', tamanho: 20, negrito: true, salto: 9 }, { texto: 'Campinas, SP | (11) 91234-5678 | ana@example.com' },
    t('Resumo'), { texto: 'Profissional com experiência em atendimento e organização de rotinas de trabalho.' },
    t('Experiência'),
    ...emprego('Analista de Vendas', 'Loja Horizonte', datas[0]), { texto: 'Atendi clientes e organizei o estoque da loja.', marcador: true }, { texto: 'Preparei relatórios de vendas.', marcador: true, salto: 1.5 },
    ...emprego('Assistente Administrativo', 'Casa Aurora', datas[1]), { texto: 'Organizei documentos e agendas.', marcador: true }, { texto: 'Conferi notas fiscais.', marcador: true, salto: 1.5 },
    t('Educação'), ...curso('Bacharelado em Administração', 'Unicesumar', '2020 - 2024'), ...curso('Técnico em Logística', 'ETEC Teste', '2017 - 2019'),
    t('Idiomas'), { texto: 'Português: Nativo' }, { texto: 'Inglês: Intermediário' },
    t(extra), { texto: 'Terceiro lugar em uma competição regional.', marcador: true }, { texto: 'Voluntária em um abrigo.', marcador: true },
  ].map((l) => linha(l as L)) })
}

const EXTRAS = ['Outros', 'Vida em Comunidade', 'Maratonas de Programação']
for (const [nt, titulo] of Object.entries(TITULOS)) describe(`títulos: ${nt}`, () => {
  for (const [ne, emprego] of Object.entries(EMPREGOS)) for (const [nc, curso] of Object.entries(CURSOS)) it(`${ne}; ${nc}`, () => {
    for (const extra of EXTRAS) {
      const { curriculo: c } = curriculo(titulo, emprego, curso, extra)
      expect(c.nome).toBe('Ana Teste Ramos')
      expect(c.experiencias.map((e) => [e.cargo, e.empresa, e.inicio, e.fim, e.itens.length])).toEqual([['Analista de Vendas', 'Loja Horizonte', '11/2024', 'Atual', 2], ['Assistente Administrativo', 'Casa Aurora', '06/2023', '11/2024', 2]])
      expect(c.formacoes.map((f) => [f.curso, f.instituicao, f.inicio, f.fim])).toEqual([['Bacharelado em Administração', 'Unicesumar', '2020', '2024'], ['Técnico em Logística', 'ETEC Teste', '2017', '2019']])
      expect(c.idiomas).toEqual(['Português: nativo', 'Inglês: intermediário'])
      expect(c.extras.map((e) => [e.titulo.toLowerCase(), e.itens.length])).toEqual([[extra.toLowerCase(), 2]])
    }
  })
  for (const [ne, emprego] of Object.entries(EMPREGOS)) it(`datas com erro: ${ne}`, () => {
    const { curriculo: c, avisos: lidos } = curriculo(titulo, emprego, CURSOS['curso, faculdade | data'], 'Outros', ['Novenbro 2024 – Atul', '06/20223 – 11/24'])
    expect(c.experiencias.map((e) => [e.cargo, e.empresa, e.inicio, e.fim, e.itens.length])).toEqual([['Analista de Vendas', 'Loja Horizonte', '11/2024', 'Atual', 2], ['Assistente Administrativo', 'Casa Aurora', '06/20223', '11/2024', 2]])
    expect(lidos.filter((a) => a.startsWith('Li '))).toEqual(['Li "Novenbro 2024" como 11/2024. Confira.', 'Li "Atul" como Atual. Confira.', 'Li "11/24" como 11/2024. Confira.'])
    expect(avisos(c, buscarAts('gupy')!).filter((a) => a.grave).map((a) => [a.texto, a.campo])).toEqual([['A data "06/20223" em "Assistente Administrativo" não existe. Corrija.', 'experiencias-1-inicio']])
  })
})

describe('linhas em maiúsculas que não são seções', () => {
  const t = (texto: string) => ({ texto, negrito: true, salto: 2.4 })
  const topo = [{ texto: 'Ana Teste Ramos', tamanho: 20, negrito: true, salto: 9 }, { texto: 'Campinas, SP | ana@example.com' }, t('RESUMO'), { texto: 'Profissional com experiência em atendimento e organização de rotinas.' }]
  it('nomes de projetos', () => {
    const { curriculo: c } = interpretar({ links: [], avisos: [], linhas: [...topo, t('PROJETOS'), t('PAINEL DE VENDAS'), { texto: 'Mostra as vendas do dia.', marcador: true }, t('AGENDA ESCOLAR'), { texto: 'Organiza as aulas da semana.', marcador: true }, t('IDIOMAS'), { texto: 'Inglês: básico' }].map((l) => linha(l)) })
    expect(c.projetos.map((p) => [p.nome, p.itens.length])).toEqual([['PAINEL DE VENDAS', 1], ['AGENDA ESCOLAR', 1]])
    expect(c.extras).toEqual([])
  })
  it('nomes de empresas', () => {
    const { curriculo: c } = interpretar({ links: [], avisos: [], linhas: [...topo, t('EXPERIÊNCIA'),
      t('CASA HORIZONTE'), { texto: 'Analista de Vendas' }, { texto: '01/2022 - 02/2024' }, { texto: 'Atendi clientes.', marcador: true },
      t('LOJA AURORA'), { texto: 'Vendedora' }, { texto: '01/2020 - 12/2021' }, { texto: 'Organizei o estoque.', marcador: true }, t('IDIOMAS'), { texto: 'Inglês: básico' }].map((l) => linha(l)) })
    expect(c.experiencias.map((e) => [e.cargo, e.empresa])).toEqual([['Analista de Vendas', 'CASA HORIZONTE'], ['Vendedora', 'LOJA AURORA']])
    expect(c.extras).toEqual([])
  })
})

describe('empresa, tecnologias e links', () => {
  const base = [{ texto: 'Ana Teste Ramos', tamanho: 20, negrito: true, salto: 9 }, { texto: 'Campinas, SP | ana@example.com' }, { texto: 'EXPERIÊNCIA', negrito: true, salto: 2.4 }]
  it('o que a empresa faz não vira o nome dela, e "Tecnologias" é um item próprio', () => {
    const { curriculo: c, sobras } = interpretar({ links: ['https://ana-teste.example/', 'mailto:ana@example.com'], avisos: [], linhas: [...base,
      { texto: 'Desenvolvedora | Mar 2023 – Jun 2023', salto: 1.9 }, { texto: 'Plano Exemplo — Software para administração pública de cidades pequenas | Maringá, Brasil' },
      { texto: 'Desenvolvi portais.', marcador: true }, { texto: 'Tecnologias: PHP, MySQL', salto: 1.5 },
      { texto: 'Estagiária | Jan 2022 – Fev 2023', salto: 1.9 }, { texto: 'Grupo Teste — Filial Campinas' }, { texto: 'Testei telas.', marcador: true }].map((l) => linha(l)) })
    expect(c.experiencias.map((e) => [e.cargo, e.empresa, e.local, e.itens])).toEqual([
      ['Desenvolvedora', 'Plano Exemplo', 'Maringá, Brasil', ['Desenvolvi portais.', 'Tecnologias: PHP, MySQL']],
      ['Estagiária', 'Grupo Teste', 'Filial Campinas', ['Testei telas.']],
    ])
    expect(sobras).toEqual(['Plano Exemplo: Software para administração pública de cidades pequenas', 'Link: https://ana-teste.example/'])
  })
})
