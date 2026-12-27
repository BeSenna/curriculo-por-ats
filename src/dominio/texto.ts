/**
 * Tira o que não é texto: controles (que corrompem o Word), ícones de fontes especiais e espaços invisíveis.
 * Também junta acentos separados e troca hifens especiais pelo comum. Não muda nenhuma palavra.
 */
export const limparTexto = (t: string) =>
  t
    .normalize('NFC')
    .replace(/[\ufb00-\ufb06]/g, (x) => x.normalize('NFKC')) // "ﬁ" vira "fi"
    .replace(/[\u2010\u2011\u2212]/g, '-')
    .replace(/\u00ad$/, '-') // hífen de separação no fim da linha
    .replace(/[\ue000-\uf8ff]/g, ' ')
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff\ufffd-\uffff]|\p{Cs}/gu, '')

// Inclui os pedaços que variam a cor da pele, formam bandeiras e números em caixinha.
const EMOJI = /(?![©®™])\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\ufe0e\ufe0f\u20e3]/gu
export const temEmoji = (t: string) => t.search(EMOJI) >= 0
export const semEmoji = (t: string) => t.replace(EMOJI, '').replace(/ {2,}/g, ' ').trim()

/** O que a fonte do PDF (Roboto) desenha: latim, grego, cirílico, vietnamita e a pontuação comum. */
const NA_FONTE = /[ -~\u00a0-\u017f\u018f\u0192\u01a0\u01a1\u01af\u01b0\u0218-\u021b\u0300\u0301\u0303\u0309\u0323\u0386\u0388-\u038a\u038c\u038e-\u03a1\u03a3-\u03ce\u0400-\u0486\u0488-\u0513\u1e80-\u1e85\u1e9e\u1ea0-\u1ef9\u2013-\u2015\u2017-\u201e\u2020-\u2022\u2026\u2030\u2032\u2033\u2039\u203a\u2044\u20ac\u2116\u2122\u2126\u2202\u2206\u2211\u2212\u221a\u221e\u2248\u2260\u2264\u2265\u25a0\u25cf]/u
const SETAS: Record<string, string> = { '→': '->', '⇒': '->', '➔': '->', '➜': '->', '➝': '->', '➞': '->', '⟶': '->', '←': '<-', '⇐': '<-', '⟵': '<-', '↔': '<->', '⇔': '<->' }
/** Uma letra que a fonte não tem deixaria um quadrado vazio, e um caractere inválido para quem lê o arquivo. */
export const paraPdf = (t: string) =>
  [...semEmoji(t.replace(/[\u2000-\u200a\u202f\u205f\u3000]/g, ' '))].map((c) => {
    if (NA_FONTE.test(c)) return c
    if (SETAS[c]) return SETAS[c]
    const base = c.normalize('NFKD')[0]
    return NA_FONTE.test(base) ? base : ''
  }).join('').replace(/ {2,}/g, ' ').trim()
/** Letras e símbolos que somem em um formato, sem repetir. Emoji fica de fora: tem aviso próprio. */
export const somem = (t: string, sai: (c: string) => string) => [...new Set(semEmoji(t).replace(/[\s\p{M}]/gu, ''))].filter((c) => !sai(c))

/** Sem acentos, sinais nem maiúsculas, para comparar. */
export const normal = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9& ]+/g, ' ').replace(/\s+/g, ' ').trim()

/** No máximo uma letra trocada, a mais, a menos ou fora de lugar. */
export function quaseIgual(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  const [x, y] = [a.slice(i), b.slice(i)]
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2))
}
