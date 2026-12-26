/** Uma linha do documento, já na ordem de leitura. */
export type LinhaLida = {
  texto: string
  negrito: boolean
  tamanho: number
  marcador: boolean
  /** Título marcado no próprio arquivo (estilos do Word). */
  titulo?: boolean
  /** Recuo do texto, para juntar itens quebrados em duas linhas. */
  x: number
  /** Quanto da largura da coluna a linha ocupa (0 a 1). */
  ocupa: number
  /** Espaço vertical desde a linha anterior, em alturas de linha. */
  salto: number
}

export type Documento = { linhas: LinhaLida[]; links: string[]; avisos: string[] }

// Os códigos \uf0.. são os marcadores do Word quando o PDF não informa o caractere real; § Ø ü são os do Wingdings.
const MARCADOR = /^\s*(?:[•●▪■◦○∙·‣➢➤►✓✔\-–—*§Øü]\s+|[\uf0a7\uf0a8\uf0b7\uf0d8\uf0fc]\s*)/
export const separarMarcador = (t: string) => {
  const m = t.match(MARCADOR)
  return m ? { marcador: true, texto: t.slice(m[0].length).trim() } : { marcador: false, texto: t.trim() }
}

// Palavras compostas em que o hífen faz parte do termo.
const COMPOSTOS = /(^|\s)(e|ex|back|front|full|pós|pré|recém|semi|anti|vice)-$/iu

/** Junta duas linhas do mesmo parágrafo, desfazendo a separação de sílabas. */
export const unir = (a: string, b: string) => {
  if (/\p{L}-$/u.test(a) && /^\p{Ll}/u.test(b)) return COMPOSTOS.test(a) ? a + b : a.slice(0, -1) + b
  return `${a} ${b}`
}
