import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { curriculoVazio, type Curriculo } from '../src/dominio/curriculo'
import { consertarDatas, dataImpossivel, lerPeriodo } from '../src/leitura/datas'
import { interpretar } from '../src/leitura/interpretar'
import { avisos } from '../src/regras/avisos'
import { ATS, buscarArea } from '../src/regras/dados'
import { suspeitas } from '../src/regras/suspeitas'

const modelos = JSON.parse(readFileSync('testes/fixtures/modelos.json', 'utf8')) as { area: string; curriculo: Curriculo; comDias: Curriculo }[]
const com = (p: Partial<Curriculo>) => suspeitas({ ...curriculoVazio(), ...p }).map((s) => s.campo)

describe('datas com erro de digitação', () => {
  it.each([
    ['Setembo 2023 - Atual', '09/2023', 'Atual'], ['Nov 2024 - Atul', '11/2024', 'Atual'], ['dezenbro de 2019 a março de 2021', '12/2019', '03/2021'],
    ['Outubo/2020 – Fevreiro/2022', '10/2020', '02/2022'], ['03/22 - 05/24', '03/2022', '05/2024'], ['jan/19 - dez/21', '01/2019', '12/2021'], ['06/98 - 07/2003', '06/1998', '07/2003'], ['01/2020 - presemte', '01/2020', 'Atual'],
  ])('entende "%s"', (t, inicio, fim) => {
    const { texto, mudou } = consertarDatas(t)
    expect(lerPeriodo(texto)).toMatchObject({ inicio, fim })
    expect(mudou.length).toBeGreaterThan(0)
  })
  it.each(['Juho 2023 - Atual', 'Marca 2020 - 2021', 'Maia 2020 - 2022', 'Colégio Augusto 2019 - 2021', 'Plano 2020 - Anual', 'Nov 2024 - Atual', '03/10 - 05/12', 'Janeiro 2020 - Fevereiro 2021', 'Em setembo 2023 mudei de área'])('não mexe em "%s"', (t) => {
    expect(consertarDatas(t)).toEqual({ texto: t, mudou: [] })
  })
  it('data sem leitura certa fica como está, para a pessoa corrigir', () => {
    expect(lerPeriodo('11/20224 - Atual')).toMatchObject({ inicio: '11/20224', fim: 'Atual' })
    expect(lerPeriodo('01/2020 - 13/202')).toMatchObject({ inicio: '01/2020', fim: '13/202' })
  })
  it.each(['Nota 9/10 - 10/10', 'Telefone 9999-8888', 'Escala 12/36 - 6/1', 'Aumentei de 10/20 para 15/20'])('"%s" não é período', (t) => { expect(lerPeriodo(t)).toBeUndefined() })
  it('separa data impossível de data aceitável', () => {
    for (const d of ['11/20224', '13/2024', '00/2020', '32/01/2020', '05/2204', '3/202']) expect(dataImpossivel(d), d).toBe(true)
    for (const d of ['', 'Atual', '2020', '01/2020', '31/12/2024', 'dez 2024', 'Previsão: 12/2027', '2º semestre de 2024']) expect(dataImpossivel(d), d).toBe(false)
  })
})

describe('conteúdo na seção errada', () => {
  it('aponta', () => {
    expect(com({ idiomas: ['Português: nativo', 'EXPERIÊCIAS', 'Loja Teste'] })).toEqual(['idiomas'])
    expect(com({ idiomas: ['Inglês: básico', 'OUTROS', 'Portfólio pessoal'] })).toEqual(['idiomas'])
    expect(com({ idiomas: ['Inglês', 'Loja Teste 01/2020 - 02/2021'] })).toEqual(['idiomas'])
    expect(com({ habilidades: ['Excel', 'Analista 01/2020 - 02/2021'] })).toEqual(['habilidades'])
    expect(com({ competencias: ['Comunicação', 'FORMAÇÃO ACADÊMICA'] })).toEqual(['competencias'])
    expect(com({ experiencias: [{ cargo: 'Vendedora', empresa: 'Loja', inicio: '01/2022', fim: 'Atual', local: '', itens: ['Atendi clientes.', 'Caixa | Mercado Teste | 01/2020 - 12/2021'] }] })).toEqual(['experiencias-0-itens'])
  })
  it('não aponta o que é normal', () => {
    expect(com({ idiomas: ['Inglês', 'Avançado', 'Espanhol', 'Básico'] })).toEqual([])
    expect(com({ idiomas: ['Inglês: intermediário — leitura técnica e comunicação profissional no dia a dia.', 'Libras', 'Francês: fluente (intercâmbio 2018 - 2019)'] })).toEqual([])
    expect(com({ certificacoes: ['Curso de Vendas, Escola Teste, 01/2020 - 03/2020'], habilidades: ['INFORMÁTICA', 'Excel'] })).toEqual([])
    expect(com({ experiencias: [{ cargo: 'Gerente', empresa: 'Loja', inicio: '01/2022', fim: 'Atual', local: '', itens: ['Coordenei a reforma da loja entre 01/2022 e 06/2022.', 'Conduzi, como líder, o projeto de 01/2023 a 03/2023.'] }] })).toEqual([])
  })
  it('nenhum dos 276 modelos gera aviso grave', () => {
    for (const m of modelos) for (const ats of ATS) expect(avisos(ats.datasCompletas ? m.comDias : m.curriculo, ats, buscarArea(m.area)).filter((a) => a.grave), `${m.area} ${ats.nome}`).toEqual([])
  })
})

