import type { Curriculo } from '../dominio/curriculo'
import { lerPeriodo } from '../leitura/datas'
import { ehTitulo, pareceCargo, tituloComErro } from '../leitura/vocabulario'

const LINGUA = /\b(portugu|ingl[eê]|espanho|castelhano|franc[eê]s|alem[aã]o|italian|japon|mandarim|chin[eê]s|canton|corean|[aá]rabe|russo|libras|l[ií]ngua|hebra|latim|grego|holand|sueco|norueg|dinamarqu|finland|polon|turco|ucran|h[ií]ndi|roma?eno|h[uú]ngar|catal|guarani|tupi|i[oó]rub|crioulo|esperanto|english|spanish|portuguese|french|german|italian|japanese|chinese|korean|arabic|russian)/i
const NIVEL = /\b(b[aá]sic|intermedi|avan[cç]ad|fluen|nativ|t[eé]cnic|leitura|escrita|conversa|compreens|profici|instrumental|materna|basic|advanced|native|[abc][12])/i

const cortar = (t: string) => (t.length > 60 ? `${t.slice(0, 57).trim()}...` : t)
/** Título de seção em maiúsculas perdido no meio de uma lista. */
const tituloPerdido = (t: string) => t === t.toUpperCase() && t.length >= 6 && (ehTitulo(t) || !!tituloComErro(t))

/**
 * Sinais de que a leitura colocou conteúdo no lugar errado.
 * Não depende de saber a causa: olha só se o resultado faz sentido.
 */
export function suspeitas(c: Curriculo): { texto: string; campo: string }[] {
  const r: { texto: string; campo: string }[] = []
  const troca = (secao: string, exemplo: string, campo: string) => r.push({ texto: `${secao} parece ter conteúdo de outra seção: "${cortar(exemplo)}". Confira e mova para o lugar certo.`, campo })

  const idiomas = c.idiomas.map((t) => t.trim()).filter(Boolean)
  const estranhos = idiomas.filter((t) => !LINGUA.test(t) && !NIVEL.test(t))
  const claro = estranhos.find((t) => tituloPerdido(t) || lerPeriodo(t) || t.length > 60)
  if (claro || estranhos.length > 1) troca('Idiomas', claro ?? estranhos[0], 'idiomas')

  for (const [campo, nome] of [['habilidades', 'Habilidades'], ['competencias', 'Competências'], ['certificacoes', 'Cursos e certificações'], ['disponibilidade', 'Disponibilidade']] as const) {
    const x = c[campo].find((t) => (campo !== 'habilidades' && tituloPerdido(t.trim())) || (lerPeriodo(t) && (campo !== 'certificacoes' || pareceCargo(t))))
    if (x) troca(nome, x, campo)
  }

  c.extras.forEach((e, i) => {
    const x = e.itens.find((t) => t.length < 130 && lerPeriodo(t) && pareceCargo(t))
    if (x) troca(`A seção "${cortar(e.titulo)}"`, x, `extras-${i}-itens`)
  })

  c.experiencias.forEach((e, i) => {
    const nome = e.cargo.trim() || e.empresa.trim() || `experiência ${i + 1}`
    const x = e.itens.find((t) => tituloPerdido(t.trim()) || (t.length < 110 && !/[.;]$/.test(t.trim()) && lerPeriodo(t) && pareceCargo(t)))
    if (x) r.push({ texto: `"${cortar(nome)}" parece ter outro emprego ou outra seção no meio: "${cortar(x)}". Confira e separe.`, campo: `experiencias-${i}-itens` })
  })
  return r
}
