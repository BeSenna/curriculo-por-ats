import type { Secao } from '../dominio/curriculo'
import areasJson from './areas.json'
import textosJson from './ats-textos.json'

type Dicas = Partial<Record<Secao | 'topo', string>>

export type Area = {
  slug: string
  nome: string
  /** Para quem não achou a própria área: dicas que valem para qualquer profissão. */
  geral?: boolean
  tituloProjetos: string
  formacaoPrimeiro: boolean
  disponibilidadeSempre: boolean
  dicas: Dicas
  extras: { titulo: string; dica: string }[]
  abreviacao: string
  regras: { texto: string; fonte: string }[]
  registro?: { formato: string; sigla: string }
}

export type AtsId =
  | 'gupy' | 'greenhouse' | 'lever' | 'workday' | 'bullhorn' | 'smartrecruiters'
  | 'quickin' | 'solides' | 'vagas-com' | 'inhire' | 'recrutei' | 'abler'

/** `principal` = experiência, projetos e formação, na ordem que a área pede. */
type Bloco = Secao | 'principal' | 'principal-sem-projetos' | 'disponibilidade-da-area'

export type Estrutura = {
  ordem: Bloco[]
  titulos?: Partial<Record<Secao, string>>
  formato: 'padrao' | 'periodo-no-titulo' | 'empresa-sozinha' | 'campo-a-campo'
  projetosNaExperiencia?: boolean
  datasCompletas?: boolean
  semFios?: boolean
  /** Os itens que começam com "Curso" vão para a formação. */
  cursosNaFormacao?: boolean
  arquivo: 'docx' | 'pdf'
}

export type Ats = Estrutura & {
  id: AtsId
  nome: string
  avisos: string[]
  dicas: Dicas
  dicaProjetosNaExperiencia?: string
  /** Trechos de endereço que identificam a plataforma. */
  enderecos: string[]
}

const COMUM: Estrutura = {
  ordem: ['resumo', 'habilidades', 'principal', 'extras', 'certificacoes', 'idiomas', 'disponibilidade-da-area'],
  formato: 'padrao',
  arquivo: 'pdf',
}

/** Para mudar a estrutura de uma plataforma, mexa só aqui. */
const ESTRUTURAS: Record<AtsId, Estrutura & { enderecos: string[] }> = {
  gupy: {
    ordem: ['resumo', 'principal-sem-projetos', 'certificacoes', 'habilidades', 'idiomas', 'extras', 'disponibilidade-da-area'],
    titulos: { experiencia: 'Experiência' },
    formato: 'periodo-no-titulo', projetosNaExperiencia: true, arquivo: 'docx', enderecos: ['gupy.io'],
  },
  greenhouse: { ...COMUM, enderecos: ['greenhouse.io', 'grnh.se'] },
  lever: {
    ordem: ['resumo', 'experiencia', 'projetos', 'habilidades', 'formacao', 'extras', 'certificacoes', 'idiomas', 'disponibilidade-da-area'],
    formato: 'empresa-sozinha', arquivo: 'pdf', enderecos: ['lever.co'],
  },
  workday: {
    ordem: ['resumo', 'principal-sem-projetos', 'habilidades', 'projetos', 'extras', 'certificacoes', 'idiomas', 'disponibilidade-da-area'],
    formato: 'campo-a-campo', arquivo: 'pdf', enderecos: ['myworkdayjobs.com', 'myworkdaysite.com', 'workday.com'],
  },
  bullhorn: {
    ordem: ['resumo', 'disponibilidade', 'habilidades', 'principal', 'extras', 'certificacoes', 'idiomas'],
    formato: 'padrao', semFios: true, arquivo: 'pdf', enderecos: ['bullhornstaffing.com', 'bullhornreach.com', 'bullhorn.com'],
  },
  smartrecruiters: { ...COMUM, datasCompletas: true, arquivo: 'docx', enderecos: ['smartrecruiters.com', 'smrtr.io'] },
  quickin: { ...COMUM, enderecos: ['quickin.io'] },
  solides: {
    ordem: ['resumo', 'habilidades', 'competencias', 'principal', 'extras', 'certificacoes', 'idiomas', 'disponibilidade-da-area'],
    titulos: { habilidades: 'Habilidades Técnicas' },
    formato: 'padrao', arquivo: 'pdf', enderecos: ['solides.com', 'solides.jobs'],
  },
  'vagas-com': {
    ordem: ['objetivo', 'resumo', 'formacao', 'idiomas', 'experiencia', 'projetos', 'habilidades', 'extras', 'certificacoes'],
    titulos: { formacao: 'Formação Acadêmica e Complementar', experiencia: 'Histórico Profissional', habilidades: 'Conhecimentos Técnicos', certificacoes: 'Informações Complementares' },
    formato: 'padrao', cursosNaFormacao: true, arquivo: 'pdf', enderecos: ['vagas.com'],
  },
  inhire: { ...COMUM, enderecos: ['inhire.app', 'inhire.com'] },
  // A Recrutei extrai as habilidades técnicas e as comportamentais em separado.
  recrutei: {
    ...COMUM, enderecos: ['recrutei.com'],
    ordem: ['resumo', 'habilidades', 'competencias', 'principal', 'extras', 'certificacoes', 'idiomas', 'disponibilidade-da-area'],
  },
  abler: { ...COMUM, enderecos: ['abler.com'] },
}