describe('linhas gigantes não travam', () => {
  const l = (texto: string) => ({ texto, negrito: true, tamanho: 10, marcador: false, x: 0, ocupa: 1, salto: 2 })
  it.each([['números', '1'.repeat(140_000)], ['letras', 'a'.repeat(140_000)], ['pontos', 'a.'.repeat(70_000)], ['mês e espaços', `jan${' '.repeat(140_000)}x`], ['rótulo e espaços', `Cargo:${' '.repeat(140_000)}x`]])('%s', (_, t) => {
    const inicio = performance.now()
    for (const secao of ['EXPERIÊNCIA', 'FORMAÇÃO', 'IDIOMAS']) interpretar({ linhas: ['Ana Teste', secao, t].map(l), links: [], avisos: [] })
    expect(performance.now() - inicio).toBeLessThan(6000)
  })
  it('um parágrafo longo continua inteiro', () => {
    const t = Array.from({ length: 1500 }, (_, i) => `palavra${i}`).join(' ')
    const { curriculo } = interpretar({ linhas: ['Ana Teste', 'RESUMO', t].map(l), links: [], avisos: [] })
    expect(curriculo.resumo).toBe(t)
  })
})

describe('subtítulos dentro de um emprego', () => {
  const l = (texto: string, p = {}) => ({ texto, negrito: false, tamanho: 10, marcador: false, x: 0, ocupa: 0.4, salto: 1.3, ...p })
  const t = (texto: string) => l(texto, { negrito: true, salto: 2.4 })
  const ler = (sub: ReturnType<typeof l>, projetos = false) => interpretar({ links: [], avisos: [], linhas: [l('Ana Teste', { tamanho: 20, negrito: true, salto: 9 }), t('EXPERIÊNCIA'),
    l('Analista | Loja Um | 01/2022 - Atual', { negrito: true, salto: 1.9 }), l('Atendi clientes da loja.', { marcador: true }), sub, l('Reduzi o prazo em 10%.', { marcador: true }),
    l('Vendedora | Loja Dois | 01/2020 - 12/2021', { negrito: true, salto: 1.9 }), l('Vendi roupas na loja.', { marcador: true }),
    ...(projetos ? [t('PROJETOS'), l('Agenda Escolar', { negrito: true }), l('Organiza as aulas.', { marcador: true })] : []), t('FORMAÇÃO'), l('Bacharelado em Letras | Faculdade Teste | 2015 - 2019')] }).curriculo
  it.each(['Conquistas', 'Conquistas:', 'Realizações', 'Principais realizações:', 'Destaques', 'Resultados:', 'Projetos:', 'Links', 'Atividades', 'Principais Resultados'])('"%s" não engole o emprego seguinte', (sub) => {
    for (const negrito of [true, false]) {
      const c = ler(l(sub, { negrito }))
      expect(c.experiencias.map((e) => [e.empresa, e.itens.length])).toEqual([['Loja Um', 2], ['Loja Dois', 1]])
      expect([c.extras, c.projetos]).toEqual([[], []])
    }
  })
  it('a seção Projetos de verdade continua sendo seção', () => {
    const c = ler(l('Projetos:', { negrito: true }), true)
    expect([c.experiencias.length, c.projetos.map((p) => p.nome)]).toEqual([2, ['Agenda Escolar']])
  })
  it('emprego perdido em outra seção gera aviso', () => { expect(com({ extras: [{ titulo: 'Conquistas', itens: ['Vendedora | Loja Dois | 01/2020 - 12/2021'] }] })).toEqual(['extras-0-itens']) })
  it('autônomo sem empresa não é grave', () => {
    const e = { empresa: '', inicio: '01/2022', fim: 'Atual', local: '', itens: ['Atendi clientes.'] }
    const graves = (cargo: string) => avisos({ ...modelos[0].curriculo, experiencias: [{ ...e, cargo }] }, ATS[0]).filter((a) => a.grave).length
    expect([graves('Designer Freelancer'), graves('Designer')]).toEqual([0, 1])
  })
})

