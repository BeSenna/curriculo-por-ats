const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']
const INGLES: Record<string, string> = { feb: 'fev', apr: 'abr', may: 'mai', aug: 'ago', sep: 'set', oct: 'out', dec: 'dez' }

const MES = '(?:jan(?:eiro|uary)?|fev(?:ereiro)?|feb(?:ruary)?|mar(?:[cç]o|ch)?|abr(?:il)?|apr(?:il)?|mai(?:o)?|may|jun(?:ho|e)?|jul(?:ho|y)?|ago(?:sto)?|aug(?:ust)?|set(?:embro)?|sep(?:tember)?|out(?:ubro)?|oct(?:ober)?|nov(?:embro|ember)?|dez(?:embro)?|dec(?:ember)?)\\.?'
const DATA = `(?:\\d{1,2}/\\d{1,2}/\\d{4}|\\d{1,2}[/.]\\d{4}|${MES}\\s*(?:/|-|de|,)?\\s*\\d{4}|\\d{4})`
const AGORA = '(?:atual(?:mente)?|(?:o |at[eé] o )?(?:presente|momento)|hoje|present|current|now)'
export const PERIODO = new RegExp(`(?<![\\d\\p{L}])(${DATA})\\s*(?:-|–|—|a|à|até|to|ate)\\s*(${DATA}|${AGORA})(?![\\d\\p{L}])`, 'iu')
export const DATA_SOLTA = new RegExp(`(?<![\\d\\p{L}/])(${DATA})(?![\\d\\p{L}])`, 'iu')

/** Padroniza para MM/AAAA. Mantém o dia quando existe e não inventa o mês quando falta. */
export function padronizar(bruta: string): string {
  const t = bruta.trim().toLowerCase()
  if (new RegExp(`^${AGORA}$`, 'i').test(t)) return 'Atual'
  let m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (m) return `${m[1].padStart(2, '0')}/${m[2].padStart(2, '0')}/${m[3]}`
  m = t.match(/^(\d{1,2})[/.](\d{4})$/)
  if (m) return `${m[1].padStart(2, '0')}/${m[2]}`
  m = t.match(/^(\p{L}{3})\p{L}*\.?\s*(?:\/|-|de|,)?\s*(\d{4})$/u)
  if (m) {
    const i = MESES.indexOf(INGLES[m[1]] ?? m[1])
    if (i >= 0) return `${String(i + 1).padStart(2, '0')}/${m[2]}`
  }
  return bruta.trim()
}

export function lerPeriodo(t: string): { inicio: string; fim: string; bruto: string } | undefined {
  const m = t.match(PERIODO)
  if (m) return { inicio: padronizar(m[1]), fim: padronizar(m[2]), bruto: m[0] }
  const desde = t.match(new RegExp(`(?:desde|in[ií]cio:?)\\s*(${DATA})`, 'iu'))
  if (desde) return { inicio: padronizar(desde[1]), fim: 'Atual', bruto: desde[0] }
  return undefined
}
