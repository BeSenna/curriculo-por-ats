import { ehLinkedin, lerLinkedin, RODAPE, semImportancia } from './linkedin'
import { curriculoVazio, type Curriculo, type Experiencia, type Extra, type Formacao, type Projeto, type Secao } from '../dominio/curriculo'
import { limparTexto } from '../dominio/texto'
import { TITULOS } from '../regras/dados'
import { DATA_SOLTA, consertarDatas, lerPeriodo, padronizar } from './datas'
import { unir, type Documento, type LinhaLida } from './linha'
import { EMAIL, LINK, REGISTRO, TELEFONE, TITULOS_LIDOS, grauDe, lerCidade, ehEmpresaCerta, normal, pareceCargo, pareceCurso, pareceEmpresa, pareceInstituicao, situacaoDe, tituloComErro, cidadePorExtenso, LINGUA, NIVEL, PESSOAL } from './vocabulario'

const pontas = (s: string) => s.replace(/^[\s|,;:·–—•-]+|[\s|,;:·–—-]+$/g, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim()
const partes = (s: string) => s.split(/\s*\|\s*|\s+[–—-]\s+/).map(pontas).filter(Boolean)

/** Mesma aparência: tamanho, negrito, maiúsculas e estilo do Word. */
const caixaAlta = (l: LinhaLida) => l.texto === l.texto.toUpperCase()
const igual = (a: LinhaLida, b: LinhaLida) => Math.abs(a.tamanho - b.tamanho) < 0.3 && a.negrito === b.negrito && !!a.titulo === !!b.titulo && caixaAlta(a) === caixaAlta(b)

/** Subtítulos que aparecem dentro de um emprego. Sozinhos na linha, não são item nem cabeçalho. */
const SUBTITULO = /^(principais )?(atividades|atribuicoes|responsabilidades|realizacoes|conquistas|resultados|destaques|entregas|projetos|links|achievements|activities|responsibilities)( (realizadas|principais|alcancados|obtidos))?$/

/** Uma linha sem fim deixaria as comparações lentas. Um parágrafo de currículo não chega a 4 mil letras. */
const LINHA_MAXIMA = 4000
const partirLinha = (l: LinhaLida): LinhaLida[] => {
  const texto = limparTexto(l.texto).replace(/\s+/g, ' ').trim()
  if (texto.length <= LINHA_MAXIMA) return texto ? [{ ...l, texto }] : []
  const r: LinhaLida[] = []
  for (let i = 0; i < texto.length; ) {
    // Corta num espaço, para não partir palavras. Sem espaço nenhum, corta onde der.
    const espaco = i + LINHA_MAXIMA < texto.length ? texto.lastIndexOf(' ', i + LINHA_MAXIMA) : -1
    const fim = espaco > i ? espaco : i + LINHA_MAXIMA
    r.push({ ...l, texto: texto.slice(i, fim).trim() })
    i = fim
  }
  return r.filter((x) => x.texto)
}

/** Nome da seção, se a linha for um título. */
function secaoDaLinha(l: LinhaLida, corpo: number): { secao: Secao; titulo: string; erro?: boolean } | undefined {
  if (l.marcador || l.texto.length > 48) return undefined
  const n = normal(l.texto)
  if (!n) return undefined
  const exata = TITULOS_LIDOS.find(([, ts]) => ts.includes(n))
  const destaque = l.negrito || l.titulo || l.tamanho > corpo * 1.08 || l.texto === l.texto.toUpperCase()
  if (exata) {
    // "others." ou "idiomas" no fim de um parágrafo é texto, mesmo com espaço acima.
    if (!destaque && (/[.,;]$/.test(l.texto) || /^\p{Ll}/u.test(l.texto))) return undefined
    // Palavras comuns soltas no meio do texto só valem como título se tiverem destaque.
    if (destaque || l.salto > 1.6 || n.includes(' ')) return { secao: exata[0], titulo: pontas(l.texto) }
    return undefined
  }
  if (l.tamanho > corpo * 1.08 || l.titulo) {
    const quase = tituloComErro(l.texto)
    if (quase) return { secao: quase, titulo: pontas(l.texto), erro: true }
    const comeca = TITULOS_LIDOS.find(([, ts]) => ts.some((t) => t.length > 5 && n.startsWith(`${t} `) && n.split(' ').length <= 6))
    if (comeca && !pareceEmpresa(l.texto) && !lerPeriodo(l.texto) && !l.texto.includes('|')) return { secao: comeca[0], titulo: pontas(l.texto) }
  }
  return undefined
}

/** "Tecnologias: React, Node.js" fecha a lista de atividades: é um item próprio, com ou sem marcador. */
const ROTULO_DE_ITEM = /^(tecnologias|stack|ferramentas|principais tecnologias|tecnologias utilizadas|tech stack|technologies|resultados?|conquistas|destaques?)\s*:\s*\S/i

const ANO_NO_FIM = /\b(19|20)\d{2}\)?$/
/** Linha que termina no meio da frase: "Bacharelado em Arquitetura e". */
const INCOMPLETA = /\s(e|de|da|do|das|dos|em|com|para|por|na|no|a|o|ao|à|ou|and|of|in|for|the)$/ // só minúsculas: "CNH categoria E" está completa

const COMECO_DE_CIDADE = / \| (São|Santa|Santo|Rio|Belo|Porto|Nova|Novo|Campo|Vila|Boa|João|Ribeirão)$/
/** Rótulo de formulário: começa sempre um dado novo. */
const CAMPO = /^(cargo|empresa|local|cidade|per[ií]odo|in[ií]cio|t[eé]rmino|institui[cç][aã]o|curso|grau|conclus[aã]o|situa[cç][aã]o)\s*:/i

