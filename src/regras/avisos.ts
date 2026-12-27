import type { Curriculo } from '../dominio/curriculo'
import { paraPdf, somem, temEmoji } from '../dominio/texto'
import { escapar } from '../saida/latex'
import { TITULOS, type Area, type Ats } from './dados'
import { foraDoModelo, temTexto } from './montar'
import { suspeitas } from './suspeitas'
import { dataImpossivel } from '../leitura/datas'

/** `fora`: conteúdo que não vai para o arquivo nesta plataforma. */
export type Aviso = {
  nivel: 'corrigir' | 'melhorar' | 'fora'
  texto: string
  /** Id do campo na tela, para ir direto a ele. */
  campo?: string
  /** A tela pergunta antes de baixar. */
  grave?: boolean
}

/** Só o ano, ou o ano com o semestre: "2024.1". */
const soAno = (d: string) => /^\d{4}(\.[12])?$/.test(d.trim())
/** Número que cresce com o tempo, para comparar datas. Sem mês válido, devolve NaN. */
const ordem = (d: string) => { const m = d.trim().match(/^(?:(\d{2})\/)?(\d{2})\/(\d{4})$/); return m && +m[2] >= 1 && +m[2] <= 12 && (!m[1] || (+m[1] >= 1 && +m[1] <= 31)) ? +m[3] * 372 + +m[2] * 31 + +(m[1] ?? 0) : NaN }
const semDia = (d: string) => /^\d{2}\/\d{4}$/.test(d.trim())

