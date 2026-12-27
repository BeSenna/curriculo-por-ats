import { readFileSync, readdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { JSDOM } from 'jsdom'
import mammoth from 'mammoth'
import { Document, Footer, Header, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import JSZip from 'jszip'
import * as pdfjs from 'pdfjs-dist/legacy/build/pdf.mjs'
import { describe, expect, it } from 'vitest'
import type { Curriculo } from '../src/dominio/curriculo'
import { lerArquivo, passaDoLimite, semExagero } from '../src/leitura/arquivo'
import { pdfPassaDoLimite } from '../src/leitura/medir-pdf'
import { padronizar } from '../src/leitura/datas'
import { interpretar } from '../src/leitura/interpretar'
import { lerPdf } from '../src/leitura/pdf'
import { lerWord } from '../src/leitura/word'
import { ATS, buscarArea } from '../src/regras/dados'
import { montar } from '../src/regras/montar'
import { gerarPdf } from '../src/saida/pdf'
import { documentoWord } from '../src/saida/word'

const Parser = new JSDOM('').window.DOMParser as unknown as typeof DOMParser
const buf = (b: Uint8Array) => new Uint8Array(b).buffer as ArrayBuffer
const ler = async (arq: string) => {
  const b = buf(readFileSync(`testes/fixtures/layouts/${arq}`))
  return interpretar(arq.endsWith('.pdf') ? await lerPdf(b, pdfjs as never, { verbosity: 0 }) : await lerWord(b, mammoth as never, Parser)).curriculo
}
const resumoExp = (c: Curriculo) => c.experiencias.map((e) => [e.cargo, e.empresa, e.inicio, e.fim, e.itens.length])

describe('layouts variados', () => {
  it('barra lateral, com o nome na coluna principal', async () => {
    const c = await ler('lateral.pdf')
    expect([c.nome, c.titulo, c.cidade, c.telefone]).toEqual(['Paula Teste Ramos', 'Analista Financeira', 'São Paulo, SP', '(11) 91234-5678'])
    expect(resumoExp(c)).toEqual([['Analista Financeira', 'Comercial Horizonte Ltda.', '03/2022', 'Atual', 2], ['Assistente Financeira', 'Grupo Aurora S.A.', '01/2020', '02/2022', 1]])
  })
  it('perfil exportado do LinkedIn', async () => {
    const c = await ler('linkedin.pdf')
    expect([c.nome, c.titulo]).toEqual(['Ricardo Teste Gomes', 'Supervisor de Logística'])
    expect(resumoExp(c)).toEqual([['Supervisor de Logística', 'Distribuidora Teste', '01/2021', 'Atual', 1], ['Analista de Logística', 'Atacado Teste', '03/2016', '12/2020', 1]])
    expect(c.formacoes[0]).toMatchObject({ curso: 'Tecnólogo em Logística', instituicao: 'Faculdade Teste', fim: '2015' })
  })
  it('datas alinhadas à direita não viram coluna', async () => {
    const c = await ler('datas-direita.pdf')
    expect(resumoExp(c)).toEqual([['Engenheiro Civil', 'Construtora Pinheiro Ltda.', '01/2021', 'Atual', 2], ['Estagiário', 'Engenharia Araucária', '02/2018', '12/2020', 1]])
  })
  it('ficha com rótulos', async () => {
    const c = await ler('simples-antigo.pdf')
    expect([c.nome, c.objetivo, c.titulo]).toEqual(['José Teste da Silva', 'Motorista', ''])
    expect(resumoExp(c)).toEqual([['Motorista', 'Transportes Capibaribe Ltda.', '03/2019', '08/2025', 1], ['Auxiliar de Entregas', 'Mercado Boa Vista', '01/2015', '02/2019', 1]])
  })
  it('inglês', async () => {
    const c = await ler('ingles.pdf')
    expect(resumoExp(c)).toEqual([['Backend Developer', 'Loja Teste Tech', '03/2022', 'Atual', 2], ['Junior Developer', 'Agência Teste', '01/2021', '02/2022', 1]])
    expect(c.projetos.map((p) => p.nome)).toEqual(['Task Manager', 'Weather Bot'])
  })
  it('descrições em parágrafo', async () => {
    const c = await ler('paragrafos.pdf')
    expect(resumoExp(c)).toEqual([['Professora de Inglês', 'Colégio Teste do Mar', '02/2020', 'Atual', 1], ['Instrutora', 'Curso de Idiomas Teste', '03/2017', '12/2019', 1]])
    expect(c.formacoes).toHaveLength(2)
  })
  it('Word com tabelas', async () => {
    const c = await ler('tabela.docx')
    expect([c.nome, c.links]).toEqual(['Luiza Teste Cardoso', ['COREN-AM 123456-ENF']])
    expect(resumoExp(c)).toEqual([['Enfermeira', 'Hospital Teste do Norte', '05/2021', 'Atual', 1], ['Técnica de Enfermagem', 'Clínica Teste', '02/2019', '04/2021', 1]])
  })
})

describe('o que o sistema gera, ele lê de volta', () => {
  const modelos: { area: string; curriculo: Curriculo }[] = JSON.parse(readFileSync('testes/fixtures/modelos.json', 'utf8'))
  // Uma plataforma de cada estrutura, com nomes que passam do tamanho de uma frase.
  for (const id of ['gupy', 'greenhouse', 'lever', 'workday', 'solides', 'vagas-com'])
    it(`PDF de ${id}`, async () => {
      const ats = ATS.find((a) => a.id === id)!
      for (const m of modelos) for (const longo of [false, true]) {
        const experiencias = m.curriculo.experiencias.map((e) => (longo ? { ...e, cargo: `${e.cargo} de Projetos Especiais e Atendimento`, empresa: 'Companhia Fictícia de Desenvolvimento e Tecnologia Ltda.' } : e))
        const pdf = await gerarPdf(montar({ ...m.curriculo, experiencias }, ats, buscarArea(m.area)), ats, '')
        const { curriculo: c, sobras } = interpretar(await lerPdf(await pdf.arrayBuffer(), pdfjs as never, { verbosity: 0 }))
        expect(c.experiencias, m.area).toEqual(experiencias)
        expect(c.formacoes, m.area).toEqual(m.curriculo.formacoes)
        expect(c.projetos, m.area).toEqual(m.curriculo.projetos)
        expect([...c.certificacoes].sort(), m.area).toEqual([...m.curriculo.certificacoes].sort())
        if (id === 'solides') expect(c.competencias, m.area).toEqual(m.curriculo.competencias)
        if (id === 'vagas-com' && buscarArea(m.area)?.disponibilidadeSempre) expect(c.disponibilidade, m.area).toEqual(m.curriculo.disponibilidade)
        expect(sobras, m.area).toEqual([])
      }
    }, 60000)
  it('não troca cargo e empresa em profissões e empregadores comuns', async () => {
    const pares = [['Babá', 'Secretaria de Educação do Estado de Exemplo'], ['Secretária Executiva', 'Secretaria Municipal de Saúde'], ['Escriturário', 'Caixa Econômica Federal'], ['Caixa', 'Loja Inventada'], ['Soldado', 'Polícia Militar do Estado de Exemplo'], ['Balconista', 'Mecânica do João'], ['Escrevente', 'Autoescola Modelo'], ['Agente de Saúde', 'Câmara Municipal de Exemplo']]
    const experiencias = pares.map(([cargo, empresa], i) => ({ cargo, empresa, inicio: `01/${2018 - i}`, fim: `12/${2018 - i}`, local: 'Niterói, RJ', itens: ['Organizei documentos.'] }))
    for (const id of ['gupy', 'greenhouse', 'lever']) {
      const ats = ATS.find((a) => a.id === id)!
      const b = await Packer.toBuffer(documentoWord(montar({ ...modelos[0].curriculo, experiencias }, ats, buscarArea('administrativo')), ats, ''))
      expect(interpretar(await lerWord(buf(b), mammoth as never, Parser)).curriculo.experiencias, id).toEqual(experiencias)
    }
  })
  it('PDF: junta o item que continua na página seguinte', async () => {
    const ats = ATS.find((a) => a.id === 'greenhouse')!
    const item = 'Fiz a implantação do sistema de vendas em 12 lojas, com treinamento das equipes, acompanhamento por três meses e relatórios semanais para a diretoria.'
    const base = modelos[0].curriculo
    // Cada volta desce uma linha: em alguma delas o item cai na quebra da página.
    for (let n = 0; n < 6; n++) {
      const experiencias = [{ ...base.experiencias[0], itens: [...Array.from({ length: n % 3 }, () => 'Atendi clientes.'), ...Array.from({ length: 30 }, () => item)] }]
      const resumo = n > 2 ? `${base.resumo} ${base.resumo}` : base.resumo
      const pdf = await gerarPdf(montar({ ...base, resumo, experiencias }, ats, buscarArea('administrativo')), ats, '')
      expect(interpretar(await lerPdf(await pdf.arrayBuffer(), pdfjs as never, { verbosity: 0 })).curriculo.experiencias).toEqual(experiencias)
    }
  })
  it('Vagas.com: só com cursos, sem formação, os cursos não viram formação', async () => {
    const ats = ATS.find((a) => a.id === 'vagas-com')!
    const c = { ...modelos[0].curriculo, formacoes: [], certificacoes: ['Curso de Excel, Escola Exemplo, 2023', 'Curso de Primeiros Socorros, 8 horas'] }
    const { curriculo } = interpretar(await lerWord(buf(await Packer.toBuffer(documentoWord(montar(c, ats, buscarArea('administrativo')), ats, ''))), mammoth as never, Parser))
    expect([curriculo.formacoes, curriculo.certificacoes]).toEqual([[], c.certificacoes])
  })
  it('Word da Vagas.com: o curso que foi para a formação volta para os cursos', async () => {
    const ats = ATS.find((a) => a.id === 'vagas-com')!
    for (const m of modelos) {
      const b = await Packer.toBuffer(documentoWord(montar(m.curriculo, ats, buscarArea(m.area)), ats, ''))
      const { curriculo: c } = interpretar(await lerWord(buf(b), mammoth as never, Parser))
      expect(c.formacoes).toEqual(m.curriculo.formacoes)
      expect(c.certificacoes).toEqual(expect.arrayContaining(m.curriculo.certificacoes))
    }
  })
  for (const ats of ATS.filter((a) => a.id !== 'vagas-com'))
    it(`Word da ${ats.nome}`, async () => {
      for (const m of modelos) {
        const linhas = montar(m.curriculo, ats, buscarArea(m.area))
        const b = await Packer.toBuffer(documentoWord(linhas, ats, ''))
        const { curriculo: c } = interpretar(await lerWord(buf(b), mammoth as never, Parser))
        expect(c).toMatchObject({ nome: m.curriculo.nome, titulo: m.curriculo.titulo, email: m.curriculo.email, resumo: m.curriculo.resumo, experiencias: m.curriculo.experiencias, projetos: m.curriculo.projetos, formacoes: m.curriculo.formacoes, habilidades: m.curriculo.habilidades, certificacoes: m.curriculo.certificacoes })
      }
    })
})

it.each([['Maio/2023', '05/2023'], ['jan 2020', '01/2020'], ['março de 2016', '03/2016'], ['3/2021', '03/2021'], ['Mar 2022', '03/2022'], ['2024', '2024'], ['até o momento', 'Atual'], ['01/02/2020', '01/02/2020']])('data %s', (a, b) => expect(padronizar(a)).toBe(b))

describe('marcadores do Word em PDF', () => {
  it('reconhece os códigos que o PDF devolve no lugar do marcador', async () => {
    const { separarMarcador } = await import('../src/leitura/linha')
    for (const m of ['\uf0b7 ', '\uf0a7 ', '\uf0d8', '§ ', '• ']) expect(separarMarcador(`${m}Fiz relatórios`)).toEqual({ marcador: true, texto: 'Fiz relatórios' })
  })
})

describe('formatos comuns no Canva, no Google Docs e no Word', () => {
  const pasta = 'testes/fixtures/novos/'
  const igual = (a = '', b = '') => expect(a.toLowerCase()).toBe(b.toLowerCase())
  const casos = JSON.parse(readFileSync(`${pasta}esperado.json`, 'utf8')) as Record<string, { nome: string; experiencias: string[][]; formacoes: string[][]; cursos?: number }>
  for (const arq of readdirSync(pasta).filter((f) => !f.endsWith('.json'))) it(arq, async () => {
    const b = buf(readFileSync(pasta + arq))
    const { curriculo: c } = interpretar(arq.endsWith('.pdf') ? await lerPdf(b, pdfjs as never, { verbosity: 0 }) : await lerWord(b, mammoth as never, Parser))
    const v = casos[arq.replace(/\.\w+$/, '')]
    igual(c.nome, v.nome)
    expect(c.experiencias).toHaveLength(v.experiencias.length)
    v.experiencias.forEach(([cargo, empresa, inicio, fim], i) => { const x = c.experiencias[i]; igual(x.cargo, cargo); igual(x.empresa, empresa); expect([x.inicio, x.fim]).toEqual([inicio, fim]) })
    expect(c.formacoes).toHaveLength(v.formacoes.length)
    v.formacoes.forEach(([curso, inst], i) => { igual(c.formacoes[i].curso, curso); igual(c.formacoes[i].instituicao, inst) })
    if (v.cursos !== undefined) expect(c.certificacoes).toHaveLength(v.cursos)
  })
  it('avisa quando repete a empresa em uma promoção', async () => {
    const r = interpretar(await lerWord(buf(readFileSync(`${pasta}promocoes.docx`)), mammoth as never, Parser))
    expect(r.avisos.filter((a) => a.includes('não repete a empresa'))).toHaveLength(1)
  })
})

describe('a leitura nunca congela', () => {
  it('linhas longas são lidas rápido', () => {
    const linha = (texto: string, tamanho = 11) => ({ texto, tamanho, negrito: tamanho > 11, marcador: false, x: 0, ocupa: 1, salto: 3 })
    for (const m of ['Curso De Formação '.repeat(60), 'Ab de '.repeat(400), 'Rio de Janeiro, '.repeat(150), 'a-a.'.repeat(500), '9'.repeat(2000)]) {
      const t = performance.now()
      interpretar({ linhas: [linha('Ana Teste', 20), linha(m), linha('Experiência', 14), linha(m), linha('Formação', 14), linha(m)], links: [], avisos: [] })
      expect(performance.now() - t, m.slice(0, 20)).toBeLessThan(1500)
    }
  })
})

describe('arquivos com problema', () => {
  const abrir = (nome: string, conteudo: BlobPart) => lerArquivo(new File([conteudo], nome))
  it('recusa um .docx pequeno que esconde um conteúdo gigante, mesmo que ele minta o tamanho', async () => {
    const z = new JSZip()
    z.file('word/document.xml', new Uint8Array(70 * 1024 * 1024))
    const b = await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
    expect(b.byteLength).toBeLessThan(200_000)
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength)
    for (let i = 0; i + 30 < b.byteLength; i++) {
      if (v.getUint32(i, true) === 0x02014b50) v.setUint32(i + 24, 10, true)
      if (v.getUint32(i, true) === 0x04034b50) v.setUint32(i + 22, 10, true)
    }
    await expect(abrir('bomba.docx', new Uint8Array(b))).rejects.toThrow('grande demais depois de aberto')
  })
  it('recusa um .docx pequeno com texto repetido, que congelaria a tela', async () => {
    const z = new JSZip()
    z.file('word/document.xml', '<w:t>palavra</w:t>'.repeat(500_000))
    await expect(abrir('repetido.docx', await z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array<ArrayBuffer>)).rejects.toThrow('grande demais depois de aberto')
  })
  it('imagem grande no Word não conta como texto', async () => {
    const z = new JSZip()
    z.file('word/document.xml', '<w:t>x</w:t>')
    z.file('word/media/foto.bmp', new Uint8Array(20 * 1024 * 1024))
    expect(await passaDoLimite(await z.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' }))).toBe(false)
    z.file('word/media/disfarce.png', '<w:t>palavra</w:t>'.repeat(500_000))
    expect(await passaDoLimite(await z.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' })), 'texto com nome de imagem').toBe(true)
  })
  it('recusa texto demais para um currículo, e aceita um longo', () => {
    const doc = (n: number, texto: string) => ({ linhas: Array.from({ length: n }, () => ({ texto, negrito: false, tamanho: 11, marcador: false, x: 0, ocupa: 1, salto: 1 })), links: [], avisos: [] })
    expect(() => semExagero(doc(6000, 'x'))).toThrow('texto demais')
    expect(() => semExagero(doc(10, 'x'.repeat(20_000)))).toThrow('texto demais')
    expect(semExagero(doc(700, 'uma linha comum de currículo com oitenta caracteres')).linhas).toHaveLength(700)
  })
  it('aceita um .docx comum', async () => {
    expect(await passaDoLimite(buf(readFileSync('testes/fixtures/layouts/tabela.docx')))).toBe(false)
  })
  it('letra solta maiúscula no fim não junta dois itens', () => {
    const l = (texto: string, tamanho = 11) => ({ texto, tamanho, negrito: tamanho > 11, marcador: false, x: 0, ocupa: 0.4, salto: 1.2 })
    const { curriculo } = interpretar({ linhas: [l('Ana Teste', 20), l('Cursos', 14), l('CNH categoria E'), l('Direção Defensiva')], links: [], avisos: [] })
    expect(curriculo.certificacoes).toEqual(['CNH categoria E', 'Direção Defensiva'])
  })
  it('explica o motivo', async () => {
    await expect(abrir('vazio.pdf', '')).rejects.toThrow('vazio ou danificado')
    await expect(abrir('foto.png', 'x')).rejects.toThrow('Formato não aceito')
    await expect(abrir('velho.doc', 'x')).rejects.toThrow('formato antigo')
    await expect(abrir('curriculo.odt', 'x')).rejects.toThrow('formato do LibreOffice')
    // Como o LibreOffice grava: o tipo vem primeiro, sem compactar. Renomear não muda o formato.
    const odt = new JSZip()
    odt.file('mimetype', 'application/vnd.oasis.opendocument.text', { compression: 'STORE' }).file('content.xml', '<x/>')
    await expect(abrir('renomeado.docx', await odt.generateAsync({ type: 'uint8array' }) as Uint8Array<ArrayBuffer>)).rejects.toThrow('Salvar como')
    await expect(abrir('grande.pdf', new Uint8Array(11 * 1024 * 1024))).rejects.toThrow('10 MB')
  })
})

describe('PDF que esconde conteúdo gigante', () => {
  const MB = 1024 * 1024
  const pdf = (bloco: Buffer, antes = '\n') => buf(Buffer.concat([Buffer.from(`%PDF-1.4\n4 0 obj<</Length 10>>stream${antes}`), bloco, Buffer.from('\nendstream endobj')]))
  const gigante = deflateSync(Buffer.alloc(250 * MB))
  it('recusa um bloco gigante, mesmo com o tamanho declarado errado', async () => {
    for (const antes of ['\n', '\r\n', '\r', ' qualquer coisa\n']) expect(pdfPassaDoLimite(pdf(gigante, antes))).toBe(true)
  })
  it('recusa compactação dentro de compactação', async () => {
    const dupla = deflateSync(gigante)
    expect(dupla.length).toBeLessThan(5000)
    expect(pdfPassaDoLimite(pdf(dupla))).toBe(true)
    expect(pdfPassaDoLimite(pdf(deflateSync(dupla)))).toBe(true)
  })
  it('soma muitos blocos pequenos, cada um dentro do normal', () => {
    const um = Buffer.concat([Buffer.from('stream\n'), deflateSync(Buffer.alloc(5 * MB)), Buffer.from('\nendstream\n')])
    expect(um.length).toBeLessThan(6000)
    expect(pdfPassaDoLimite(buf(Buffer.concat(Array(30).fill(um))))).toBe(false)
    expect(pdfPassaDoLimite(buf(Buffer.concat(Array(45).fill(um))))).toBe(true)
  })
  it('soma blocos médios que juntos passam do limite', async () => {
    const um = Buffer.concat([Buffer.from('stream\n'), deflateSync(Buffer.alloc(30 * MB)), Buffer.from('\nendstream\n')])
    expect(pdfPassaDoLimite(buf(Buffer.concat(Array(3).fill(um))))).toBe(false)
    expect(pdfPassaDoLimite(buf(Buffer.concat(Array(8).fill(um))))).toBe(true)
  })
  it('aceita todos os PDFs comuns, inclusive com imagem grande', async () => {
    for (const p of ['testes/fixtures/layouts/', 'testes/fixtures/novos/']) for (const f of readdirSync(p).filter((x) => x.endsWith('.pdf'))) expect(pdfPassaDoLimite(buf(readFileSync(p + f))), f).toBe(false)
    const foto = Buffer.from(Uint8Array.from({ length: 36 * MB }, (_, i) => (i * 31 + (i >> 7)) & 255)) // 12 megapixels
    expect(pdfPassaDoLimite(pdf(deflateSync(foto)))).toBe(false)
  })
  it('não se perde com bloco cortado ou lixo', async () => {
    for (const x of [gigante.subarray(0, 3), Buffer.from([0x78, 0x9c]), Buffer.from([0x78, 0x9c, 1, 2, 3, 4]), Buffer.alloc(0)]) expect(pdfPassaDoLimite(pdf(x))).toBe(false)
  })
})

describe('modelo de currículo do Google Docs, sem negrito e com erro no título', () => {
  const l = (texto: string, tamanho = 9, salto = 2, marcador = false) => ({ texto, tamanho, salto, marcador, negrito: false, x: marcador ? 37 : 0, ocupa: 0.6 })
  const doc = (titulo: string) => interpretar({ links: ['https://www.behance.net/anateste'], avisos: [], linhas: [
    l('Centro , Campinas, SP'), l('(11) 91234-5678'), l('ana@example.com'), l('Behance:: anateste | Linkedin: ana-teste'), l('Ana Teste', 24),
    l('SOBRE MIM', 12, 5), l('Designer com experiência em pesquisa.'), l('SOFT SKILLS', 12, 4), l('Proatividade;'), l('Comunicação.'),
    l('IDIOMAS', 12, 4), l('Português BR - Nativo'), l('Inglês - Intermediário'),
    l(titulo, 12, 9), l('Loja Teste — Estagiária em UX/UI', 11, 2.8), l('NOV 2024 - JUL 2026', 9, 1.9), l('Criação de telas.', 9, 2, true),
    l('FORMAÇÃO', 12, 3.3), l('Faculdade Teste — Design Gráfico', 11, 2.8), l('MAR 2020 - JUL 2024', 9, 1.9),
    l('Curso voltado a identidade visual, pesquisa com usuários, ilustração e produção gráfica.'),
    l('Universidade Exemplo — Ciência de Dados', 11, 2.6), l('AGO 2026 - PRESENTE', 9, 1.9),
  ] })
  it.each(['EXPERIÊCIAS', 'EXPERIENICAS', 'Experiênciass', 'Experiência Profisional'])('título "%s" abre a seção e gera aviso', (titulo) => {
    const { curriculo: c, avisos } = doc(titulo)
    expect(resumoExp(c)).toEqual([['Estagiária em UX/UI', 'Loja Teste', '11/2024', '07/2026', 1]])
    expect(c.idiomas).toEqual(['Português BR: nativo', 'Inglês: intermediário'])
    expect(avisos.join()).toContain(`O título "${titulo}" parece ter um erro de digitação`)
  })
  it('separa os cursos, não confunde rede com cargo e devolve a descrição inteira', () => {
    const { curriculo: c, avisos, sobras } = doc('EXPERIÊNCIAS')
    expect(avisos).toEqual([])
    expect([c.nome, c.titulo, c.cidade]).toEqual(['Ana Teste', '', 'Centro, Campinas, SP'])
    expect(c.formacoes.map((f) => [f.curso, f.instituicao, f.inicio, f.fim])).toEqual([['Design Gráfico', 'Faculdade Teste', '03/2020', '07/2024'], ['Ciência de Dados', 'Universidade Exemplo', '08/2026', 'Atual']])
    expect(c.competencias).toEqual(['Proatividade', 'Comunicação'])
    expect(sobras).toEqual(['Curso voltado a identidade visual, pesquisa com usuários, ilustração e produção gráfica.'])
  })
  it('palavra parecida no meio do texto não vira título', () => {
    const { curriculo: c } = interpretar({ links: [], avisos: [], linhas: [l('Ana Teste', 24), l('Resumo', 12, 5), l('Texto do resumo.'), l('experiencas'), l('Mais texto.')] })
    expect(c.experiencias).toEqual([])
  })
})

describe('PDF baixado do LinkedIn, com letras do tamanho original', () => {
  it('lê empresas com vários cargos, textos que atravessam páginas e a barra lateral', async () => {
    const { curriculo: c, avisos, sobras } = interpretar(await lerPdf(Uint8Array.from(readFileSync('testes/fixtures/layouts/linkedin-original.pdf')).buffer as ArrayBuffer, pdfjs as never, { verbosity: 0 }))
    expect(resumoExp(c)).toEqual([
      ['Sales Engineer', 'Empresa Horizonte', '06/2025', 'Atual', 2], ['Systems Engineer', 'Rede Aurora', '08/2022', '05/2025', 4],
      ['Systems Engineer Intern', 'Rede Aurora', '01/2022', '08/2022', 1], ['Technical Assistant', 'Prefeitura Teste', '01/2014', '01/2022', 1],
    ])
    expect(c.experiencias.map((e) => e.local)).toEqual(['São Paulo, Brasil', 'São Paulo, Brasil', '', 'Curitiba, Paraná, Brasil'])
    expect(c.experiencias[1].itens).toEqual([
      'Conducting training for partners, distributors and customers in various technologies, such as cloud, networks, monitoring, automation and others.',
      'Member of the shared services center', 'BoM', 'Proprietary products from e-commerce and more',
    ])
    expect(c.extras).toEqual([{ titulo: 'Prêmios e reconhecimentos', itens: ['Engineering Challenge Winner of the Year'] }])
    expect([c.nome, c.titulo, c.cidade, c.email, c.telefone, c.links]).toEqual(['Ana Teste Ramos', 'Systems Engineer | Security', 'Campinas, SP', 'ana@example.com', '', ['linkedin.com/in/ana-teste']])
    expect(c.idiomas).toEqual(['Português: nativo ou bilíngue', 'Inglês: profissional completo'])
    expect(c.formacoes.map((f) => [f.curso, f.instituicao, f.inicio, f.fim])).toEqual([['Bacharelado em Engenharia de Redes', 'Faculdade Teste', '02/2009', '01/2013'], ['High School Diploma', 'Escola Exemplo', '2006', '2008']])
    expect(avisos.join()).toContain('LinkedIn')
    expect(sobras).toEqual([])
  })
  it('"others." no fim de um parágrafo não abre seção, em nenhum currículo', () => {
    const l = (texto: string, p = {}) => ({ texto, negrito: false, tamanho: 10, marcador: false, x: 0, ocupa: 0.9, salto: 1.7, ...p })
    for (const fim of ['others.', 'Outros.', 'idiomas', 'projetos.']) {
      const c = interpretar({ links: [], avisos: [], linhas: [l('Ana Teste', { tamanho: 20 }), l('Experiência', { tamanho: 13 }), l('Analista | Loja Um | 01/2022 - Atual'), l('Dei treinamento para clientes em várias áreas da empresa, como vendas, estoque e', { marcador: true }), l(fim, { ocupa: 0.1 }),
        l('Vendedora | Loja Dois | 01/2020 - 12/2021', { salto: 3 }), l('Vendi roupas.', { marcador: true }), l('Página 1 de 2', { tamanho: 9 })] }).curriculo
      expect(c.experiencias.map((e) => e.empresa), fim).toEqual(['Loja Um', 'Loja Dois'])
      expect(c.extras).toEqual([])
      expect(JSON.stringify(c)).not.toContain('Página')
    }
  })
})

describe('variações do PDF do LinkedIn', () => {
  const l = (texto: string, tamanho = 10.5, p = {}) => ({ texto, negrito: false, tamanho, marcador: false, x: 0, ocupa: Math.min(1, texto.length * 0.0125), salto: 1.7, ...p })
  const ler = (...ls: ReturnType<typeof l>[]) => interpretar({ links: ['https://www.linkedin.com/in/ana-teste'], avisos: [], linhas: [...ls, l('Page 1 of 1', 9)] }).curriculo
  it.each([
    [['Vendedora com foco em varejo, atendimento, Loja'], 'Vendedora com foco em varejo, atendimento, Loja', ''], [['Vendedora', 'São Paulo e Região'], 'Vendedora', 'São Paulo e Região'],
    [['Vendedora', 'Madrid, España'], 'Vendedora', 'Madrid, España'], [['Vendedora', 'Campinas, São Paulo, Brazil'], 'Vendedora', 'Campinas, SP'], [['Brasil'], '', 'Brasil'], [['Estudante'], 'Estudante', ''],
  ])('título e lugar: %j', (linhas, titulo, cidade) => {
    const c = ler(l('Ana Teste', 26), ...linhas.map((x) => l(x, 12)), l('Resumo', 15.75), l('Vendo.', 12))
    expect([c.titulo, c.cidade]).toEqual([titulo, cidade])
  })
  it('escola sem curso não se junta com a de baixo; nome longo em duas linhas, sim', () => {
    const c = ler(l('Ana Teste', 26), l('Formação acadêmica', 15.75), l('Universidade de Nome Muito Comprido e', 12), l('Tecnologia', 12, { salto: 1.3 }), l('Escola Y', 12, { salto: 2.8 }), l('(2010 - 2012)'), l('Escola Z', 12, { salto: 2.8 }), l('Técnico, Vendas · (2020)'))
    expect(c.formacoes.map((f) => [f.curso, f.instituicao, f.inicio, f.fim])).toEqual([['', 'Universidade de Nome Muito Comprido e Tecnologia', '', ''], ['', 'Escola Y', '2010', '2012'], ['Técnico em Vendas', 'Escola Z', '', '2020']])
  })
  it('perfil em espanhol', () => {
    const c = ler(l('Aptitudes principales', 13), l('Ventas'), l('Ana Teste', 26), l('Vendedora', 12), l('Experiencia', 15.75), l('Tienda', 12), l('Vendedora', 11.5, { salto: 1.4 }), l('enero de 2020 - diciembre de 2021 (2 años)', 10.5, { salto: 1.4 }))
    expect(resumoExp(c)).toEqual([['Vendedora', 'Tienda', '01/2020', '12/2021', 0]])
    expect(c.habilidades).toEqual(['Ventas'])
  })
  it('texto hostil não trava', () => {
    const inicio = performance.now()
    for (const p of ['(', '(1', '· (2010 ', 'Aa, ', 'a ']) for (const secao of ['Experiência', 'Formação acadêmica', 'Resumo']) {
      const ls = Array.from({ length: 36 }, () => l(p.repeat(Math.floor(3900 / p.length)), 10.5, { salto: 1.2 }))
      ler(l('Languages', 13), ...ls.slice(0, secao === 'Resumo' ? 36 : 1), l('Ana Teste', 26), l(ls[0].texto, 12), l(secao, 15.75), l('Loja', 12), l('Cargo', 11.5), ...ls)
    }
    expect(performance.now() - inicio).toBeLessThan(8000)
  })
})

it('título com barras no topo de qualquer currículo fica inteiro', () => {
  const l = (texto: string, tamanho = 10) => ({ texto, negrito: false, tamanho, marcador: false, x: 0, ocupa: 0.5, salto: 1.3 })
  const topo = (...t: string[]) => { const { curriculo: c } = interpretar({ links: [], avisos: [], linhas: [l('Ana Teste', 20), ...t.map((x) => l(x)), l('RESUMO'), l('Vendo.')] }); return [c.titulo, c.cidade] }
  expect(topo('Engenheira de Dados | Python | SQL', 'Campinas, SP | ana@example.com')).toEqual(['Engenheira de Dados | Python | SQL', 'Campinas, SP'])
  expect(topo('Vendedora | Campinas, SP | ana@example.com')).toEqual(['Vendedora', 'Campinas, SP'])
  expect(topo('Vendedora | Campinas, São Paulo')).toEqual(['Vendedora', 'Campinas, SP'])
  expect(topo('Brasileira | Solteira | 30 anos', 'Vendedora')).toEqual(['Vendedora', ''])
})

it('currículo gerado aqui pode ser enviado de novo, nas 12 plataformas', async () => {
  const c = interpretar(await lerPdf(Uint8Array.from(readFileSync('testes/fixtures/layouts/linkedin-original.pdf')).buffer as ArrayBuffer, pdfjs as never, { verbosity: 0 })).curriculo
  for (const ats of ATS) {
    const word = await Packer.toBuffer(documentoWord(montar(c, ats, buscarArea('vendas')!), ats, c.nome))
    const r = interpretar(await lerWord(word as never, mammoth as never, new JSDOM('').window.DOMParser as never)).curriculo
    expect([r.nome, r.titulo, r.cidade, r.email], ats.nome).toEqual([c.nome, c.titulo, c.cidade, c.email])
    expect(resumoExp(r), ats.nome).toEqual(resumoExp(c))
    expect(r.formacoes.map((f) => [f.curso, f.instituicao, f.inicio, f.fim]), ats.nome).toEqual(c.formacoes.map((f) => [f.curso, f.instituicao, f.inicio, f.fim]))
  }
})

describe('nome e contatos no cabeçalho ou no rodapé do Word', () => {
  const p = (t: string, x = {}) => new Paragraph({ children: [new TextRun(t)], ...x })
  const h = (t: string) => p(t, { heading: HeadingLevel.HEADING_1 })
  const corpo = [h('Experiência'), p('Vendedora | Loja Um | 01/2020 - Atual'), p('Atendi clientes da loja.', { bullet: { level: 0 } }), h('Formação'), p('Bacharelado em Letras | Faculdade Teste | 2015 - 2019')]
  const ler = async (cabecalho: string[], rodape: string[], inicio: string[] = [], mexe?: (z: JSZip) => void) => {
    const doc = new Document({ sections: [{ headers: { default: new Header({ children: cabecalho.map((t) => p(t)) }) }, footers: { default: new Footer({ children: rodape.map((t) => p(t)) }) }, children: [...inicio.map((t) => p(t)), ...corpo] }] })
    const zip = await JSZip.loadAsync(await Packer.toBuffer(doc))
    mexe?.(zip)
    const r = interpretar(await lerWord(await zip.generateAsync({ type: 'arraybuffer' }), mammoth as never, new JSDOM('').window.DOMParser as never, JSZip))
    expect(resumoExp(r.curriculo)).toEqual([['Vendedora', 'Loja Um', '01/2020', 'Atual', 1]])
    return { ...r, topo: [r.curriculo.nome, r.curriculo.titulo, r.curriculo.telefone, r.curriculo.email, r.curriculo.cidade] }
  }
  it('tudo no cabeçalho', async () => {
    const r = await ler(['Ana Teste Ramos', '(19) 99999-1234 | ana@example.com | Campinas, SP'], ['Página 1 de 2'])
    expect(r.topo).toEqual(['Ana Teste Ramos', '', '(19) 99999-1234', 'ana@example.com', 'Campinas, SP'])
    expect(r.avisos.join()).toContain('Havia dados no cabeçalho')
  })
  it('contatos no rodapé, nome no corpo', async () => {
    expect((await ler([], ['ana@example.com | (19) 99999-1234'], ['Ana Teste Ramos', 'Vendedora'])).topo).toEqual(['Ana Teste Ramos', 'Vendedora', '(19) 99999-1234', 'ana@example.com', ''])
  })
  it('cabeçalho que não é da pessoa não vira nome', async () => {
    const r = await ler(['Documento Confidencial'], ['Página 1'], ['Ana Teste Ramos', 'ana@example.com'])
    expect(r.topo).toEqual(['Ana Teste Ramos', '', '', 'ana@example.com', ''])
    expect(r.avisos).toEqual([])
  })
  it('cabeçalho hostil é ignorado', async () => {
    for (const ruim of ['<!DOCTYPE x [<!ENTITY a "Nome Falso">]><w:hdr xmlns:w="x"><w:p><w:r><w:t>&a;</w:t></w:r></w:p></w:hdr>', `<w:hdr xmlns:w="x">${'<w:p><w:r><w:t>Nome Falso</w:t></w:r></w:p>'.repeat(20_000)}</w:hdr>`, '<w:hdr><quebrado']) {
      const r = await ler(['x'], [], ['Ana Teste Ramos', 'ana@example.com'], (z) => { z.file(/^word\/header\d*\.xml$/).forEach((f) => z.file(f.name, ruim)) })
      expect(r.topo[0]).toBe('Ana Teste Ramos')
    }
  })
})
