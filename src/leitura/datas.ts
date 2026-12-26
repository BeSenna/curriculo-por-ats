import { normal, quaseIgual } from '../dominio/texto'

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const INGLES: Record<string, string> = { feb: 'fev', ene: 'jan', dic: 'dez', apr: 'abr', may: 'mai', aug: 'ago', sep: 'set', oct: 'out', dec: 'dez' }

const MES = '(?:enero|diciembre|jan(?:eiro|uary)?|fev(?:ereiro)?|feb(?:ruary|rero)?|mar(?:[cç]o|ch|zo)?|abr(?:il)?|apr(?:il)?|mai(?:o)?|mayo?|jun(?:ho|io|e)?|jul(?:ho|io|y)?|ago(?:sto)?|aug(?:ust)?|set(?:embro)?|sep(?:tember|tiembre)?|out(?:ubro)?|oct(?:ober|ubre)?|nov(?:embro|ember|iembre)?|dez(?:embro)?|dec(?:ember)?)\\.?'
/** "2024.1", "2024/1" e "1º semestre de 2024". */
const SEMESTRE = '(?:(?:19|20)\\d{2}[/.][12](?!\\d)|[12][ºo°]?\\s{0,2}semestre\\s{0,2}(?:de|/)?\\s{0,2}(?:19|20)\\d{2})'
const ANO_MES = '(?:19|20)\\d{2}[/.](?:0[1-9]|1[0-2])(?!\\d)'
const DATA = `(?:${SEMESTRE}|${ANO_MES}|\\d{1,2}-(?:19|20)\\d{2}|\\d{1,2}/\\d{1,2}/\\d{4}|\\d{1,2}[/.]\\d{4}|${MES}\\s{0,4}(?:/|-|de|,)?\\s{0,4}\\d{4}|(?:19|20)\\d{2})`
const AGORA = '(?:(?:at[eé] )?o presente momento|cursando|em andamento|em curso|atual(?:mente)?|(?:o |at[eé] o )?(?:presente|momento)|hoje|present|current|now)'
export const PERIODO = new RegExp(`(?<![\\d\\p{L}])(${DATA})\\s{0,4}(?:-|–|—|a|à|até|to|ate)\\s{0,4}(${DATA}|${AGORA})(?![\\d\\p{L}])`, 'iu')
export const DATA_SOLTA = new RegExp(`(?<![\\d\\p{L}/])(${DATA})(?![\\d\\p{L}])`, 'iu')

