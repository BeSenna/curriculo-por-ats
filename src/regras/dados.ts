import type { Secao } from '../dominio/curriculo'
import areasJson from './areas.json'
import textosJson from './ats-textos.json'

type Dicas = Partial<Record<Secao | 'topo', string>>

export type Area = {
  slug: string
  nome: string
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
  greenhouse: { ...COMUM, enderecos: ['greenhouse.io'] },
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
    formato: 'padrao', semFios: true, arquivo: 'pdf', enderecos: ['bullhorn'],
  },
  smartrecruiters: { ...COMUM, datasCompletas: true, arquivo: 'docx', enderecos: ['smartrecruiters.com'] },
  quickin: { ...COMUM, enderecos: ['quickin.io'] },
  solides: {
    ordem: ['resumo', 'habilidades', 'competencias', 'principal', 'extras', 'certificacoes', 'idiomas', 'disponibilidade-da-area'],
    titulos: { habilidades: 'Habilidades Técnicas' },
    formato: 'padrao', arquivo: 'pdf', enderecos: ['solides.com', 'solides.jobs'],
  },
  'vagas-com': {
    ordem: ['objetivo', 'resumo', 'formacao', 'idiomas', 'experiencia', 'projetos', 'habilidades', 'extras', 'certificacoes'],
    titulos: { experiencia: 'Histórico Profissional', habilidades: 'Conhecimentos Técnicos', certificacoes: 'Informações Complementares' },
    formato: 'padrao', arquivo: 'pdf', enderecos: ['vagas.com'],
  },
  inhire: { ...COMUM, enderecos: ['inhire.app', 'inhire.com'] },
  recrutei: { ...COMUM, enderecos: ['recrutei.com'] },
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

/** Em ordem alfabética, como aparece em todas as listas. */
export const AREAS = (areasJson as Area[]).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))
export const ATS = (textosJson as Omit<Ats, keyof Estrutura | 'enderecos'>[]).map(
  (t) => ({ ...t, ...ESTRUTURAS[t.id] }) as Ats,
).toSorted((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'))

export const buscarArea = (slug: string) => AREAS.find((a) => a.slug === slug)
export const buscarAts = (id: string) => ATS.find((a) => a.id === id)

/** Reconhece a plataforma pelo endereço da vaga. */
export function atsPeloEndereco(endereco: string): Ats | undefined {
  let host: string
  try {
    host = new URL(/^https?:\/\//i.test(endereco.trim()) ? endereco.trim() : `https://${endereco.trim()}`).hostname.toLowerCase()
  } catch {
    return undefined
  }
  const confere = (e: string) => (e.includes('.') ? new RegExp(`(^|\\.)${e.replace('.', '\\.')}(\\.br)?$`).test(host) : host.includes(e))
  return ATS.find((a) => a.enderecos.some(confere))
}