describe('formatos de data comuns no Brasil', () => {
  const l = (texto: string, p = {}) => ({ texto, negrito: false, tamanho: 10, marcador: false, x: 0, ocupa: 0.4, salto: 1.9, ...p })
  const t = (texto: string) => l(texto, { negrito: true, salto: 2.4 })
  it.each([
    ['2024.1 - 2027.2', '2024.1', '2027.2'], ['2024/1 - 2027/2', '2024.1', '2027.2'], ['1º semestre de 2020 - 2º semestre de 2021', '2020.1', '2021.2'], ['2020/01 - 2021/02', '01/2020', '02/2021'],
    ['01-2020 a 02-2021', '01/2020', '02/2021'], ['03/2020 - Cursando', '03/2020', 'Atual'], ['2020 - em andamento', '2020', 'Atual'], ['De 01/2020 a 02/2021', '01/2020', '02/2021'],
    ['Período: 01/2020 a 02/2021', '01/2020', '02/2021'], ['2020 – até o presente momento', '2020', 'Atual'], ['2020-2021', '2020', '2021'], ['Mar/2020 até o momento', '03/2020', 'Atual'],
  ])('"%s"', (periodo, inicio, fim) => {
    const { curriculo: c } = interpretar({ links: [], avisos: [], linhas: [l('Ana Teste', { tamanho: 20, negrito: true, salto: 9 }), l('Campinas, SP | ana@example.com'),
      t('EXPERIÊNCIA'), l(`Analista de Vendas | Loja Um | ${periodo}`, { negrito: true }), l('Atendi clientes da loja.', { marcador: true }), t('FORMAÇÃO'), l(`Bacharelado em Letras | Faculdade Teste | ${periodo}`)] })
    expect(c.experiencias).toEqual([{ cargo: 'Analista de Vendas', empresa: 'Loja Um', inicio, fim, local: '', itens: ['Atendi clientes da loja.'] }])
    expect(c.formacoes).toMatchObject([{ curso: 'Bacharelado em Letras', instituicao: 'Faculdade Teste', inicio, fim, situacao: /cursando|andamento/i.test(periodo) ? 'Em andamento' : '' }])
    expect(avisos(c, ATS[0]).filter((a) => a.grave && /data/i.test(a.texto))).toEqual([])
  })
  it.each(['Telefone 9999-8888', 'Lei 8.112 - 1990', 'Versão 2.1 - 3.2', 'Turma 1-1200'])('"%s" não é período', (x) => { expect(lerPeriodo(x)).toBeUndefined() })
})

describe('topo do currículo', () => {
  const l = (texto: string, p = {}) => ({ texto, negrito: false, tamanho: 10, marcador: false, x: 0, ocupa: 0.4, salto: 1.3, ...p })
  const topo = (...t: string[]) => interpretar({ links: [], avisos: [], linhas: [l('Ana Teste Ramos', { tamanho: 20, negrito: true, salto: 9 }), ...t.map((x) => l(x)), l('RESUMO', { negrito: true, salto: 2.4 }), l('Profissional de vendas.')] }).curriculo
  it.each([
    [['Rua das Flores, 123, Centro, Campinas - SP, CEP 13010-000', '(19) 99999-1234'], '', 'Centro, Campinas, SP'],
    [['19999991234 | ana@example.com | Campinas - São Paulo'], '', 'Campinas, SP'], [['Campinas, São Paulo, Brasil'], '', 'Campinas, SP'], [['Curitiba, Brasil', 'Vendedora'], 'Vendedora', 'Curitiba, Brasil'],
    [['CPF: 123.456.789-09 RG: 12.345.678-9', 'Vendedora'], 'Vendedora', ''], [['Av. Brasil, 100', 'Analista de Vendas'], 'Analista de Vendas', ''],
    [['Analista de Vendas - São Paulo'], 'Analista de Vendas - São Paulo', ''], [['Vendedora, Caixa'], 'Vendedora, Caixa', ''], [['Marketing - São Paulo'], 'Marketing - São Paulo', ''],
  ])('%j', (linhas, titulo, cidade) => {
    const c = topo(...linhas)
    expect([c.titulo, c.cidade]).toEqual([titulo, cidade])
  })
})

