import type { Curriculo } from '../dominio/curriculo'
import type { Ats } from './dados'
import exemplos from './exemplos.json'

const comDia = (d: string, fim: boolean) => {
  const m = d.match(/^(\d{2})\/(\d{4})$/)
  return m ? `${fim ? new Date(+m[2], +m[1], 0).getDate() : '01'}/${d}` : d
}

/** Currículo fictício da área. Só aqui o dia é completado, porque a pessoa não existe. */
export function exemploDaArea(slug: string, ats: Ats): Curriculo {
  const c = (exemplos as unknown as Record<string, Curriculo>)[slug]
  if (!ats.datasCompletas) return c
  const datas = <T extends { inicio: string; fim: string }>(l: T[]) => l.map((x) => ({ ...x, inicio: comDia(x.inicio, false), fim: comDia(x.fim, true) }))
  return { ...c, experiencias: datas(c.experiencias), projetos: datas(c.projetos), formacoes: datas(c.formacoes), certificacoes: c.certificacoes.map((t) => t.replace(/\bem (\d\d\/\d{4})/, 'em 15/$1')) }
}