/** Junta linhas quebradas pela largura da página. */
function juntarQuebras(ls: LinhaLida[], secao: Secao | 'topo'): LinhaLida[] {
  const corrido = secao === 'resumo' || secao === 'objetivo'
  const r: LinhaLida[] = []
  // Lista em que quase todo item termina com o ano: sem ano, a linha é só o começo do item.
  const comAno = ls.filter((l) => ANO_NO_FIM.test(l.texto)).length
  const listaComAno = !corrido && comAno >= 1 && comAno >= ls.length * 0.4
  for (const l of ls) {
    const a = r.at(-1)
    const mesmoEstilo = a && a.negrito === l.negrito && Math.abs(a.tamanho - l.tamanho) < 0.6
    const cortada = a && /\p{L}-$/u.test(a.texto) && /^\p{Ll}/u.test(l.texto)
    const outroItem = a && !corrido && ANO_NO_FIM.test(a.texto) && /^\p{Lu}/u.test(l.texto)
    const continua =
      a && !outroItem && !ROTULO_DE_ITEM.test(l.texto) && !CAMPO.test(l.texto) && !l.marcador && !l.titulo && !a.titulo && mesmoEstilo && l.salto < 1.75 &&
      (cortada ||
        (INCOMPLETA.test(a.texto) && !lerPeriodo(l.texto)) ||
        (COMECO_DE_CIDADE.test(a.texto) && /^\p{Lu}[\p{L} ]{2,25}, [A-Z]{2}$/u.test(l.texto)) || // "São" e, embaixo, "Paulo, SP"
        (/ \| /.test(a.texto) && /^d[aeo]s? [\p{L} ]{2,25}, [A-Z]{2}$/u.test(l.texto)) || // "São José" e, embaixo, "dos Pinhais, PR"
        (/,$/.test(a.texto) && /^[A-Z]{2}$/.test(l.texto)) || // "Caxias do Sul," e, embaixo, "RS"
        // Nome do curso em negrito que não coube na coluna estreita.
        (secao === 'formacao' && a.negrito && a.ocupa > 0.6 && !!grauDe(a.texto) && !grauDe(l.texto) && !pareceInstituicao(l.texto) && !situacaoDe(l.texto) && !/\d/.test(l.texto) && l.texto.split(' ').length <= 3) ||
        (listaComAno && a.ocupa > 0.7 && !ANO_NO_FIM.test(a.texto) && ANO_NO_FIM.test(l.texto) && !lerPeriodo(l.texto) && l.texto.split(' ').length <= 5) ||
        (a.marcador && l.x >= a.x - 2 && l.x > 3) ||
        (a.ocupa > 0.8 && !lerPeriodo(a.texto) && !lerPeriodo(l.texto) && (/^[\p{Ll}(\d]/u.test(l.texto) || (!a.negrito && a.texto.length > 45 && !/[.;:!?]$/.test(a.texto)))))
    // O item continua na página seguinte.
    const outraPagina = a?.marcador && !l.marcador && (l.salto >= 9 || l.salto < 0) && l.x > 3 && Math.abs(l.x - a.x) < 6 && mesmoEstilo && a.ocupa > 0.6 && /^\p{Ll}/u.test(l.texto)
    if (continua || outraPagina || (cortada && !l.marcador)) {
      a!.texto = unir(a!.texto, l.texto)
      a!.ocupa = l.ocupa
    } else r.push({ ...l })
  }
  return r
}

const fraseLonga = (l: LinhaLida) => !l.negrito && !l.titulo && !lerPeriodo(l.texto) && (l.texto.length > 70 || (/[.;]$/.test(l.texto) && !/\b(ltda|s\.a|inc|cia|jr|sr)\.$/i.test(l.texto) && l.texto.split(' ').length > 2))

const CIDADE_A_DIREITA = / \| \p{Lu}[\p{L}' ]{2,28}(, [\p{L} ]{2,20})?$/u

type Registro = { cabeca: LinhaLida[]; itens: string[] }

/** Separa uma seção em registros: linhas de cabeçalho seguidas de descrições. */
function registros(ls: LinhaLida[], porDestaque: boolean): Registro[] {
  const r: Registro[] = []
  let atual: Registro | undefined
  const novo = () => { atual = { cabeca: [], itens: [] }; r.push(atual) }
  ls.forEach((l, i) => {
    if (l.texto.length < 48 && SUBTITULO.test(normal(l.texto))) return
    // "Empresa — o que ela faz | Cidade" pode ser longa, mas ainda é cabeçalho.
    const empresaECidade = !l.marcador && !!atual && !atual.itens.length && atual.cabeca.length === 1 && CIDADE_A_DIREITA.test(l.texto)
    // "Cargo comprido | Empresa comprida", com o período logo abaixo: é cabeçalho, mesmo passando do tamanho de uma frase.
    const proxima = ls[i + 1]
    const comPeriodoAbaixo = (/ \| /.test(l.texto) || (l.salto > 1.7 && pareceEmpresa(l.texto) && !/[.;]$/.test(l.texto))) && l.texto.length < 160 && !!proxima && !proxima.marcador && proxima.salto < 1.75 && !!lerPeriodo(proxima.texto)
    if (l.marcador || (atual && ROTULO_DE_ITEM.test(l.texto)) || (fraseLonga(l) && !empresaECidade && !comPeriodoAbaixo)) {
      if (!atual) novo()
      // Cargo escrito com marcador: "• Analista | Empresa | 01/2020 - 02/2022"
      if (l.marcador && lerPeriodo(l.texto) && l.texto.length < 130 && (pareceCargo(l.texto) || pareceEmpresa(l.texto))) { if (atual!.itens.length || atual!.cabeca.some((c) => lerPeriodo(c.texto))) novo(); atual!.cabeca.push(l) }
      else atual!.itens.push(l.texto)
      return
    }
    const temData = atual?.cabeca.some((c) => lerPeriodo(c.texto) || DATA_SOLTA.test(c.texto))
    const minhaData = !!lerPeriodo(l.texto)
    const proximaTemData = ls.slice(i + 1, i + 3).some((p) => !p.marcador && lerPeriodo(p.texto))
    const abre = !atual || atual.itens.length > 0 ||
      (temData && (minhaData || ((l.negrito || l.titulo) && atual.cabeca.length > 1) || (proximaTemData && (l.negrito || l.salto > 1.7)))) ||
      (porDestaque && (l.negrito || l.titulo) && atual.cabeca.length > 0 && !minhaData && l.salto > 1.5)
    if (abre) novo()
    atual!.cabeca.push(l)
  })
  return r
}

/** Formulários escritos campo a campo: "Cargo: X", "Empresa: Y". */
function campos(ls: LinhaLida[]): { campos: Record<string, string>; itens: string[] }[] | undefined {
  if (ls.filter((l) => /^(cargo|empresa|institui[cç][aã]o|curso|grau|per[ií]odo|in[ií]cio)\s*:/i.test(l.texto)).length < 2) return undefined
  const r: { campos: Record<string, string>; itens: string[] }[] = []
  let primeiro = '' // o rótulo que abre a primeira ficha abre todas
  for (const l of ls) {
    const m = l.texto.match(/^([\p{L} ]{3,18}):\s*(.*)$/u)
    if (m && !l.marcador) {
      const rotulo = normal(m[1])
      primeiro ||= rotulo
      if (rotulo === primeiro) r.push({ campos: {}, itens: [] })
      if (/^(atividades|atribuicoes|responsabilidades|descricao)/.test(rotulo)) { if (m[2]) r.at(-1)!.itens.push(m[2]) }
      else if (m[2]) r.at(-1)!.campos[rotulo] = m[2]
    } else if (r.length) r.at(-1)!.itens.push(l.texto)
  }
  return r
}

type Cabeca = { inicio: string; fim: string; local: string; pedacos: { texto: string; forte: boolean }[] }
const DURACAO = /\0\s{0,3}[·•|(,-]?\s{0,3}\d{1,2}\s?(anos?|m[eê]s(es)?)(\s{1,3}(e\s)?\d{1,2}\s?m[eê]s(es)?)?\)?/i
const TIPO_DE_VAGA = /\s?·\s?(tempo integral|meio per[ií]odo|est[aá]gio|aut[oô]nomo|freelance|tempor[aá]rio|aprendiz|contrato|full-time|part-time|internship|contract)(?=\s*(\||$))/i

function abrirCabeca(ls: LinhaLida[]): Cabeca {
  const c: Cabeca = { inicio: '', fim: '', local: '', pedacos: [] }
  for (const l of ls) {
    let t = l.texto
    const p = c.inicio ? undefined : lerPeriodo(t)
    // "· 2 anos" e "· Tempo integral" são detalhes que o LinkedIn acrescenta.
    t = t.replace(TIPO_DE_VAGA, '')
    if (p) { c.inicio = p.inicio; c.fim = p.fim; t = t.replace(p.bruto, '\0').replace(DURACAO, '\0').replace('\0', ' | ').replace(/\(\s*\|\s*\)?/g, ' | ') }
    t = t.replace(/\((\d{4})\)/g, ' | $1').replace(/\(\s*\d+\s*(anos?|m[eê]s(es)?)[^)]*\)/gi, '')
    const cidade = c.local ? undefined : lerCidade(t.split('|').findLast((x) => lerCidade(x)) ?? '')
    if (cidade) {
      const resto = pontas(t.replace(cidade.bruto, ' | '))
      // Evita engolir parte do nome da empresa: só aceita quando a cidade está separada.
      if (t.split('|').some((x) => pontas(x) === pontas(cidade.bruto)) || !resto) { c.local = cidade.texto; t = t.replace(cidade.bruto, ' | ') }
    }
    // Sobra de "De 01/2020 a 02/2021" ou "Período: 01/2020 - 02/2021".
    for (const x of partes(t).filter((x) => !p || !/^(de|per[ií]odo|data)$/i.test(x))) c.pedacos.push({ texto: x, forte: l.negrito || !!l.titulo })
  }
  return c
}

const EMPRESA_E_CIDADE = /^(.+?),\s*(\p{Lu}[\p{L}' ]+),\s*([A-Z]{2})$/u

/** "Analista, Empresa Ltda." ou "Analista na Empresa Ltda." em uma linha só. */
function cargoEEmpresa(p: Cabeca['pedacos'][number]): Cabeca['pedacos'] {
  // Se o fim é claramente uma empresa, vale a última vírgula: "Enfermeira, Clínica Médica, Hospital X Ltda."
  const ultima = p.texto.match(/^(.+),\s+(\p{Lu}[^,]*)$/u)
  const virgula = ultima && ehEmpresaCerta(ultima[2]) ? ultima : p.texto.match(/^([^,]+),\s+(\p{Lu}.*)$/u)
  const em = p.texto.match(/^(.+?)\s+(?:na|no|at)\s+(?!(?:Área|Setor|Departamento|Brasil|Exterior|Rio de Janeiro)(?![\p{L}]))(\p{Lu}.*)$/u)
  const m = virgula && (pareceCargo(virgula[1]) || pareceCargo(virgula[2]) || pareceEmpresa(virgula[2])) ? virgula : em && pareceCargo(em[1]) ? em : undefined
  return m ? [{ ...p, texto: m[1] }, { ...p, texto: m[2] }] : [p]
}

/** "Loja Teste — Comércio de roupas", com o cargo em outra linha: o que vem depois do traço descreve a empresa. */
function tirarDescricaoDaEmpresa(cabeca: LinhaLida[], sobras: string[]): LinhaLida[] {
  if (cabeca.length < 2 || !cabeca.some((l) => pareceCargo(l.texto))) return cabeca
  return cabeca.map((l) => {
    const m = l.texto.match(/^([^|]+?)\s+[–—-]\s+([^|]+?)(\s*\|.*)?$/)
    if (!m || lerPeriodo(l.texto) || lerCidade(`${m[1]} - ${m[2]}`) || pareceCargo(m[1]) || pareceCargo(m[2]) || ehEmpresaCerta(m[2]) || !cabeca.some((o) => o !== l && pareceCargo(o.texto))) return l
    // Uma palavra só costuma ser a cidade ou a filial.
    if (m[2].split(' ').length < 3) return l
    sobras.push(`${m[1]}: ${m[2]}`)
    return { ...l, texto: m[1] + (m[3] ?? '') }
  })
}

/** "Vendedora na Loja Um, de 01/2020 a 12/2021. Atendi clientes...": cabeçalho e descrição na mesma frase. */
function separarFrase(l: LinhaLida): LinhaLida[] {
  const p = l.marcador ? undefined : lerPeriodo(l.texto)
  if (!p) return [l]
  const i = l.texto.indexOf(p.bruto)
  const antes = l.texto.slice(0, i)
  const depois = l.texto.slice(i + p.bruto.length).match(/^\)?\s*[.:;–—-]\s+(\p{Lu}.{20,})$/u)
  if (!depois || antes.length < 5 || antes.length > 90 || /[.;] /.test(antes)) return [l]
  return [{ ...l, texto: `${antes.replace(/[\s,(|–—-]*(\b(no per[ií]odo de|de|desde|entre))?\s*$/i, '')} | ${p.bruto}` }, { ...l, texto: depois[1], marcador: true, salto: 1.3 }]
}

function lerExperiencias(linhas: LinhaLida[]): { experiencias: Experiencia[]; projetos: Projeto[]; avisos: string[]; sobras: string[] } {
  const ls = linhas.flatMap(separarFrase)
  const sobras: string[] = []
  const projetos: Projeto[] = []
  const avisos: string[] = []
  let empresaAcima = '' // empresa escrita em linha própria, antes do cargo
  const ficha = campos(ls)
  if (ficha) return { projetos, avisos, sobras, experiencias: ficha.map(({ campos: c, itens }) => ({ cargo: c.cargo ?? c.funcao ?? '', empresa: c.empresa ?? '', local: c.local ?? c.cidade ?? '', inicio: lerPeriodo(c.periodo ?? '')?.inicio ?? padronizar(c.inicio ?? c.admissao ?? ''), fim: lerPeriodo(c.periodo ?? '')?.fim ?? padronizar(c.termino ?? c.fim ?? c.saida ?? ''), itens })) }
  const experiencias: Experiencia[] = []
  for (const r of registros(ls, false)) {
    const c = abrirCabeca(tirarDescricaoDaEmpresa(r.cabeca, sobras))
    const proj = r.cabeca[0]?.texto.match(/^(projeto[^:|]{0,30}):\s*/i)
    if (proj) {
      const [primeiro, ...resto] = c.pedacos.map((p) => p.texto)
      const generico = normal(proj[1]) === 'projeto'
      projetos.push({ nome: (primeiro ?? '').replace(proj[0], ''), tipo: generico ? (resto.shift() ?? 'Projeto') : proj[1], inicio: c.inicio, fim: c.fim, local: c.local || resto.join(', '), itens: r.itens })
      continue
    }
    const levouEmpresa = pareceEmpresa(c.local.match(EMPRESA_E_CIDADE)?.[1] ?? '')
    const ps = c.pedacos.length === 1 && !levouEmpresa ? cargoEEmpresa(c.pedacos[0]) : [...c.pedacos]
    if (!ps.length && !c.inicio) {
      if (experiencias.length) experiencias.at(-1)!.itens.push(...r.itens)
      else experiencias.push({ cargo: '', empresa: '', inicio: '', fim: '', local: c.local, itens: r.itens })
      continue
    }
    const tira = (f: (t: string) => boolean) => { const i = ps.findIndex((p) => f(p.texto)); return i < 0 ? '' : ps.splice(i, 1)[0].texto }
    let empresa = tira(ehEmpresaCerta) || tira((t) => pareceEmpresa(t) && !pareceCargo(t))
    let cargo = tira(pareceCargo)
    if (!empresa) empresa = tira(pareceEmpresa)
    if (!cargo) cargo = ps.shift()?.texto ?? ''
    if (!empresa) empresa = ps.shift()?.texto ?? ''
    // "Empresa Ltda., Campinas, SP": a leitura da cidade levou a empresa junto.
    const junto = (empresa || c.local).match(EMPRESA_E_CIDADE)
    if (junto && (empresa ? !c.local : true)) { empresa = junto[1]; c.local = `${junto[2]}, ${junto[3]}` }
    // Promoção: o segundo cargo vem logo abaixo, sem repetir a empresa.
    if (empresa) empresaAcima = c.pedacos.length > 1 && c.pedacos[0].texto === empresa ? empresa : ''
    else if (empresaAcima && cargo && c.inicio) {
      empresa = empresaAcima
      avisos.push(`Em "${cargo}", o arquivo não repete a empresa. Usei a do cargo anterior, "${empresa}". Confira se está certo.`)
    }
    const local = c.local || (ps.length && ps.at(-1)!.texto.length < 30 ? ps.pop()!.texto : '')
    experiencias.push({ cargo, empresa, inicio: c.inicio, fim: c.fim, local, itens: [...ps.map((p) => p.texto), ...r.itens] })
  }
  return { experiencias, projetos, avisos, sobras }
}

function lerProjetos(ls: LinhaLida[]): Projeto[] {
  return registros(ls, true).filter((r) => r.cabeca.length || r.itens.length).map((r) => {
    const c = abrirCabeca(r.cabeca)
    const ts = c.pedacos.map((p) => p.texto)
    let nome = ts.shift() ?? ''
    let tipo = ''
    const par = nome.match(/^(.*?)\s*\(([^)]{2,40})\)$/)
    if (par) { nome = par[1]; tipo = par[2] }
    const i = ts.findIndex((t) => /\.(com|br|io|dev|app|net|org)\b/i.test(t))
    const link = i >= 0 ? ts.splice(i, 1)[0] : ''
    if (!tipo) tipo = ts.shift() ?? ''
    return { nome, tipo, inicio: c.inicio, fim: c.fim, local: c.local || link, itens: [...ts, ...r.itens] }
  })
}

/** Parágrafo que descreve o curso. O modelo não tem lugar para ele: volta como sobra, inteiro. */
const descreveCurso = (l: LinhaLida) => l.texto.length > 70 && /\.$/.test(l.texto) && !lerPeriodo(l.texto) && !grauDe(l.texto) && !pareceInstituicao(l.texto) && !situacaoDe(l.texto)

function lerFormacoes(ls: LinhaLida[]): Formacao[] {
  const ficha = campos(ls)
  if (ficha) return ficha.map(({ campos: c }) => {
    const grau = c.grau ?? ''
    const curso = !c.curso ? grau : grau && !grauDe(c.curso) && !normal(c.curso).startsWith(normal(grau)) ? `${grau} em ${c.curso}` : c.curso
    return { curso, grau, instituicao: c.instituicao ?? '', inicio: padronizar(c.inicio ?? ''), fim: padronizar(c.conclusao ?? c.termino ?? ''), situacao: c.situacao ?? (c.conclusao ? 'Concluído' : '') }
  })
  const f: Formacao[] = []
  // Aqui marcadores costumam ser só enfeite: cada curso é um registro.
  const soltas = ls.map((l) => ({ ...l, marcador: false }))
  let grupo: LinhaLida[] = []
  const fecha = () => {
    if (!grupo.length) return
    const c = abrirCabeca(grupo)
    const ps = c.pedacos.map((p) => p.texto).flatMap((t) => t.split(/,\s+(?=(?:19|20)\d{2}$)/)).flatMap((t) => (t.split(/,\s+/).slice(1).some(pareceInstituicao) ? t.split(/,\s+(?=\p{Lu})/u) : pareceCurso(t) || situacaoDe(t) ? [t] : t.split(/,\s+(?=\p{Lu})/u)))
    const tira = (g: (t: string) => boolean) => { const i = ps.findIndex(g); return i < 0 ? '' : ps.splice(i, 1)[0] }
    const curso = tira((t) => !!grauDe(t)) || tira((t) => pareceCurso(t) && !pareceInstituicao(t))
    const nivel = curso.match(/^(ensino (?:m[eé]dio|fundamental|superior))\s*[(-]?\s*(completo|conclu[ií]do|incompleto|cursando)\)?$/i)
    const instituicao = tira(pareceInstituicao) || tira((t) => !situacaoDe(t) && !DATA_SOLTA.test(t))
    const situacao = tira(situacaoDe) || (nivel ? (/^inc|curs/i.test(nivel[2]) ? nivel[2] : 'Concluído') : '') || (grupo.some((g) => /cursando|em andamento|em curso/i.test(lerPeriodo(g.texto)?.bruto ?? '')) ? 'Em andamento' : '')
    let { inicio, fim } = c
    if (!inicio) { const i = ps.findIndex((t) => DATA_SOLTA.test(t)); if (i >= 0) { fim = padronizar(ps[i].match(DATA_SOLTA)![1]); ps.splice(i, 1) } }
    f.push({ curso: (nivel?.[1] ?? curso.replace(/^(Tecn[oó]log[oa]|Bacharel(?:ado)?|Licenciatura|T[eé]cnic[oa]|Mestrado|Doutorado|Especializa[cç][aã]o),\s+/i, '$1 em ')) || ps.shift() || '', grau: grauDe(curso), instituicao, inicio, fim, situacao })
    grupo = []
  }
  for (const [i, l] of soltas.entries()) {
    const novoCurso = !!grauDe(l.texto) && grupo.some((g) => !!grauDe(g.texto))
    const depoisDaData = grupo.some((g) => lerPeriodo(g.texto)) && (l.negrito || l.titulo || lerPeriodo(l.texto)) && !situacaoDe(l.texto)
    // Sem negrito, o espaço acima e a data logo abaixo mostram que começou outro curso.
    const outroBloco = grupo.some((g) => lerPeriodo(g.texto)) && l.salto > 1.7 && !lerPeriodo(l.texto) && (pareceInstituicao(l.texto) || pareceCurso(l.texto)) && !!soltas[i + 1] && !!lerPeriodo(soltas[i + 1].texto)
    if (novoCurso || depoisDaData || outroBloco) fecha()
    grupo.push(l)
  }
  fecha()
  return f
}

/** "Linguagens" seguido de "Python | Flask" vira "Linguagens: Python, Flask". */
function lerHabilidades(ls: LinhaLida[]): string[] {
  const r: string[] = []
  let grupo = ''
  let itens: string[] = []
  const fecha = () => { if (itens.length) r.push(grupo ? `${grupo}: ${itens.join(', ')}` : itens.join(', ')); itens = [] }
  const temGrupos = ls.some((l) => !l.marcador) && ls.some((l) => l.marcador)
  for (const l of ls) {
    const t = l.texto.replace(/\s*[|•]\s*/g, ', ').replace(/[;.]$/, '')
    if (!l.marcador && (l.negrito || temGrupos) && l.texto.length < 48 && !l.texto.includes(':') && !/[,|•]/.test(l.texto)) { fecha(); grupo = pontas(l.texto) }
    else if (/^[^:]{2,40}:\s*\S/.test(t)) { fecha(); grupo = ''; r.push(t) }
    else if (grupo || !l.marcador) itens.push(t)
    else { fecha(); r.push(t) }
  }
  fecha()
  return r
}

const emParagrafo = (ls: LinhaLida[]) => ls.map((l) => l.texto).reduce((a, b) => (a ? unir(a, b) : b), '')
/** "Inglês (Avançado)" e "Inglês - Avançado" viram "Inglês: avançado". Siglas como C1 ficam em maiúsculas. */
const idioma = (t: string) => {
  const m = t.match(/^(\p{L}+(?: \p{Lu}{2})?)\s*\(([^()]+)\)$/u) ?? t.match(/^(\p{L}+(?: \p{Lu}{2})?)\s*[–—:|-]\s*(.+)$/u)
  return m ? `${m[1]}: ${m[2].replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())}` : t
}
function lerIdiomas(ls: LinhaLida[]): string[] {
  const r: string[] = []
  for (const t of ls.flatMap((l) => l.texto.split(/\s*[|;]\s*(?=\p{Lu})/u))) {
    // "Inglês (avançado), Espanhol (básico) e Português (nativo)": só separa se cada parte tiver idioma e nível.
    const ps = t.split(/\s*,\s*(?=\p{Lu})|\s+e\s+(?=\p{Lu})/u)
    const varios = ps.length > 1 && ps.every((p) => LINGUA.test(p) && NIVEL.test(p))
    for (const p of varios ? ps : [t]) {
      const antes = r.at(-1)
      // O nível na linha de baixo: "Inglês" e depois "Avançado".
      if (antes && /^\p{L}+$/u.test(antes) && LINGUA.test(antes) && p.length < 30 && NIVEL.test(p) && !LINGUA.test(p)) r[r.length - 1] = idioma(`${antes}: ${p}`)
      else r.push(idioma(p))
    }
  }
  return r
}

const CONTATO = /^(contatos?|contact|dados pessoais|informacoes pessoais|dados de contato|informacoes de contato)$/

/** "Behance: usuário" é contato, não cargo. */
const REDE = /^(behance|dribbble|gitlab|kaggle|medium|instagram|facebook|twitter|telegram|skype|discord|youtube|tiktok|site|blog|website)\s*(:|$)/i

const ROTULO_NOME = /^nome( completo)?\s*:\s*/i

const DADO_PESSOAL = /^(github|linkedin|portf[oó]lio|e-?mail|nome|cidade|localidade|bairro|cep|idade|nascimento|data de nascimento|estado civil|nacionalidade|naturalidade|fone|tel|cel|telefone|celular|whatsapp|endere[cç]o|brasileir[oa]|solteir[oa]|casad[oa]|\d+ anos)/i
const naoEhContato = (p: string) => !REDE.test(p) && !PESSOAL.test(p) && !DADO_PESSOAL.test(p)
const serveDeTitulo = (p: string) => naoEhContato(p) && p.length > 3 && p.length < 80 && /\p{L}{3}/u.test(p)

function lerTopo(lidas: LinhaLida[], d: Documento, c: Curriculo, corpo: number) {
  const ls = lidas.map((l) => ({ ...l }))
  const tudo = d.linhas.map((l) => l.texto).join('\n')
  c.email = (tudo.match(EMAIL) ?? d.links.find((l) => l.startsWith('mailto:'))?.slice(7).match(EMAIL) ?? [''])[0]
  c.telefone = (ls.map((l) => l.texto).join('\n').match(TELEFONE) ?? tudo.match(TELEFONE) ?? [''])[0].trim()
  const maior = Math.max(...ls.map((l) => l.tamanho), 0)
  const serveDeNome = (l: LinhaLida) => !EMAIL.test(l.texto) && !/\d/.test(l.texto) && !lerCidade(l.texto) && !/curr[ií]cul/i.test(l.texto) && !CONTATO.test(normal(l.texto)) && l.texto.split(' ').length <= 8
  const nome = ls.find((l) => ROTULO_NOME.test(l.texto)) ?? ls.find((l) => l.tamanho >= maior - 0.3 && serveDeNome(l)) ?? ls.find(serveDeNome)
  c.nome = nome?.texto.replace(ROTULO_NOME, '') ?? ''
  // Nome em letra grande, dividido em duas ou três linhas.
  if (nome && nome.tamanho > corpo * 1.3) {
    for (let k = ls.indexOf(nome) + 1; k < ls.length && Math.abs(ls[k].tamanho - nome.tamanho) < 0.3 && serveDeNome(ls[k]) && c.nome.split(' ').length < 6; ) c.nome += ` ${ls.splice(k, 1)[0].texto}`
  }
  if (c.nome && c.nome === c.nome.toUpperCase()) c.nome = c.nome.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\s(D[aeo]s?|E)\s/g, (x) => x.toLowerCase())
  const links: string[] = []
  const chave = (u: string) => u.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/$/, '')
  const guarda = (u: string) => { const x = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/(linkedin\.com\/[^?#]*)[?#].*$/i, '$1').replace(/\/$/, ''); if (x && !links.some((l) => chave(l).endsWith(chave(x)))) links.push(x) }
  // O cargo costuma vir logo depois do nome, mesmo quando os contatos ficam ao lado.
  const i = nome ? ls.indexOf(nome) : 0
  for (const l of [...ls.slice(i), ...ls.slice(0, i)]) {
    if (l === nome || CONTATO.test(normal(l.texto)) || /^curr[ií]cul/i.test(l.texto)) continue
    let resto = l.texto.replace(/\((linkedin|github|portf[oó]lio|celular|mobile|whatsapp)\)/gi, '')
    const reg = resto.match(REGISTRO)
    if (reg) {
      const peca = resto.split('|').find((p) => p.includes(reg[0].trim().slice(0, 8)))!
      links.push(pontas(peca)); resto = resto.replace(peca, '')
    }
    const cidade = !c.cidade && lerCidade(resto)
    if (cidade) { c.cidade = cidade.texto.replace(/\s+,/g, ','); resto = resto.replace(cidade.bruto, '') }
    resto = resto.replace(EMAIL, '').replace(TELEFONE, '')
    // "Engenheira de Dados | Python | SQL": a linha toda é o título, se ela não tiver contato nenhum.
    const ps = resto.split('|').map(pontas).filter(Boolean)
    if (!c.titulo && ps.length > 1 && resto === l.texto && l.texto.length < 220 && serveDeTitulo(ps[0]) && ps.every((p) => naoEhContato(p) && !p.match(LINK) && !cidadePorExtenso(p))) { c.titulo = ps.join(' | '); continue }
    for (const p of ps) {
      const u = p.match(LINK)
      const extenso = c.cidade || u ? undefined : cidadePorExtenso(p.replace(/^(cidade|localidade|endere[cç]o)\s*:\s*/i, ''))
      if (extenso) { c.cidade = extenso; continue }
      if (u && /^(portf[oó]lio|lattes|site|blog|orcid)\s*:/i.test(p)) links.push(p)
      else if (u) u.forEach(guarda)
      else if (/^(orcid|lattes|cnh)\b/i.test(p)) links.push(p)
      else if (!c.titulo && serveDeTitulo(p)) c.titulo = p
    }
  }
  d.links.filter((u) => /linkedin\.com|github\.com|gitlab\.com|lattes\.cnpq|orcid\.org|behance|dribbble/i.test(u) && !/github\.com\/[^/]+\/[^/]+/i.test(u)).forEach(guarda)
  c.links = links
}

/**
 * Títulos que não estão na lista, reconhecidos pela aparência: iguais aos outros títulos do mesmo arquivo.
 * Sem isso, uma seção desconhecida entraria no fim da anterior.
 */
function titulosPelaAparencia(ls: LinhaLida[], corpo: number): Set<LinhaLida> {
  const conhecidos = ls.filter((l) => secaoDaLinha(l, corpo))
  const achados = new Set<LinhaLida>()
  let primeira: LinhaLida | undefined // primeira linha da seção em que estamos
  ls.forEach((l, i) => {
    const antes = ls[i - 1]
    const depois = ls[i + 1]
    if (antes && conhecidos.includes(antes)) primeira = l
    // Se a seção já começa com uma linha assim, é o jeito de escrever os itens dela, como nomes de projetos.
    if (primeira && primeira !== l && igual(primeira, l) && Math.abs(primeira.x - l.x) < 3) return
    if (l.marcador || !antes || !depois || conhecidos.includes(l) || conhecidos.includes(antes) || conhecidos.includes(depois)) return
    if (l.texto.length > 40 || l.texto.split(' ').length > 5 || !/\p{L}{4}/u.test(l.texto) || /[\d|@:;,.]/.test(l.texto) || CONTATO.test(normal(l.texto))) return
    if (pareceCargo(l.texto) || pareceEmpresa(l.texto) || pareceInstituicao(l.texto) || pareceCurso(l.texto) || situacaoDe(l.texto)) return
    if (ls.slice(i + 1, i + 3).some((p) => lerPeriodo(p.texto))) return // nome de empresa, com o período logo abaixo
    const iguais = conhecidos.filter((c) => igual(c, l) && Math.abs(c.x - l.x) < 3)
    if (iguais.length < 2 || iguais.length < conhecidos.length * 0.5) return
    // Precisa se destacar do texto comum, e ter o mesmo respiro acima.
    if (!caixaAlta(l) && l.tamanho <= corpo * 1.08 && !l.titulo) return
    if (l.salto >= Math.min(...iguais.map((c) => c.salto)) * 0.85) achados.add(l)
  })
  return achados
}

/** Linhas do arquivo cujas palavras não aparecem em nenhum campo. */
function acharSobras(linhas: LinhaLida[], c: Curriculo, corpo: number): string[] {
  const palavras = (s: string) => normal(s).split(' ').filter((p) => p.length > 2)
  const usadas = new Set(palavras(JSON.stringify(c).replace(/["\\]/g, ' ')))
  return linhas
    // Se a linha anterior terminou em hífen, a primeira palavra é só um pedaço.
    .map((l, i) => (i && /\p{L}-$/u.test(linhas[i - 1].texto) ? { ...l, texto: l.texto.replace(/^\S+\s*/, '') } : l))
    .filter((l) => l.texto && !/^(atividades|responsabilidades|atribui[cç][oõ]es)\s*:?$/i.test(l.texto) && !secaoDaLinha(l, corpo) && !/^curr[ií]cul/i.test(l.texto) && !CONTATO.test(normal(l.texto)) && !lerPeriodo(l.texto) && !/\p{L}-$/u.test(l.texto))
    .filter((l) => { const p = palavras(l.texto); return p.length > 0 && p.filter((x) => !usadas.has(x)).length / p.length > 0.5 })
    .map((l) => l.texto)
}

/** Endereços que só existem no clique, como "Portfólio pessoal", e não entraram nos contatos. */
function linksEscondidos(d: Documento, c: Curriculo): string[] {
  const limpo = (u: string) => u.toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/[/?#]*$/, '')
  const visivel = limpo(`${d.linhas.map((l) => l.texto).join(' ')} ${c.links.join(' ')}`)
  return [...new Set(d.links.filter((u) => /^https?:/i.test(u) && !visivel.includes(limpo(u))))].slice(0, 10).map((u) => `Link: ${u}`)
}

const DISPONIBILIDADE = /^(in[ií]cio|turnos?|escalas?|contrata[cç][aã]o|modelo( de trabalho)?|disponibilidade|viagens?|mudan[cç]a|hor[aá]rios?|regime|v[ií]nculo)\s*:(?!.*(19|20)\d{2})/i

const CURSO_LIVRE = /^(mini)?cursos?(?!\p{L})/iu
/** "• Curso de Excel, 2024" listado abaixo de uma formação: é curso complementar. Com dados na linha de baixo, pode ser a própria formação. */
const cursoLivre = (l: LinhaLida, i: number, ls: LinhaLida[]) =>
  l.marcador && CURSO_LIVRE.test(l.texto) && !grauDe(l.texto) && !/^curso (superior|t[eé]cnico|de gradua)/i.test(l.texto) &&
  ls.slice(0, i).some((a) => !a.marcador) && (!ls[i + 1] || ls[i + 1].marcador || !!grauDe(ls[i + 1].texto))

/** Converte as linhas lidas em currículo. O que não couber em nenhum campo volta em `sobras`. */
export function interpretar(lido: Documento): { curriculo: Curriculo; avisos: string[]; sobras: string[] } {
  const d = { ...lido, linhas: lido.linhas.flatMap(partirLinha) }
  if (ehLinkedin(d)) {
    const c = curriculoVazio()
    lerLinkedin(d, c)
    const avisos = ['Li este arquivo como o perfil baixado do LinkedIn. Ele traz tudo o que está no perfil: corte o que não serve para esta vaga.']
    return { curriculo: c, avisos, sobras: acharSobras(d.linhas.filter((l) => !semImportancia(l)), c, 10.5) }
  }
  d.linhas = d.linhas.filter((l) => !RODAPE.test(l.texto)) // "Página 2 de 3"
  const datasLidas: string[] = []
  // Só em cabeçalhos: o texto das descrições nunca muda.
  d.linhas = d.linhas.map((l) => {
    if (l.texto.length > 130 || (l.marcador && !pareceCargo(l.texto))) return l
    const { texto, mudou } = consertarDatas(l.texto)
    for (const m of mudou) datasLidas.push(`Li "${m.de}" como ${m.para}. Confira.`)
    return { ...l, texto }
  })
  const c = curriculoVazio()
  const contagem = new Map<number, number>()
  d.linhas.forEach((l) => contagem.set(Math.round(l.tamanho), (contagem.get(Math.round(l.tamanho)) ?? 0) + l.texto.length))
  const corpo = [...contagem].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10

  // Em currículos com barra lateral, o nome pode aparecer depois de outras seções.
  const maior = Math.max(...d.linhas.map((l) => l.tamanho))
  let achouNome = false
  const blocos: { secao: Secao | 'topo'; titulo: string; erro?: boolean; desconhecido?: boolean; linhas: LinhaLida[] }[] = [{ secao: 'topo', titulo: '', linhas: [] }]
  // Título de seção quebrado em duas linhas: "Principais" + "competências".
  const todas: LinhaLida[] = []
  for (const l of d.linhas) {
    const a = todas.at(-1)
    const junto = a && !a.marcador && !l.marcador && l.tamanho > corpo * 1.08 && Math.abs(a.tamanho - l.tamanho) < 0.3 && { ...a, texto: `${a.texto} ${l.texto}` }
    if (junto && !secaoDaLinha(a, corpo) && secaoDaLinha(junto, corpo)) todas[todas.length - 1] = junto
    else todas.push(l)
  }
  const desconhecidos = titulosPelaAparencia(todas, corpo)
  const titulos = todas.filter((l) => !SUBTITULO.test(normal(l.texto)) && secaoDaLinha(l, corpo))
  /** "Conquistas" ou "Projetos" dentro de um emprego, com outra aparência que a dos títulos de seção. */
  const subtitulo = (l: LinhaLida) => blocos.at(-1)!.secao === 'experiencia' && blocos.at(-1)!.linhas.some((x) => lerPeriodo(x.texto)) && l.texto.length < 48 && SUBTITULO.test(normal(l.texto)) && !titulos.some((t) => igual(t, l))
  for (const l of todas) {
    // Antes da primeira seção conhecida ainda é o topo: nome, cargo e contatos.
    const s = subtitulo(l) ? undefined : secaoDaLinha(l, corpo) ?? (desconhecidos.has(l) && blocos.length > 1 ? { secao: 'extras' as const, titulo: pontas(l.texto), desconhecido: true } : undefined)
    if (!s && (CONTATO.test(normal(l.texto)) || (!achouNome && l.tamanho > corpo * 1.3 && l.tamanho >= maior - 0.3))) {
      achouNome ||= !CONTATO.test(normal(l.texto))
      if (blocos.at(-1)!.secao !== 'topo') blocos.push({ secao: 'topo', titulo: '', linhas: [] })
    }
    // Antes do nome da pessoa não há seção: é título do documento.
    // Só vale para palavras que podem ser título de documento, como "Perfil"; "Experiência" sempre abre a seção.
    if (s && (blocos[0].linhas.length || ['experiencia', 'formacao', 'idiomas', 'habilidades', 'projetos'].includes(s.secao))) blocos.push({ ...s, linhas: [] })
    else blocos.at(-1)!.linhas.push(l)
  }
  const avisos = [...d.avisos, ...new Set(datasLidas)]
  for (const b of blocos) if (b.erro) avisos.push(`O título "${b.titulo}" parece ter um erro de digitação. Li como a seção "${TITULOS[b.secao as Secao]}". Confira, e corrija também no seu arquivo original.`)
    else if (b.desconhecido) avisos.push(`Não conheço a seção "${b.titulo}". Ela virou uma seção extra, com o mesmo nome. Se o conteúdo for de outra parte, mova.`)
  lerTopo(blocos.filter((b) => b.secao === 'topo').flatMap((b) => b.linhas), d, c, corpo)

  const descricoes: string[] = []
  for (const b of blocos.filter((b) => b.secao !== 'topo')) {
    const ls = juntarQuebras(b.linhas, b.secao)
    if (!ls.length) continue
    if (b.secao === 'resumo') c.resumo = [c.resumo, emParagrafo(ls)].filter(Boolean).join(' ')
    else if (b.secao === 'objetivo') c.objetivo = emParagrafo(ls)
    else if (b.secao === 'experiencia') { const r = lerExperiencias(ls); c.experiencias.push(...r.experiencias); c.projetos.push(...r.projetos); avisos.push(...r.avisos); descricoes.push(...r.sobras) }
    else if (b.secao === 'projetos') c.projetos.push(...lerProjetos(ls))
    else if (b.secao === 'formacao') {
      const textos = ls.filter(descreveCurso)
      // No modelo da Vagas.com, quem não tem formação fica só com a lista de cursos.
      const soCursos = /complementar/i.test(b.titulo) && ls.every((l) => l.marcador && CURSO_LIVRE.test(l.texto))
      const livres = soCursos ? ls : ls.filter(cursoLivre)
      descricoes.push(...textos.map((l) => l.texto))
      c.certificacoes.push(...livres.map((l) => l.texto))
      c.formacoes.push(...lerFormacoes(ls.filter((l) => !textos.includes(l) && !livres.includes(l))))
    }
    else if (b.secao === 'habilidades') c.habilidades.push(...lerHabilidades(ls))
    else if (b.secao === 'idiomas') c.idiomas.push(...lerIdiomas(ls))
    else if (b.secao === 'extras') c.extras.push({ titulo: b.titulo === b.titulo.toUpperCase() ? b.titulo.charAt(0) + b.titulo.slice(1).toLowerCase() : b.titulo, itens: ls.map((l) => l.texto) } satisfies Extra)
    // "Proatividade;" é uma lista de palavras: a pontuação no fim só atrapalha.
    else if (b.secao === 'competencias') c.competencias.push(...ls.map((l) => (l.texto.split(' ').length <= 6 && !l.texto.includes(':') ? l.texto.replace(/[;.]$/, '') : l.texto)))
    // No modelo da Vagas.com, a disponibilidade vai junto dos certificados.
    else if (b.secao === 'certificacoes') for (const l of ls) c[DISPONIBILIDADE.test(l.texto) ? 'disponibilidade' : 'certificacoes'].push(l.texto)
    else if (b.secao !== 'topo') c[b.secao].push(...ls.map((l) => l.texto))
  }

  if (!c.experiencias.length) avisos.push('Não encontrei a seção de experiência. Se ela existe no seu currículo, preencha à mão.')
  if (!c.formacoes.length) avisos.push('Não encontrei a seção de formação. Se ela existe no seu currículo, preencha à mão.')
  return { curriculo: c, avisos, sobras: [...descricoes, ...linksEscondidos(d, c), ...acharSobras(todas, c, corpo).filter((s) => !descricoes.some((x) => x.includes(s) || s.includes(x.slice(x.indexOf(': ') + 1).trim())))] }
}
