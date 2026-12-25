import type { Curriculo } from '../dominio/curriculo'
import { temEmoji } from '../dominio/texto'
import { TITULOS, type Area, type Ats } from './dados'
import { foraDoModelo, temTexto } from './montar'

/** `fora`: conteúdo que não vai para o arquivo nesta plataforma. */
export type Aviso = { nivel: 'corrigir' | 'melhorar' | 'fora'; texto: string }

const soAno = (d: string) => /^\d{4}$/.test(d.trim())
/** Número que cresce com o tempo, para comparar datas. Sem mês válido, devolve NaN. */
const ordem = (d: string) => { const m = d.trim().match(/^(?:(\d{2})\/)?(\d{2})\/(\d{4})$/); return m && +m[2] >= 1 && +m[2] <= 12 && (!m[1] || (+m[1] >= 1 && +m[1] <= 31)) ? +m[3] * 372 + +m[2] * 31 + +(m[1] ?? 0) : NaN }
const pareceData = (d: string) => /^(\d{2}\/)?\d{2}\/\d{4}$/.test(d.trim())
const semDia = (d: string) => /^\d{2}\/\d{4}$/.test(d.trim())

/** Aponta o que falta. O sistema nunca preenche por conta própria. */
export function avisos(c: Curriculo, ats: Ats, area?: Area): Aviso[] {
  const r: Aviso[] = []
  const corrigir = (texto: string) => r.push({ nivel: 'corrigir', texto })
  const melhorar = (texto: string) => r.push({ nivel: 'melhorar', texto })

  for (const s of foraDoModelo(c, ats, area)) r.push({ nivel: 'fora', texto: `O modelo da ${ats.nome} não tem a seção "${TITULOS[s]}". O que está nela continua aqui, mas não vai para o arquivo. Se for importante para a vaga, leve para o resumo ou para a experiência.` })

  if (!c.nome.trim()) corrigir('Falta o seu nome.')
  if (!c.email.trim()) corrigir('Falta o e-mail.')
  if (!c.telefone.trim()) corrigir('Falta o telefone.')
  if (!c.cidade.trim()) corrigir('Falta a cidade com o estado.')
  if (!c.titulo.trim()) corrigir('Falta o título do currículo. Use o nome do cargo que está no anúncio.')
  if (!c.resumo.trim()) corrigir('Falta o resumo profissional.')

  const tudo = JSON.stringify(c)
  if (/\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/.test(tudo)) corrigir('Há um CPF no texto. Retire: ele não deve ir no currículo.')
  if (/[²³º°ª]/.test(tudo)) melhorar('Há símbolos como ² ou º, que alguns leitores trocam. Escreva por extenso, como "metros quadrados" ou "sexto".')

  if (temEmoji(tudo)) melhorar('Há emoji no texto. Retire: algumas plataformas não leem, e ele não aparece no PDF nem no LaTeX.')

  c.experiencias.forEach((e, i) => {
    if (!temTexto(e)) return
    const nome = e.cargo || e.empresa || `experiência ${i + 1}`
    if (!e.cargo.trim()) corrigir(`Falta o cargo em "${nome}".`)
    if (!e.empresa.trim()) corrigir(`Falta a empresa em "${nome}".`)
    if (!e.inicio.trim() || !e.fim.trim()) corrigir(`Falta o período em "${nome}".`)
    else if (soAno(e.inicio) || soAno(e.fim)) corrigir(`Coloque o mês nas datas de "${nome}", no formato MM/AAAA.`)
    if (!e.itens.some((x) => x.trim())) melhorar(`Descreva o que você fez em "${nome}".`)
    if (ats.formato === 'padrao' && `${e.cargo} | ${e.empresa}`.length > 88) melhorar(`Cargo e empresa de "${nome}" não cabem em uma linha. Se puder, encurte um deles.`)
  })
  c.projetos.forEach((p, i) => {
    if (temTexto(p) && !p.nome.trim()) corrigir(`Falta o nome do projeto ${i + 1}.`)
    if (p.nome && (!p.inicio || !p.fim)) melhorar(`O projeto "${p.nome}" está sem período. Se durou menos de um mês, repita o mês no início e no fim.`)
  })
  c.formacoes.forEach((f) => {
    if (f.curso && (soAno(f.inicio) || soAno(f.fim))) melhorar(`Coloque o mês nas datas de "${f.curso}".`)
    if (f.curso && !f.situacao) melhorar(`Informe a situação de "${f.curso}": concluído, em andamento ou trancado.`)
  })
  for (const x of [...c.experiencias, ...c.projetos, ...c.formacoes]) {
    const nome = ('cargo' in x && (x.cargo || x.empresa)) || ('nome' in x && x.nome) || ('curso' in x && x.curso) || 'um item sem nome'
    const errada = [x.inicio, x.fim].find((d) => pareceData(d) && Number.isNaN(ordem(d)))
    if (errada) corrigir(`A data "${errada.trim()}" em "${nome}" não existe.`)
    else if (ordem(x.fim) < ordem(x.inicio)) corrigir(`Em "${nome}", o fim vem antes do início.`)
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
