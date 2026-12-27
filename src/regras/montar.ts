import type { Curriculo, Experiencia, Formacao, Linha, Projeto, Secao } from '../dominio/curriculo'
import { limparTexto } from '../dominio/texto'
import { TITULOS, type Area, type Ats } from './dados'

const limpa = (s: string) => limparTexto(s).replace(/\s+/g, ' ').trim()
const junta = (...partes: string[]) => partes.map(limpa).filter(Boolean).join(' | ')
const periodo = (p: { inicio: string; fim: string }) => [p.inicio, p.fim].map(limpa).filter(Boolean).join(' - ')
const cheios = (l: string[]) => l.map(limpa).filter(Boolean)
/** Falso para uma ficha recém-adicionada, ainda em branco. */
export const temTexto = (o: Record<string, unknown>) =>
  Object.values(o).some((v) => (Array.isArray(v) ? cheios(v as string[]).length > 0 : !!limpa(String(v ?? ''))))

/** "Bacharelado em Direito" -> "Direito" */
const nomeDaArea = (f: Formacao) => {
  const curso = limpa(f.curso)
  const grau = limpa(f.grau)
  if (!grau || curso.toLowerCase() === grau.toLowerCase()) return ''
  const semGrau = curso.toLowerCase().startsWith(grau.toLowerCase()) ? curso.slice(grau.length).replace(/^\s*(em|de)\s+/i, '') : curso
  return semGrau
}

/** Seções preenchidas que o modelo da plataforma não tem. Quem chama precisa avisar: nada some em silêncio. */
export function foraDoModelo(c: Curriculo, ats: Ats, area?: Area): Secao[] {
  const usa = (s: Secao) => ats.ordem.includes(s) || (s === 'disponibilidade' && !!area?.disponibilidadeSempre)
  return (['objetivo', 'competencias', 'disponibilidade'] as const).filter((s) => !usa(s) && cheios([c[s]].flat()).length > 0)
}