export const TITULOS: Record<Secao, string> = {
  objetivo: 'Objetivo Profissional',
  resumo: 'Resumo Profissional',
  experiencia: 'Experiência Profissional',
  projetos: 'Projetos',
  formacao: 'Formação Acadêmica',
  habilidades: 'Habilidades',
  certificacoes: 'Cursos e Certificações',
  idiomas: 'Idiomas',
  competencias: 'Competências Comportamentais',
  disponibilidade: 'Disponibilidade',
  extras: '',
}

/** Em ordem alfabética, como aparece em todas as listas. "Outra área" fica por último. */
export const AREAS = (areasJson as Area[]).toSorted((a, b) => Number(!!a.geral) - Number(!!b.geral) || a.nome.localeCompare(b.nome, 'pt-BR'))
/** Como a área aparece nas listas de escolha. */
export const rotuloDaArea = (a: Area) => (a.geral ? `${a.nome} (não achei a minha)` : a.nome)
export const ATS = (textosJson as Omit<Ats, keyof Estrutura | 'enderecos'>[]).map(
  (t) => ({ ...t, ...ESTRUTURAS[t.id] }) as Ats,
).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

export const buscarArea = (slug: string) => AREAS.find((a) => a.slug === slug)
export const buscarAts = (id: string) => ATS.find((a) => a.id === id)

const noDominio = (host: string, dominio: string) => [dominio, `${dominio}.br`].some((d) => host === d || host.endsWith(`.${d}`))

function atsDoLink(link: string): Ats | undefined {
  let url: URL
  try {
    url = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`)
  } catch {
    return undefined
  }
  const pelaPlataforma = ATS.find((a) => a.enderecos.some((d) => noDominio(url.hostname, d)))
  // O Greenhouse põe este código no endereço quando a vaga fica no site da própria empresa.
  return pelaPlataforma ?? (/^\d+$/.test(url.searchParams.get('gh_jid') ?? '') ? buscarAts('greenhouse') : undefined)
}

/** Reconhece a plataforma pelo endereço da vaga, mesmo que ele venha no meio de um texto. */
export function atsPeloEndereco(texto: string): Ats | undefined {
  // O que vier colado antes do link ("Vaga:https://") sai. Um link dentro de outro fica como está.
  const partes = texto.slice(0, 5000).split(/[\s<>"“”()[\]]+/).map((p) => p.replace(/^[^/?#]*?(?=https?:\/\/)/i, '').replace(/[.,;:!]+$/, ''))
  for (const parte of partes) {
    const achado = parte.includes('.') ? atsDoLink(parte) : undefined
    if (achado) return achado
  }
  return undefined
}
