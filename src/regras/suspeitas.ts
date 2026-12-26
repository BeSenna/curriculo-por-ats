import type { Curriculo } from '../dominio/curriculo'
import { lerPeriodo } from '../leitura/datas'
import { ehTitulo, LINGUA, NIVEL, pareceCargo, tituloComErro } from '../leitura/vocabulario'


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
    // Um período sozinho na linha, como "agosto de 2022 - outubro de 2022 (3 meses)", costuma ser de um emprego.
    const solto = e.itens.length > 5 && e.itens.find((t) => (lerPeriodo(t)?.bruto.length ?? 0) > t.length * 0.55)
    if (solto) { troca(`A seção "${cortar(e.titulo)}"`, solto, `extras-${i}-itens`); return }
    if (/volunt|social|comunit/i.test(e.titulo)) return // ali, cargo com período é normal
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