/** Padroniza para MM/AAAA. Mantém o dia quando existe e não inventa o mês quando falta. */
export function padronizar(bruta: string): string {
  const t = bruta.trim().toLowerCase()
  if (new RegExp(`^${AGORA}$`, 'i').test(t)) return 'Atual'
  let m = t.match(/^(\d{4})[/.]([12])$/)
  if (m) return `${m[1]}.${m[2]}`
  m = t.match(/^([12])[ºo°]?\s*semestre\s*(?:de|\/)?\s*(\d{4})$/)
  if (m) return `${m[2]}.${m[1]}`
  m = t.match(/^(\d{4})[/.](\d{2})$/)
  if (m) return `${m[2]}/${m[1]}`
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`
  m = t.match(/^(\d{1,2})[-/.](\d{4})$/)
  if (m) return `${m[1].padStart(2, '0')}/${m[2]}`
  m = t.match(/^(\p{L}{3})\p{L}*\.?\s*(?:\/|-|de|,)?\s*(\d{4})$/u)
  if (m) {
    const i = MESES.indexOf(INGLES[m[1]] ?? m[1])
    if (i >= 0) return `${String(i + 1).padStart(2, '0')}/${m[2]}`
  }
  return bruta.trim()
}

/** Data escrita com erro, como "11/20224" ou "03/22". Só vale ao lado de outra data ou de "Atual". */
const DATA_ERRADA = `(?:\\d{1,2}/\\d{2,6}|\\d{1,2}\\.\\d{4,6}|${MES}\\s{0,4}(?:/|-|de)?\\s{0,4}\\d{2,6})`
const PERIODO_ERRADO = new RegExp(`(?<![\\d\\p{L}/])(${DATA}|${DATA_ERRADA})\\s{0,4}[-–—]\\s{0,4}(${DATA}|${DATA_ERRADA}|${AGORA})(?![\\d\\p{L}/])`, 'iu')

export function lerPeriodo(t: string): { inicio: string; fim: string; bruto: string } | undefined {
  const m = t.match(PERIODO)
  if (m) return { inicio: padronizar(m[1]), fim: padronizar(m[2]), bruto: m[0] }
  const desde = t.match(new RegExp(`(?:desde|in[ií]cio:?)\\s{0,4}(${DATA})`, 'iu'))
  if (desde) return { inicio: padronizar(desde[1]), fim: 'Atual', bruto: desde[0] }
  // Devolve como está escrito, para a pessoa corrigir. "Nota 9/10 - 10/10" não é data: falta um ano ou "Atual".
  const errado = t.match(PERIODO_ERRADO)
  if (errado && (/\d{3}/.test(errado[0]) || new RegExp(`${AGORA}$`, 'iu').test(errado[2]))) return { inicio: padronizar(errado[1]), fim: padronizar(errado[2]), bruto: errado[0] }
  return undefined
}

/** Verdadeiro para "11/20224", "13/2024" e "02/2204". Vazio, "Atual", só o ano ou texto sem número passam. */
export function dataImpossivel(d: string): boolean {
  if (!/\d/.test(d) || /semestre|trimestre/i.test(d)) return false
  const m = d.match(DATA_SOLTA)
  if (!m || /\d/.test(d.replace(m[0], ''))) return true
  const [ano, mes = 1, dia = 1] = padronizar(m[0]).split('/').reverse().map(Number)
  return ano < 1940 || ano > new Date().getFullYear() + 12 || mes < 1 || mes > 12 || dia < 1 || dia > 31
}

// Só meses longos: "Marca 2020" e "Maia 2020" são nomes, e "Juho" pode ser junho ou julho.
const MESES_LONGOS: [string, number][] = [['janeiro', 1], ['fevereiro', 2], ['agosto', 8], ['setembro', 9], ['outubro', 10], ['novembro', 11], ['dezembro', 12], ['january', 1], ['february', 2], ['september', 9], ['october', 10], ['november', 11], ['december', 12]]
const NAO_SAO_ERRO = /^(augusto|anual)$/

/** Conserta datas com uma única leitura possível, em linhas que têm período. Devolve o que mudou, para avisar. */
export function consertarDatas(linha: string): { texto: string; mudou: { de: string; para: string }[] } {
  const mudou: { de: string; para: string }[] = []
  const troca = (de: string, para: string) => { mudou.push({ de: de.trim(), para }); return para }
  const texto = linha
    .replace(/(?<!\p{L})(\p{L}{5,10})\.?\s*(?:\/|-|de|,)?\s*(\d{4})(?!\d)/gu, (tudo, mes: string, ano: string) => {
      const m = normal(mes)
      if (NAO_SAO_ERRO.test(m) || MESES_LONGOS.some(([x]) => x === m)) return tudo
      const achados = new Set(MESES_LONGOS.filter(([x]) => quaseIgual(m, x)).map(([, n]) => n))
      return achados.size === 1 ? troca(tudo, `${String([...achados][0]).padStart(2, '0')}/${ano}`) : tudo
    })
    .replace(new RegExp(`(?<![\\d\\p{L}/])(${MES})\\s{0,4}(?:/|-|de)?\\s{0,4}'?(\\d{2})(?![\\d/])(?=\\s{0,4}(?:[-–—|)]|$))`, 'giu'), (tudo, mes: string, ano: string) => troca(tudo, padronizar(`${mes} ${seculo(ano)}`)))
    .replace(/(?<![\d/])(0?[1-9]|1[0-2])\/(\d{2})(?![\d/])/g, (tudo, mes: string, ano: string) => (+ano > 12 ? troca(tudo, `${mes.padStart(2, '0')}/${seculo(ano)}`) : tudo)) // "03/10" pode ser dia e mês
    .replace(/(\d{4}\s*[-–—]\s*)(\p{L}{4,9})(?=\s*(?:[|)]|$))/u, (tudo, antes: string, fim: string) => {
      const f = normal(fim)
      return !NAO_SAO_ERRO.test(f) && !new RegExp(`^${AGORA}$`, 'i').test(f) && ['atual', 'presente'].some((x) => quaseIgual(f, x)) ? antes + troca(fim, 'Atual') : tudo
    })
  return mudou.length && lerPeriodo(texto) ? { texto, mudou } : { texto: linha, mudou: [] }
}
const seculo = (aa: string) => (+aa <= (new Date().getFullYear() % 100) + 12 ? `20${aa}` : `19${aa}`)