/** Aponta o que falta. O sistema nunca preenche por conta própria. */
export function avisos(c: Curriculo, ats: Ats, area?: Area): Aviso[] {
  const r: Aviso[] = []
  const corrigir = (texto: string, campo?: string) => r.push({ nivel: 'corrigir', texto, campo })
  const grave = (texto: string, campo?: string) => r.push({ nivel: 'corrigir', texto, campo, grave: true })
  const melhorar = (texto: string) => r.push({ nivel: 'melhorar', texto })

  for (const s of foraDoModelo(c, ats, area)) r.push({ nivel: 'fora', texto: `O modelo da ${ats.nome} não tem a seção "${TITULOS[s]}". O que está nela continua aqui, mas não vai para o arquivo. Se for importante para a vaga, leve para o resumo ou para a experiência.` })

  if (!c.nome.trim()) grave('Falta o seu nome.', 'nome')
  if (!c.email.trim()) corrigir('Falta o e-mail.', 'email')
  if (!c.telefone.trim()) corrigir('Falta o telefone.', 'telefone')
  if (!c.cidade.trim()) corrigir('Falta a cidade com o estado.', 'cidade')
  if (!c.titulo.trim()) corrigir('Falta o título do currículo. Use o nome do cargo que está no anúncio.', 'titulo')
  if (!c.resumo.trim()) corrigir('Falta o resumo profissional.', 'resumo')

  for (const s of suspeitas(c)) grave(s.texto, s.campo)

  const tudo = JSON.stringify(c)
  if (/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(tudo)) grave('Há um CPF no texto. Retire: ele não deve ir no currículo.')
  if (/[²³º°ª]/.test(tudo)) melhorar('Há símbolos como ² ou º, que alguns leitores trocam. Escreva por extenso, como "metros quadrados" ou "sexto".')

  // Uma letra perdida muda o texto; um símbolo perdido, como uma estrela, só precisa sair.
  const lista = (cs: string[]) => cs.slice(0, 8).join(' ')
  const semPdf = somem(tudo, paraPdf)
  const semLatex = somem(tudo, escapar).filter((c) => !semPdf.includes(c))
  const letras = (cs: string[]) => cs.filter((c) => /\p{L}/u.test(c))
  if (letras(semPdf).length) corrigir(`Estas letras não saem no PDF nem no LaTeX: ${lista(letras(semPdf))}. Escreva com letras do alfabeto latino ou baixe em Word.`)
  if (letras(semLatex).length) corrigir(`Estas letras não saem no LaTeX: ${lista(letras(semLatex))}. Baixe em Word ou PDF.`)
  const simbolos = semPdf.filter((c) => !/\p{L}/u.test(c))
  if (simbolos.length) melhorar(`Estes símbolos não saem no PDF: ${lista(simbolos)}. Retire ou escreva por extenso: algumas plataformas também não leem.`)
  if (temEmoji(tudo)) melhorar('Há emoji no texto. Retire: algumas plataformas não leem, e ele não aparece no PDF nem no LaTeX.')

  c.experiencias.forEach((e, i) => {
    if (!temTexto(e)) return
    const nome = e.cargo || e.empresa || `experiência ${i + 1}`
    if (!e.cargo.trim()) grave(`Falta o cargo em "${nome}".`, `experiencias-${i}-cargo`)
    // Quem trabalha por conta própria pode não ter empresa.
    if (!e.empresa.trim()) (/aut[oôó]nom|freelanc|conta pr[oó]pria|profissional liberal/i.test(e.cargo) ? melhorar : grave)(`Falta a empresa em "${nome}".`, `experiencias-${i}-empresa`)
    if (!e.inicio.trim() || !e.fim.trim()) corrigir(`Falta o período em "${nome}".`, `experiencias-${i}-${e.inicio.trim() ? 'fim' : 'inicio'}`)
    else if (soAno(e.inicio) || soAno(e.fim)) corrigir(`Coloque o mês nas datas de "${nome}", no formato MM/AAAA.`, `experiencias-${i}-${soAno(e.inicio) ? 'inicio' : 'fim'}`)
    if (!e.itens.some((x) => x.trim())) melhorar(`Descreva o que você fez em "${nome}".`)
    if (ats.formato === 'padrao' && `${e.cargo} | ${e.empresa}`.length > 88) melhorar(`Cargo e empresa de "${nome}" não cabem em uma linha. Se puder, encurte um deles.`)
  })
  c.projetos.forEach((p, i) => {
    if (temTexto(p) && !p.nome.trim()) corrigir(`Falta o nome do projeto ${i + 1}.`, `projetos-${i}-nome`)
    if (p.nome && (!p.inicio || !p.fim)) melhorar(`O projeto "${p.nome}" está sem período. Se durou menos de um mês, repita o mês no início e no fim.`)
  })
  c.formacoes.forEach((f, i) => {
    if (temTexto(f) && !f.curso.trim()) grave(`Falta o nome do curso em "${f.instituicao.trim() || `curso ${i + 1}`}".`, `formacoes-${i}-curso`)
    if (f.curso.trim() && !f.instituicao.trim()) corrigir(`Falta a instituição em "${f.curso}".`, `formacoes-${i}-instituicao`)
    if (f.curso && (soAno(f.inicio) || soAno(f.fim))) melhorar(`Coloque o mês nas datas de "${f.curso}".`)
    if (f.curso && !f.situacao) melhorar(`Informe a situação de "${f.curso}": concluído, em andamento ou trancado.`)
  })
  for (const lista of ['experiencias', 'projetos', 'formacoes'] as const) for (const [i, x] of c[lista].entries()) {
    const nome = ('cargo' in x && (x.cargo || x.empresa)) || ('nome' in x && x.nome) || ('curso' in x && x.curso) || 'um item sem nome'
    const errada = (['inicio', 'fim'] as const).find((k) => dataImpossivel(x[k]))
    if (errada) grave(`A data "${x[errada].trim()}" em "${nome}" não existe. Corrija.`, `${lista}-${i}-${errada}`)
    else if (ordem(x.fim) < ordem(x.inicio)) grave(`Em "${nome}", o fim vem antes do início.`, `${lista}-${i}-fim`)
  }
  if (c.experiencias.length && !c.experiencias.some((e) => e.itens.some((i) => /\d/.test(i)))) melhorar('Nenhuma experiência tem número. Se você tiver um dado real, como volume, prazo ou resultado, inclua.')

  if (ats.datasCompletas && [...c.experiencias, ...c.projetos, ...c.formacoes].some((x) => semDia(x.inicio) || semDia(x.fim)))
    corrigir(`A ${ats.nome} recomenda datas com dia, mês e ano. Consulte sua carteira de trabalho e seu diploma e use DD/MM/AAAA.`)
  if (ats.id === 'gupy') {
    if (/\b\d{2}\/\d{4}\b/.test([c.resumo, ...c.experiencias.flatMap((e) => e.itens), ...c.projetos.flatMap((p) => p.itens)].join(' '))) corrigir('Na Gupy, tire as datas do resumo e das descrições. Elas podem confundir a leitura.')
    const n = c.habilidades.flatMap((h) => h.replace(/^[^:]*:/, '').split(',')).filter((x) => x.trim()).length
    if (n > 30) melhorar(`Você tem ${n} habilidades, e o cadastro da Gupy aceita até 30. Comece pelas que aparecem na vaga.`)
  }
  if (ats.ordem.includes('competencias') && !c.competencias.some((x) => x.trim())) melhorar(`O modelo da ${ats.nome} tem competências comportamentais. Conte uma situação real para cada uma.`)
  if (ats.ordem.includes('disponibilidade') && !c.disponibilidade.some((x) => x.trim())) melhorar(`Consultorias que usam ${ats.nome} se orientam pela disponibilidade: início, modelo de trabalho e contratação.`)
  if (area?.registro && !new RegExp(`(?<![\\p{L}\\d/.-])${area.registro.sigla}(?!\\p{L})`, 'iu').test([c.titulo, ...c.links].join(' '))) melhorar(`Em ${area.nome}, o registro profissional costuma ir no topo. Formato: ${area.registro.formato}.`)
  // Dois empregos com o mesmo cargo gerariam o mesmo aviso duas vezes.
  return r.filter((a, i) => r.findIndex((b) => b.texto === a.texto) === i)
}