/** Aplica as regras da plataforma e da área ao conteúdo. Nunca cria informação. */
export function montar(c: Curriculo, ats: Ats, area?: Area): Linha[] {
  const saida: Linha[] = []
  let atual: Linha['secao'] = 'topo'
  const poe = (tipo: Linha['tipo'], texto: string, inicioDeRegistro?: boolean) => {
    const t = limpa(texto)
    if (t) saida.push({ tipo, texto: t, secao: atual, ...(inicioDeRegistro ? { inicioDeRegistro } : {}) })
  }
  const itens = (l: string[]) => l.forEach((i) => poe('item', i))
  const campos = (pares: [string, string][]) => {
    let primeiro = true
    for (const [rotulo, valor] of pares) {
      if (!limpa(valor)) continue
      poe('texto', `${rotulo}: ${valor}`, primeiro)
      primeiro = false
    }
  }

  poe('nome', c.nome)
  poe('titulo', c.titulo)
  poe('texto', junta(c.cidade, c.telefone, c.email))
  poe('texto', junta(...c.links))

  const experiencia = (e: Experiencia) => {
    if (ats.formato === 'campo-a-campo') {
      campos([['Cargo', e.cargo], ['Empresa', e.empresa], ['Local', e.local], ['Início', e.inicio], ['Término', e.fim]])
      if (cheios(e.itens).length) poe('texto', 'Atividades:')
    } else if (ats.formato === 'periodo-no-titulo') {
      poe('cargo', junta(e.cargo, periodo(e)))
      poe('texto', junta(e.empresa, e.local))
    } else if (ats.formato === 'empresa-sozinha') {
      poe('cargo', e.empresa || e.cargo)
      poe('texto', junta(e.empresa ? e.cargo : '', periodo(e), e.local))
    } else {
      poe('cargo', junta(e.cargo, e.empresa))
      poe('texto', junta(periodo(e), e.local))
    }
    itens(e.itens)
  }

  const projeto = (p: Projeto) => {
    if (ats.projetosNaExperiencia) {
      const ehProjeto = /projeto/i.test(p.tipo)
      const rotulo = ehProjeto ? limpa(p.tipo) : 'Projeto'
      poe('cargo', junta(limpa(p.nome) ? `${rotulo}: ${limpa(p.nome)}` : rotulo, periodo(p)))
      poe('texto', ehProjeto ? p.local : junta(p.tipo, p.local))
    } else {
      poe('cargo', junta(p.nome, p.tipo))
      poe('texto', junta(periodo(p), p.local))
    }
    itens(p.itens)
  }

  const formacao = (f: Formacao) => {
    if (ats.formato === 'campo-a-campo') {
      const area = nomeDaArea(f)
      campos([
        ['Instituição', f.instituicao],
        ['Curso', f.grau ? area : f.curso],
        ['Grau', f.grau],
        ['Início', f.inicio],
        ['Conclusão', f.fim],
        // Situação simples ("Concluído") já fica clara pela data de conclusão.
        ['Situação', /^conclu[ií]d[oa]$/i.test(limpa(f.situacao)) ? '' : f.situacao],
      ])
    } else if (ats.formato === 'periodo-no-titulo') {
      poe('cargo', junta(f.curso, periodo(f)))
      poe('texto', junta(f.instituicao, f.situacao))
    } else {
      poe('cargo', junta(f.curso, f.instituicao))
      poe('texto', junta(periodo(f), f.situacao))
    }
  }

  const experiencias = c.experiencias.filter(temTexto)
  const projetos = c.projetos.filter(temTexto)
  const formacoes = c.formacoes.filter(temTexto)
  // Só o que a pessoa chamou de curso: o resto pode ser certificado.
  const ehCurso = (t: string) => !!ats.cursosNaFormacao && /^(mini)?cursos?(?!\p{L})/iu.test(limpa(t))
  const certificacoes = [
    ...c.certificacoes.filter((t) => !ehCurso(t)),
    ...(ats.id === 'vagas-com' && area?.disponibilidadeSempre ? c.disponibilidade : []),
  ]

  const conteudo: Record<Exclude<Secao, 'extras'>, () => void> = {
    objetivo: () => poe('texto', c.objetivo || c.titulo),
    resumo: () => poe('texto', c.resumo),
    experiencia: () => {
      experiencias.forEach(experiencia)
      if (ats.projetosNaExperiencia) projetos.forEach(projeto)
    },
    projetos: () => (ats.projetosNaExperiencia ? undefined : projetos.forEach(projeto)),
    formacao: () => {
      formacoes.forEach(formacao)
      itens(c.certificacoes.filter(ehCurso))
    },
    habilidades: () => itens(c.habilidades),
    certificacoes: () => itens(certificacoes),
    idiomas: () => poe('item', junta(...c.idiomas)),
    competencias: () => itens(c.competencias),
    disponibilidade: () => itens(c.disponibilidade),
  }

  const secao = (s: Secao) => {
    atual = s
    if (s === 'extras') {
      for (const e of c.extras.filter((x) => cheios(x.itens).length)) {
        poe('secao', e.titulo || 'Informações Adicionais')
        itens(e.itens)
      }
      return
    }
    const antes = saida.length
    conteudo[s]()
    if (saida.length === antes) return // seção vazia não aparece
    const titulo = ats.titulos?.[s] ?? (s === 'projetos' ? (area?.tituloProjetos ?? TITULOS.projetos) : TITULOS[s])
    saida.splice(antes, 0, { tipo: 'secao', texto: titulo, secao: s })
  }

  for (const bloco of ats.ordem) {
    if (bloco === 'principal') (area?.formacaoPrimeiro ? ['formacao', 'experiencia', 'projetos'] : ['experiencia', 'projetos', 'formacao']).forEach((s) => secao(s as Secao))
    else if (bloco === 'principal-sem-projetos') (area?.formacaoPrimeiro ? ['formacao', 'experiencia'] : ['experiencia', 'formacao']).forEach((s) => secao(s as Secao))
    else if (bloco === 'disponibilidade-da-area') { if (area?.disponibilidadeSempre) secao('disponibilidade') }
    else secao(bloco)
  }
  return saida
}
