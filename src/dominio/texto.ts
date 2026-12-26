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
    .replace(/[\u0000-\u0008\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u2060\ufeff\ufffd-\uffff]|\p{Cs}/gu, '')

// Inclui os pedaços que variam a cor da pele, formam bandeiras e números em caixinha.
const EMOJI = /(?![©®™])\p{Extended_Pictographic}|\p{Emoji_Modifier}|\p{Regional_Indicator}|[\ufe0e\ufe0f\u20e3]/gu
export const temEmoji = (t: string) => t.search(EMOJI) >= 0
export const semEmoji = (t: string) => t.replace(EMOJI, '').replace(/ {2,}/g, ' ').trim()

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