describe('idiomas e empregos em outros formatos', () => {
  const l = (texto: string, p = {}) => ({ texto, negrito: false, tamanho: 10, marcador: false, x: 0, ocupa: 0.4, salto: 1.3, ...p })
  const ler = (titulo: string, ...ls: ReturnType<typeof l>[]) => interpretar({ links: [], avisos: [], linhas: [l('Ana Teste Ramos', { tamanho: 20, negrito: true, salto: 9 }), l('Campinas, SP | ana@example.com'), l(titulo, { negrito: true, salto: 2.4 }), ...ls] }).curriculo
  it.each([
    [['Inglês (avançado), Espanhol (básico) e Português (nativo)'], ['Inglês: avançado', 'Espanhol: básico', 'Português: nativo']], [['Inglês – C1 (TOEFL 105)'], ['Inglês: C1 (TOEFL 105)']],
    [['Inglês', 'Avançado', 'Espanhol', 'Básico'], ['Inglês: avançado', 'Espanhol: básico']], [['Inglês - Avançado | Espanhol - Básico'], ['Inglês: avançado', 'Espanhol: básico']],
    [['Inglês (Avançado)'], ['Inglês: avançado']], [['Inglês: avançado, com leitura e escrita'], ['Inglês: avançado, com leitura e escrita']], [['Inglês e Espanhol'], ['Inglês e Espanhol']],
  ])('%j', (linhas, esperado) => { expect(ler('IDIOMAS', ...linhas.map((x) => l(x))).idiomas).toEqual(esperado) })
  it('descrição em texto corrido não vira empresa', () => {
    const c = ler('EXPERIÊNCIA', l('Vendedora na Loja Um, de janeiro de 2020 a dezembro de 2021. Atendi clientes, organizei o estoque e cuidei do caixa.', { salto: 1.9 }), l('Caixa no Mercado Dois, de março de 2018 a dezembro de 2019. Registrei compras e fechei o caixa todos os dias.', { salto: 1.9 }))
    expect(c.experiencias).toEqual([
      { cargo: 'Vendedora', empresa: 'Loja Um', inicio: '01/2020', fim: '12/2021', local: '', itens: ['Atendi clientes, organizei o estoque e cuidei do caixa.'] },
      { cargo: 'Caixa', empresa: 'Mercado Dois', inicio: '03/2018', fim: '12/2019', local: '', itens: ['Registrei compras e fechei o caixa todos os dias.'] }])
  })
  it.each(['2 anos', '1 ano e 3 meses', '8 meses', '1 ano 3 meses'])('texto copiado do LinkedIn: "%s"', (tempo) => {
    const c = ler('EXPERIÊNCIA', l('Vendedora', { negrito: true, salto: 1.9 }), l('Loja Um · Tempo integral'), l(`jan de 2020 - dez de 2021 · ${tempo}`), l('Campinas, São Paulo, Brasil'), l('Atendi clientes.', { marcador: true }))
    expect(c.experiencias).toEqual([{ cargo: 'Vendedora', empresa: 'Loja Um', inicio: '01/2020', fim: '12/2021', local: 'Campinas, São Paulo, Brasil', itens: ['Atendi clientes.'] }])
  })
  it('trabalho voluntário com período não é alarme', () => { expect(com({ extras: [{ titulo: 'Trabalho voluntário', itens: ['Professora voluntária | ONG Teste | 01/2020 - 12/2021'] }] })).toEqual([]) })
})

it('avisa sobre letras e símbolos que somem no PDF ou no LaTeX', () => {
  const textos = (resumo: string) => avisos({ ...modelos[0].curriculo, resumo }, ATS[0]).map((a) => a.texto).filter((t) => /não saem/.test(t))
  expect(textos('Vendas em 山田')[0]).toContain('não saem no PDF nem no LaTeX: 山 田')
  expect(textos('Falo com Иван')).toEqual([expect.stringContaining('não saem no LaTeX: И в а н')])
  expect(textos('Excel ★★★ ✓')).toEqual([expect.stringContaining('símbolos não saem no PDF: ★ ✓')])
  expect(textos('Açaí, Łukasz, Nguyễn, 30% → R$ 5 – “ok” 1º')).toEqual([])
})
