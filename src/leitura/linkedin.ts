import type { Curriculo } from '../dominio/curriculo'
import { padronizar, lerPeriodo } from './datas'
import { unir, type Documento, type LinhaLida } from './linha'
import { cidadePorExtenso, EMAIL, grauDe, normal, TELEFONE } from './vocabulario'

/**
 * Perfil baixado do LinkedIn ("Salvar como PDF"). O formato é sempre o mesmo, e o tamanho da letra diz o que é cada linha.
 * Por isso não depende de reconhecer palavras: uma descrição em inglês ou um cargo incomum não confunde a leitura.
 */
const NOME = 26
const SECAO = 15.75
const LATERAL = 13
const EMPRESA = 12
const CARGO = 11.5
const eh = (l: LinhaLida, tamanho: number) => Math.abs(l.tamanho - tamanho) < 0.3

export const RODAPE = /^(page|p[aá]gina)\s+\d{1,3}\s+(of|de)\s+\d{1,3}$/i

export const ehLinkedin = (d: Documento) =>
  d.linhas.some((l) => RODAPE.test(l.texto) && l.tamanho < 10) && d.linhas.some((l) => eh(l, NOME)) && d.linhas.some((l) => eh(l, SECAO)) &&
  (d.links.some((u) => /linkedin\.com\/in\//i.test(u)) || d.linhas.some((l) => /linkedin\.com\/in\//i.test(l.texto)))

/** A linha acabou porque a pessoa quebrou o parágrafo, e não por falta de espaço: a próxima palavra caberia. */
const quebraDeProposito = (a: LinhaLida, b: LinhaLida) => {
  const letra = a.ocupa / Math.max(a.texto.length, 1)
  return a.ocupa + (a.marcador ? 0.03 : 0) + letra * ((b.marcador ? 2 : 0) + b.texto.split(' ')[0].length + 1) < 0.96
}

/** "Functions:" sozinho só anuncia a lista que vem abaixo. */
const ANUNCIO = /^(functions|responsibilities|activities|main activities|key responsibilities|fun[cç][oõ]es|atividades|responsabilidades|principais (atividades|fun[cç][oõ]es|responsabilidades)|atribui[cç][oõ]es)\s*:?$/i

function descricao(ls: LinhaLida[]): string[] {
  const r: string[] = []
  let antes: LinhaLida | undefined
  for (const lida of ls) {
    // "-Regex": marcador sem espaço.
    const colado = !lida.marcador && /^[-–•*]\s*\S/.test(lida.texto)
    const l = colado ? { ...lida, marcador: true, texto: lida.texto.replace(/^[-–•*]\s*/, '') } : lida
    const cheia = antes && !quebraDeProposito(antes, l)
    // Um traço no meio da frase que caiu no começo da linha: "... technical proposals" / "- risk and business".
    const traco = l.marcador && cheia && /^\p{Ll}/u.test(l.texto) && / - /.test(r.at(-1) ?? '')
    if (traco) r[r.length - 1] += ` - ${l.texto}`
    else if (!antes || l.marcador || (!cheia && !/[,/(&]$/.test(antes.texto) && !(/^\p{Ll}/u.test(l.texto) && !/[.:;!?]$/.test(antes.texto))) || (l.salto > 2.5 && l.salto < 8)) r.push(l.texto)
    else r[r.length - 1] = unir(r.at(-1)!, l.texto)
    antes = l
  }
  return r.filter((t) => !ANUNCIO.test(t))
}

const NIVEIS: [RegExp, string][] = [
  [/native or bilingual/i, 'nativo ou bilíngue'], [/full professional/i, 'profissional completo'], [/professional working/i, 'profissional'],
  [/limited working/i, 'profissional limitado'], [/elementary/i, 'básico'],
]
const idioma = (t: string) => {
  if (t.length > 120) return t // não é um idioma, e a busca ficaria lenta
  const m = t.match(/^(.+?)\s*\((.+)\)$/)
  if (!m) return t
  const nivel = NIVEIS.find(([r]) => r.test(m[2]))?.[1] ?? m[2].replace(/^\p{Lu}(?=\p{Ll})/u, (x) => x.toLowerCase())
  return `${m[1]}: ${nivel}`
}

/** O que não precisa aparecer entre os trechos que sobraram: títulos, tempo total e níveis já traduzidos. */
export const semImportancia = (l: LinhaLida) => RODAPE.test(l.texto) || ANUNCIO.test(l.texto) || eh(l, SECAO) || eh(l, LATERAL) || NIVEIS.some(([r]) => r.test(l.texto)) || /^\(?(linkedin|mobile|home|work|portfolio|personal|company|blog|other)\)$/i.test(l.texto) || /^\d+ (anos?|m[eê]s|meses|years?|yrs?|months?|mos?)\b/i.test(l.texto)

/** "Bacharelado, Letras" vira "Bacharelado em Letras". Em inglês fica como está. */
const nomeDoCurso = (t: string) => t.replace(/^((?:bacharelado|tecn[oó]logo|licenciatura|gradua[cç][aã]o|p[oó]s-gradua[cç][aã]o|mestrado|doutorado|especializa[cç][aã]o|mba|t[eé]cnico|curso t[eé]cnico|ensino t[eé]cnico)),\s+(?=\p{Lu})/iu, '$1 em ')

/** Junta os itens da barra lateral que ocupam mais de uma linha: neles o espaço acima é menor. */
const itensDaLateral = (ls: LinhaLida[]) => ls.reduce<string[]>((r, l) => { if (r.length && l.salto < 1.45) r[r.length - 1] = unir(r.at(-1)!, l.texto); else r.push(l.texto); return r }, [])

/** "São Paulo e Região", "Madrid, España", "Brasil". Um título como "Vendedora com foco em varejo, Loja" tem palavras minúsculas e não passa. */
const LUGAR = /^(?=.*(,|[Rr]egi[aã]o|[Rr]egion|[Bb]ra[sz]il|[AaÁá]rea))\p{Lu}[\p{L}'.-]*((,)? (\p{Lu}[\p{L}'.-]*|d[aeo]s?|del|e|y|and|of)){0,8}$/u

export function lerLinkedin(d: Documento, c: Curriculo): void {
  const blocos: { tipo: 'lateral' | 'secao' | 'nome'; titulo: string; linhas: LinhaLida[] }[] = []
  for (const l of d.linhas) {
    if (RODAPE.test(l.texto) && l.tamanho < 10) continue
    if (eh(l, NOME)) {
      if (blocos.at(-1)?.tipo === 'nome' && !blocos.at(-1)!.linhas.length) blocos.at(-1)!.titulo += ` ${l.texto}`
      else blocos.push({ tipo: 'nome', titulo: l.texto, linhas: [] })
    } else if (eh(l, SECAO)) blocos.push({ tipo: 'secao', titulo: l.texto, linhas: [] })
    else if (eh(l, LATERAL)) blocos.push({ tipo: 'lateral', titulo: l.texto, linhas: [] })
    else blocos.at(-1)?.linhas.push(l)
  }

  const links: string[] = []
  const guarda = (u: string) => {
    const x = u.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/[?#].*$/, '').replace(/\/$/, '') // sem o rastreamento do LinkedIn
    if (x && !links.some((y) => y.toLowerCase() === x.toLowerCase())) links.push(x)
  }

  for (const b of blocos) {
    const t = normal(b.titulo)
    if (b.tipo === 'nome') {
      c.nome = b.titulo.trim()
      const ls = b.linhas.map((l) => l.texto)
      // A última linha é o lugar. O que vem antes é o título, que pode ocupar mais de uma linha.
      const fim = ls.at(-1) ?? ''
      const lugar = fim.length < 60 ? cidadePorExtenso(fim) ?? (LUGAR.test(fim) ? fim : undefined) : undefined
      if (lugar) { c.cidade = lugar; ls.pop() }
      c.titulo = ls.reduce((a, x) => (a ? unir(a, x) : x), '').replace(/\s*\|\s*/g, ' | ')
    } else if (/^(contato|contact|contacto)$/.test(t)) {
      const texto = b.linhas.map((l) => l.texto).join('\n')
      c.email = d.links.find((u) => u.startsWith('mailto:'))?.slice(7).match(EMAIL)?.[0] ?? texto.match(EMAIL)?.[0] ?? ''
      c.telefone = texto.match(TELEFONE)?.[0].trim() ?? ''
      d.links.filter((u) => /^https?:/i.test(u) && !/linkedin\.com\/(?!in\/)/i.test(u)).forEach(guarda)
      if (!links.length) texto.replace(/\n/g, '').match(/linkedin\.com\/in\/[^\s()]+/gi)?.forEach(guarda)
    } else if (/^(principais competencias|top skills|aptitudes principales)$/.test(t)) c.habilidades.push(itensDaLateral(b.linhas).join(', '))
    else if (/^(languages|idiomas)$/.test(t)) c.idiomas.push(...itensDaLateral(b.linhas).map(idioma))
    else if (/^(certifications|certificacoes|certificaciones|licencas e certificados)$/.test(t)) c.certificacoes.push(...itensDaLateral(b.linhas))
    else if (/^(resumo|summary|extracto)$/.test(t)) c.resumo = descricao(b.linhas).join(' ')
    else if (/^(experiencia|experience)$/.test(t)) lerEmpregos(b.linhas, c)
    else if (/^(formacao academica|education|educacion)$/.test(t)) lerCursos(b.linhas, c)
    else if (b.linhas.length) {
      const titulo = /^honors ?awards$/.test(t.replace(/-/g, ' ')) ? 'Prêmios e reconhecimentos' : /^publications$/.test(t) ? 'Publicações' : /^patents$/.test(t) ? 'Patentes' : b.titulo
      c.extras.push({ titulo, itens: b.tipo === 'lateral' ? itensDaLateral(b.linhas) : descricao(b.linhas) })
    }
  }
  c.links = links
}

function lerEmpregos(ls: LinhaLida[], c: Curriculo) {
  let empresa = ''
  let antes: LinhaLida | undefined
  let atual: { cabeca: LinhaLida[]; corpo: LinhaLida[] } | undefined
  const fecha = () => {
    if (!atual) return
    const e = c.experiencias.at(-1)!
    e.itens = descricao(atual.corpo)
    atual = undefined
  }
  for (const l of ls) {
    if (eh(l, EMPRESA)) {
      fecha()
      empresa = antes && eh(antes, EMPRESA) && l.salto < 1.6 ? unir(empresa, l.texto) : l.texto
    } else if (eh(l, CARGO)) {
      if (antes && eh(antes, CARGO)) c.experiencias.at(-1)!.cargo = unir(c.experiencias.at(-1)!.cargo, l.texto)
      else { fecha(); c.experiencias.push({ cargo: l.texto, empresa, inicio: '', fim: '', local: '', itens: [] }); atual = { cabeca: [], corpo: [] } }
    } else if (atual) {
      const e = c.experiencias.at(-1)!
      const p = !e.inicio && !atual.corpo.length ? lerPeriodo(l.texto) : undefined
      if (p) { e.inicio = p.inicio; e.fim = p.fim; atual.cabeca.push(l) }
      // O lugar vem colado à data; a descrição, com mais espaço. No começo da página o espaço não ajuda: vale a forma.
      else if (!e.local && !atual.corpo.length && atual.cabeca.length === 1 && !l.marcador && l.texto.length < 70 && !/[.:;]$/.test(l.texto) && (l.salto < 1.7 || (l.salto > 8 && /^\p{Lu}[\p{L}' .-]+(, \p{Lu}[\p{L}' .-]+){1,3}$/u.test(l.texto)))) { e.local = l.texto; atual.cabeca.push(l) }
      else atual.corpo.push(l)
    }
    // Antes do primeiro cargo da empresa vem só o tempo total, como "10 meses": já está nas datas.
    antes = l
  }
  fecha()
}

function lerCursos(ls: LinhaLida[], c: Curriculo) {
  const r: { instituicao: string; texto: string }[] = []
  let antes: LinhaLida | undefined
  for (const l of ls) {
    if (eh(l, EMPRESA)) { if (antes && eh(antes, EMPRESA) && r.length && l.salto < 1.6) r.at(-1)!.instituicao = unir(r.at(-1)!.instituicao, l.texto); else r.push({ instituicao: l.texto, texto: '' }) }
    else if (r.length) r.at(-1)!.texto = r.at(-1)!.texto ? unir(r.at(-1)!.texto, l.texto) : l.texto
    antes = l
  }
  for (const { instituicao, texto } of r) {
    // As datas ficam no fim, entre parênteses. Olhar só o fim mantém a busca rápida.
    const m = texto.slice(-90).match(/\(([^()]{4,80})\)\s*$/)
    const temData = !!m && /\d{4}/.test(m[1])
    const curso = nomeDoCurso((temData ? texto.slice(0, texto.length - m[0].length) : texto).replace(/[\s·]{1,9}$/, '').trim())
    const p = temData ? lerPeriodo(m[1]) : undefined
    c.formacoes.push({ curso, grau: grauDe(curso) ?? '', instituicao, inicio: p ? p.inicio : '', fim: p ? p.fim : temData ? padronizar(m[1].trim()) : '', situacao: '' })
  }
}
