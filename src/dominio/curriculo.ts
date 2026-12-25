import { z } from 'zod'

z.config({ jitless: true }) // sem gerar código em tempo de execução, que a política de segurança bloqueia

const texto = z.string().default('')
const lista = z.array(z.string()).default([])

export const experienciaSchema = z.object({ cargo: texto, empresa: texto, inicio: texto, fim: texto, local: texto, itens: lista })
export const projetoSchema = z.object({ nome: texto, tipo: texto, inicio: texto, fim: texto, local: texto, itens: lista })
export const formacaoSchema = z.object({ curso: texto, grau: texto, instituicao: texto, inicio: texto, fim: texto, situacao: texto })
export const extraSchema = z.object({ titulo: texto, itens: lista })

export const curriculoSchema = z.object({
  nome: texto,
  titulo: texto,
  cidade: texto,
  telefone: texto,
  email: texto,
  links: lista,
  resumo: texto,
  objetivo: texto,
  experiencias: z.array(experienciaSchema).default([]),
  projetos: z.array(projetoSchema).default([]),
  formacoes: z.array(formacaoSchema).default([]),
  habilidades: lista,
  certificacoes: lista,
  idiomas: lista,
  competencias: lista,
  disponibilidade: lista,
  extras: z.array(extraSchema).default([]),
})

export type Curriculo = z.infer<typeof curriculoSchema>
export type Experiencia = z.infer<typeof experienciaSchema>
export type Projeto = z.infer<typeof projetoSchema>
export type Formacao = z.infer<typeof formacaoSchema>
export type Extra = z.infer<typeof extraSchema>

export const curriculoVazio = (): Curriculo => curriculoSchema.parse({})

/** Blocos do currículo, sem depender de plataforma. */
export type Secao =
  | 'objetivo' | 'resumo' | 'experiencia' | 'projetos' | 'formacao' | 'habilidades'
  | 'certificacoes' | 'idiomas' | 'competencias' | 'disponibilidade' | 'extras'

/** Resultado das regras: linhas prontas para virar Word, PDF ou prévia. */
export type Linha = {
  tipo: 'nome' | 'titulo' | 'texto' | 'secao' | 'cargo' | 'item'
  texto: string
  secao: Secao | 'topo'
  /** Primeira linha de um registro escrito campo a campo (Workday). */
  inicioDeRegistro?: boolean
}
