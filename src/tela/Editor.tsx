import { createContext, use, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Controller, FormProvider, useFieldArray, useForm, useFormContext, useWatch } from 'react-hook-form'
import { curriculoSchema, type Curriculo, type Secao } from '../dominio/curriculo'
import { avisos as calcular, type Aviso } from '../regras/avisos'
import { AREAS, ATS, buscarArea, buscarAts, rotuloDaArea, type Area, type Ats } from '../regras/dados'
import { montar } from '../regras/montar'
import { ParteAusente } from '../dominio/carregar'
import { baixar } from '../saida/baixar'
import { carregarPdf, carregarWord, prepararDownload } from '../saida/geradores'
import { Folha } from './Folha'
import type { Lido } from './Inicio'

type Props = { lido: Lido; area: string; ats: string; mudarArea: (v: string) => void; mudarAts: (v: string) => void; voltar: () => void }

type Tipo = 'docx' | 'pdf' | 'tex'
const NOMES: Record<Tipo, string> = { docx: 'Word (.docx)', pdf: 'PDF', tex: 'LaTeX (.tex)' }

const ANTIGA = 'Uma parte do site não carregou: ele pode ter sido atualizado depois que você abriu esta página, ou a internet falhou. Word e PDF podem não baixar. Se ainda não editou, recarregue a página e envie o currículo de novo. Se já editou, baixe antes em LaTeX, que continua funcionando, ou copie os seus textos.'

/** Campos com algo grave, para destacar. */
const ComErro = createContext<ReadonlySet<string>>(new Set())

const linhasDe = (t: string) => t.split('\n')

function Texto({ nome, rotulo, dica, ...p }: { nome: string; rotulo: string; dica?: string; placeholder?: string; list?: string; type?: string; autoComplete?: string }) {
  const { register } = useFormContext()
  const id = nome.replaceAll('.', '-')
  const errado = use(ComErro).has(id)
  return (
    <div>
      <label htmlFor={id} className="block font-bold">{rotulo}</label>
      <input id={id} aria-invalid={errado} aria-describedby={dica && `${id}-ajuda`} className="campo mt-1" autoComplete="off" {...p} {...register(nome)} />
      {dica && <p id={`${id}-ajuda`} className="mt-1 text-sm text-suave">{dica}</p>}
    </div>
  )
}

function AreaDeTexto({ nome, rotulo, linhas = 4 }: { nome: string; rotulo: string; linhas?: number }) {
  const { register } = useFormContext()
  const id = nome.replaceAll('.', '-')
  return <div><label htmlFor={id} className="block font-bold">{rotulo}</label><textarea id={id} rows={linhas} className="campo mt-1" {...register(nome)} /></div>
}

/** Lista de textos: um por linha é mais rápido de corrigir do que vários campos. */
function Lista({ nome, rotulo, linhas = 4, ajuda = 'Um por linha.' }: { nome: string; rotulo: string; linhas?: number; ajuda?: string }) {
  const { control } = useFormContext()
  const id = nome.replaceAll('.', '-')
  const errado = use(ComErro).has(id)
  return (
    <Controller control={control} name={nome} render={({ field }) => {
      const v = (field.value as string[] | undefined) ?? []
      return (
        <div>
          <label htmlFor={id} className="block font-bold">{rotulo}</label>
          <textarea id={id} aria-invalid={errado} aria-describedby={`${id}-ajuda`} className="campo mt-1" rows={Math.min(12, Math.max(linhas, v.reduce((s, l) => s + 1 + Math.floor(l.length / 62), 0)))}
            value={v.join('\n')} onBlur={field.onBlur} onChange={(e) => field.onChange(linhasDe(e.target.value))} />
          <p id={`${id}-ajuda`} className="mt-1 text-sm text-suave">{ajuda}</p>
        </div>
      )
    }} />
  )
}

function Dicas({ secao, area, ats }: { secao: Secao | 'topo'; area: Area; ats: Ats }) {
  const daArea = area.dicas[secao]
  let doAts = ats.dicas[secao]?.replace('{abrev}', area.abreviacao)
  if (secao === 'experiencia' && ats.dicaProjetosNaExperiencia) doAts = `${doAts ?? ''} ${ats.dicaProjetosNaExperiencia}`.trim()
  const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)
  if (!daArea && !doAts) return null
  return (
    <div className="mb-4 space-y-2 text-[0.95rem]">
      {daArea && <p className="rounded-md bg-area-claro px-3 py-2 text-area"><b>{area.geral ? 'Dica geral' : area.nome}.</b> {maiuscula(daArea)}</p>}
      {doAts && <p className="rounded-md bg-ats-claro px-3 py-2 text-ats"><b>{ats.nome}.</b> {maiuscula(doAts)}</p>}
    </div>
  )
}

function Grupo({ titulo, aberto, children }: { titulo: string; aberto?: boolean; children: ReactNode }) {
  return (
    <details open={aberto} className="group border-t border-linha first:border-t-0">
      <summary className="flex min-h-14 list-none items-center justify-between px-5 text-lg font-bold [&::-webkit-details-marker]:hidden">
        <h2>{titulo}</h2><span aria-hidden className="text-2xl font-normal text-suave group-open:rotate-45">+</span>
      </summary>
      <div className="px-5 pb-6">{children}</div>
    </details>
  )
}

const VAZIOS = {
  experiencias: { cargo: '', empresa: '', inicio: '', fim: '', local: '', itens: [] },
  projetos: { nome: '', tipo: '', inicio: '', fim: '', local: '', itens: [] },
  formacoes: { curso: '', grau: '', instituicao: '', inicio: '', fim: '', situacao: '' },
  extras: { titulo: '', itens: [] },
}
function Registros<K extends keyof typeof VAZIOS>({ nome, adicionar, rotulo, children }: { nome: K; adicionar: string; rotulo: string; children: (base: string) => ReactNode }) {
  const { control, getValues } = useFormContext<Curriculo>()
  const { fields, append, remove, move, insert } = useFieldArray({ control, name: nome })
  const [feito, setFeito] = useState('')
  const [removido, setRemovido] = useState<{ i: number; dados: unknown }>()
  const mais = useRef<HTMLButtonElement>(null)
  const qual = (i: number) => <span className="sr-only"> {rotulo.toLowerCase()} {i + 1}</span>
  const mover = (de: number, para: number) => { move(de, para); setFeito(`${rotulo} ${de + 1} foi para a posição ${para + 1}.`); setTimeout(() => document.querySelector<HTMLElement>(`#ficha-${nome}-${para} button`)?.focus()) }
  const tirar = (i: number) => { setRemovido({ i, dados: structuredClone(getValues(nome)[i]) }); remove(i); setFeito(`${rotulo} ${i + 1} saiu da lista. Para recuperar, use Desfazer remoção.`); mais.current?.focus() }
  return (
    <div className="space-y-4">
      {fields.map((f, i) => (
        <fieldset key={f.id} id={`ficha-${nome}-${i}`} className="rounded-lg border border-linha p-4">
          <legend className="px-1 text-suave">{rotulo} {i + 1}</legend>
          <div className="space-y-3">{children(`${nome}.${i}`)}</div>
          <div className="mt-3 flex flex-wrap gap-2">
            {i > 0 && <button type="button" className="botao-leve" onClick={() => mover(i, i - 1)}>Subir{qual(i)}</button>}
            {i < fields.length - 1 && <button type="button" className="botao-leve" onClick={() => mover(i, i + 1)}>Descer{qual(i)}</button>}
            <button type="button" className="botao-leve text-falta" onClick={() => tirar(i)}>Remover{qual(i)}</button>
          </div>
        </fieldset>
      ))}
      <div className="flex flex-wrap gap-2">
        <button ref={mais} type="button" className="botao-leve" onClick={() => append(VAZIOS[nome] as never)}>{adicionar}</button>
        {removido && <button type="button" className="botao-leve" onClick={() => { insert(Math.min(removido.i, fields.length), removido.dados as never); setRemovido(undefined); setFeito(`${rotulo} ${removido.i + 1} voltou.`) }}>Desfazer remoção</button>}
      </div>
      <p role="status" className="sr-only">{feito}</p>
    </div>
  )
}

const nomeDoArquivo = (c: Curriculo, ats: Ats) =>
  ['Curriculo', ...c.nome.split(/\s+/), ats.nome].map((p) => p.normalize('NFD').replace(/[^A-Za-z0-9]/g, '')).filter(Boolean).join('-')

const quantos = (n: number, um: string, varios: string, nenhum = '') => (n ? `${n} ${n === 1 ? um : varios}` : nenhum)
/** "3 empregos, 2 cursos e 2 idiomas", para a pessoa notar na hora se faltou algo. */
function encontrado(c: Curriculo): string {
  const p = [
    quantos(c.experiencias.length, 'emprego', 'empregos', 'nenhum emprego'), quantos(c.projetos.length, 'projeto', 'projetos'),
    quantos(c.formacoes.length, 'formação', 'formações', 'nenhuma formação'), quantos(c.certificacoes.length, 'curso ou certificado', 'cursos ou certificados'),
    quantos(c.idiomas.length, 'idioma', 'idiomas'), quantos(c.extras.length, 'outra seção', 'outras seções'),
  ].filter(Boolean)
  return `${p.slice(0, -1).join(', ')} e ${p.at(-1)}`
}

/** Item da lista de avisos. Quando tem campo, leva até ele. */
function ItemAviso({ aviso, ir }: { aviso: Aviso; ir: (campo: string) => void }) {
  return aviso.campo ? <button type="button" className="text-left align-top underline underline-offset-2" onClick={() => ir(aviso.campo!)}>{aviso.texto}</button> : aviso.texto
}

export function Editor({ lido, area: slug, ats: id, mudarArea, mudarAts, voltar }: Props) {
  const form = useForm<Curriculo>({ defaultValues: lido.curriculo })
  const valores = useWatch({ control: form.control })
  const [aba, setAba] = useState<'editar' | 'ver'>('editar')
  const [ocupado, setOcupado] = useState<'' | Tipo>('')
  const [erro, setErro] = useState('')
  const [baixado, setBaixado] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const area = buscarArea(slug)!
  const ats = buscarAts(id)!

  const c = useMemo(() => curriculoSchema.parse(valores), [valores])
  const linhas = useMemo(() => montar(c, ats, area), [c, ats, area])
  const lista = useMemo(() => calcular(c, ats, area), [c, ats, area])
  const faltas = lista.filter((a) => a.nivel === 'corrigir')
  const graves = lista.filter((a) => a.grave)
  const comErro = useMemo(() => new Set(lista.flatMap((a) => (a.grave && a.campo ? [a.campo] : []))), [lista])
  const fora = lista.filter((a) => a.nivel === 'fora')
  const melhorias = lista.filter((a) => a.nivel === 'melhorar')
  const resumo = faltas.length ? `Falta corrigir: ${faltas.length}` : 'Nada obrigatório faltando'
  /** A seção aparece se a plataforma usa ou se já tem conteúdo, para nada ficar escondido. */
  const usa = (s: 'objetivo' | 'competencias' | 'disponibilidade') => ats.ordem.includes(s) || (s === 'disponibilidade' && area.disponibilidadeSempre) || [c[s]].flat().some((t) => t.trim())

  // Sem esperar o clique: se o site for atualizado durante a edição, o download continua funcionando.
  useEffect(() => { let aqui = true; void prepararDownload().then((deu) => { if (aqui && !deu) setErro(ANTIGA) }); return () => { aqui = false } }, [])

  const gerar = async (tipo: Tipo) => {
    setErro(''); setBaixado(`Gerando ${NOMES[tipo]}.`); setOcupado(tipo)
    try {
      const b = tipo === 'tex' ? new Blob([(await import('../saida/latex')).gerarLatex(linhas, ats, c.nome)], { type: 'text/x-tex' }) : tipo === 'docx' ? await (await carregarWord()).gerarWord(linhas, ats, c.nome) : await (await carregarPdf()).gerarPdf(linhas, ats, c.nome)
      await baixar(b, `${nomeDoArquivo(c, ats)}.${tipo}`)
      setBaixado(`Arquivo ${NOMES[tipo]} pronto.`)
    } catch (e) { setBaixado(''); setErro(e instanceof ParteAusente ? ANTIGA : 'Não consegui gerar o arquivo. Confira sua internet e tente de novo, ou use outro formato. Não recarregue a página: isso apaga o que você preencheu.') }
    finally { setOcupado('') }
  }
  const pergunta = useRef<HTMLDialogElement>(null)
  const [pendente, setPendente] = useState<Tipo>('docx')
  const pedir = (tipo: Tipo) => { if (graves.length) { setPendente(tipo); pergunta.current?.showModal() } else void gerar(tipo) }
  /** Abre a parte certa da tela e leva o foco ao campo. */
  const irPara = (campo?: string) => {
    pergunta.current?.close()
    setAba('editar')
    setTimeout(() => {
      const e = document.getElementById(campo ?? 'falta-corrigir')
      const grupo = e?.closest('details')
      if (grupo) grupo.open = true
      e?.scrollIntoView({ block: 'center' })
      e?.focus({ preventScroll: true })
    })
  }
  const botao = (tipo: Tipo) => (
    <button type="button" disabled={!linhas.length} aria-disabled={!!ocupado} onClick={() => { if (!ocupado) pedir(tipo) }} className={`${ats.arquivo === tipo ? 'botao-forte' : 'botao-leve'} disabled:opacity-50`}>
      {ocupado === tipo ? 'Gerando' : <><span className="sr-only">Baixar </span>{NOMES[tipo]}</>}
    </button>
  )

  return (
    <FormProvider {...form}>
     <ComErro value={comErro}>
     <main>
      <h1 className="sr-only">Edite seu currículo</h1>
      <p role="status" className="sr-only">{baixado}</p>
      <div className="barra z-10 bg-painel lg:sticky lg:top-13 lg:border-b lg:border-linha">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-end gap-x-4 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1 basis-36 sm:max-w-60"><label htmlFor="e-area" className="text-sm font-bold text-area">Área</label>
            <select id="e-area" className="campo" value={slug} onChange={(e) => mudarArea(e.target.value)}>{AREAS.map((a) => <option key={a.slug} value={a.slug}>{rotuloDaArea(a)}</option>)}</select></div>
          <div className="min-w-0 flex-1 basis-36 sm:max-w-52"><label htmlFor="e-ats" className="text-sm font-bold text-ats">Plataforma</label>
            <select id="e-ats" className="campo" value={id} onChange={(e) => mudarAts(e.target.value)}>{ATS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select></div>
          <div className="w-full sm:ml-auto sm:w-auto"><p className="text-sm"><b>Baixar.</b> Confira tudo antes de enviar.</p><div className="flex flex-wrap gap-2 [&>button]:flex-1 [&>button]:px-3">{botao('docx')}{botao('pdf')}{botao('tex')}</div></div>
        </div>
      </div>
        <div className="abas sticky top-13 z-10 flex border-y border-linha bg-painel lg:hidden" role="group" aria-label="Alternar entre editar e ver">
          {(['editar', 'ver'] as const).map((a) => <button key={a} type="button" aria-pressed={aba === a} onClick={() => setAba(a)} className={`min-h-12 flex-1 font-bold ${aba === a ? 'bg-forte text-sobre-forte' : ''}`}>{a === 'editar' ? 'Editar' : 'Ver currículo'}</button>)}
        </div>

      {erro && <p role="alert" className="mx-auto mt-4 max-w-[1500px] px-4"><span className="block rounded-md bg-falta-claro px-4 py-3 text-falta">{erro}</span></p>}
      <div className="mx-auto grid max-w-[1500px] gap-6 px-4 py-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <div className={`${aba === 'ver' ? 'hidden lg:block' : ''} min-w-0 space-y-4`}>
          {lido.arquivo && (
            <section className="rounded-xl bg-painel p-5" aria-label="Sobre a leitura do arquivo">
              <h2 className="text-lg font-bold">Confira o que foi lido</h2>
              <p className="mt-2">Encontrei {encontrado(lido.curriculo)}. <b>Está certo?</b> Se faltar algo, compare com o seu arquivo.</p>
              {lido.avisos.map((a, i) => <p key={i} className="mt-2">{a}</p>)}
              {lido.sobras.length > 0 && <>
                <p className="mt-2">Estes trechos do seu arquivo não entraram em nenhum campo. Se fizerem falta, copie para o lugar certo:</p>
                <ul tabIndex={0} aria-label="Trechos que sobraram" className="mt-2 max-h-48 list-disc space-y-1 overflow-auto pl-5 text-suave">{lido.sobras.map((s, i) => <li key={i}>{s}</li>)}</ul>
              </>}
            </section>
          )}

          <section className="rounded-xl bg-painel p-5" aria-label="O que falta">
            <h2 id="falta-corrigir" tabIndex={-1} className="text-lg font-bold">{resumo}</h2>
            <p role="status" className="sr-only">{resumo}</p>
            {faltas.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-falta">{faltas.map((a) => <li key={a.texto}><ItemAviso aviso={a} ir={irPara} /></li>)}</ul>}
            {fora.length > 0 && <div className="mt-4"><h3 className="font-bold">Não vai para o arquivo</h3><ul className="mt-1 list-disc space-y-1 pl-5">{fora.map((a) => <li key={a.texto}>{a.texto}</li>)}</ul></div>}
            {melhorias.length > 0 && <details className="mt-3"><summary className="font-bold">Dá para melhorar: {melhorias.length}</summary><ul className="mt-2 list-disc space-y-1 pl-5">{melhorias.map((a) => <li key={a.texto}>{a.texto}</li>)}</ul></details>}
          </section>

          <section className="rounded-xl bg-ats-claro p-5 text-ats" aria-label={`Sobre a ${ats.nome}`}>
            <h2 className="text-lg font-bold">{ats.nome}</h2>
            <ul className="mt-1 list-disc space-y-1 pl-5">{ats.avisos.map((a) => <li key={a}>{a}</li>)}</ul>
          </section>

          <form className="rounded-xl bg-painel" onSubmit={(e) => e.preventDefault()} aria-label="Dados do currículo">
            <Grupo titulo="Dados de contato" aberto>
              <Dicas secao="topo" area={area} ats={ats} />
              <div className="space-y-3">
                <Texto nome="nome" rotulo="Nome completo" autoComplete="name" />
                <Texto nome="titulo" rotulo="Título" dica="O nome do cargo, igual ao do anúncio." />
                <div className="grid gap-3 sm:grid-cols-2"><Texto nome="cidade" rotulo="Cidade e estado" placeholder="Rio de Janeiro, RJ" /><Texto nome="telefone" rotulo="Telefone" type="tel" autoComplete="tel" placeholder="(21) 90000-0000" /></div>
                <Texto nome="email" rotulo="E-mail" type="email" autoComplete="email" />
                <Lista nome="links" rotulo="Links e registro profissional" linhas={2} ajuda={`Um por linha: LinkedIn, portfólio${area.registro ? `, ${area.registro.formato}` : ''}.`} />
              </div>
            </Grupo>
            <Grupo titulo="Resumo" aberto><Dicas secao="resumo" area={area} ats={ats} /><AreaDeTexto nome="resumo" rotulo="Resumo profissional" linhas={5} />
              {usa('objetivo') && <div className="mt-4"><Dicas secao="objetivo" area={area} ats={ats} /><Texto nome="objetivo" rotulo="Objetivo profissional" /></div>}
            </Grupo>
            <Grupo titulo="Experiência" aberto>
              <Dicas secao="experiencia" area={area} ats={ats} />
              <Registros nome="experiencias" rotulo="Experiência" adicionar="Adicionar experiência">{(b) => <>
                <Texto nome={`${b}.cargo`} rotulo="Cargo" /><Texto nome={`${b}.empresa`} rotulo="Empresa" />
                <div className="grid gap-3 sm:grid-cols-3"><Texto nome={`${b}.inicio`} rotulo="Início" placeholder={ats.datasCompletas ? 'DD/MM/AAAA' : 'MM/AAAA'} /><Texto nome={`${b}.fim`} rotulo="Fim" placeholder="Atual" /><Texto nome={`${b}.local`} rotulo="Cidade" /></div>
                <Lista nome={`${b}.itens`} rotulo="O que você fez" ajuda="Um item por linha. Comece com um verbo e, se tiver, termine com um resultado real." />
              </>}</Registros>
            </Grupo>
            <Grupo titulo="Projetos">
              <Dicas secao="projetos" area={area} ats={ats} />
              <Registros nome="projetos" rotulo="Projeto" adicionar="Adicionar projeto">{(b) => <>
                <Texto nome={`${b}.nome`} rotulo="Nome do projeto" /><Texto nome={`${b}.tipo`} rotulo="Tipo" placeholder="Projeto acadêmico, projeto pessoal" />
                <div className="grid gap-3 sm:grid-cols-3"><Texto nome={`${b}.inicio`} rotulo="Início" placeholder="MM/AAAA" /><Texto nome={`${b}.fim`} rotulo="Fim" placeholder="MM/AAAA" /><Texto nome={`${b}.local`} rotulo="Cidade ou link" /></div>
                <Lista nome={`${b}.itens`} rotulo="Descrição" linhas={3} />
              </>}</Registros>
            </Grupo>
            <Grupo titulo="Formação" aberto>
              <Dicas secao="formacao" area={area} ats={ats} />
              <Registros nome="formacoes" rotulo="Curso" adicionar="Adicionar curso">{(b) => <>
                <Texto nome={`${b}.curso`} rotulo="Curso" placeholder="Bacharelado em Administração" /><Texto nome={`${b}.instituicao`} rotulo="Instituição" />
                <div className="grid gap-3 sm:grid-cols-2"><Texto nome={`${b}.grau`} rotulo="Grau" list="graus" /><Texto nome={`${b}.situacao`} rotulo="Situação" list="situacoes" /></div>
                <div className="grid gap-3 sm:grid-cols-2"><Texto nome={`${b}.inicio`} rotulo="Início" placeholder="MM/AAAA" /><Texto nome={`${b}.fim`} rotulo="Conclusão ou previsão" placeholder="MM/AAAA" /></div>
              </>}</Registros>
              <datalist id="graus">{['Ensino Médio', 'Técnico', 'Tecnólogo', 'Bacharelado', 'Licenciatura', 'Especialização', 'MBA', 'Mestrado', 'Doutorado'].map((g) => <option key={g} value={g} />)}</datalist>
              <datalist id="situacoes">{['Concluído', 'Em andamento', 'Trancado'].map((g) => <option key={g} value={g} />)}</datalist>
            </Grupo>
            <Grupo titulo="Habilidades"><Dicas secao="habilidades" area={area} ats={ats} /><Lista nome="habilidades" rotulo="Habilidades" linhas={5} ajuda="Um grupo por linha, como: Sistemas: Excel, SAP, Power BI." /></Grupo>
            <Grupo titulo="Cursos, certificações e idiomas">
              <Dicas secao="certificacoes" area={area} ats={ats} /><Lista nome="certificacoes" rotulo="Cursos e certificações" ajuda="Um por linha, com instituição e ano." />
              <div className="mt-4"><Dicas secao="idiomas" area={area} ats={ats} /><Lista nome="idiomas" rotulo="Idiomas" linhas={2} ajuda="Um por linha, como: Inglês: intermediário." /></div>
            </Grupo>
            {usa('competencias') && <Grupo titulo="Competências comportamentais"><Dicas secao="competencias" area={area} ats={ats} /><Lista nome="competencias" rotulo="Competências" linhas={3} ajuda="Uma por linha, como: Organização: controlei os prazos de 200 processos." /></Grupo>}
            {usa('disponibilidade') && <Grupo titulo="Disponibilidade"><Dicas secao="disponibilidade" area={area} ats={ats} /><Lista nome="disponibilidade" rotulo="Disponibilidade" linhas={3} ajuda="Uma por linha, como: Início: imediato." /></Grupo>}
            <Grupo titulo="Outras seções">
              {area.extras.map((e) => <p key={e.titulo} className="mb-3 rounded-md bg-area-claro px-3 py-2 text-area"><b>{e.titulo}.</b> {e.dica.charAt(0).toUpperCase() + e.dica.slice(1)}</p>)}
              <Registros nome="extras" rotulo="Seção" adicionar="Adicionar seção">{(b) => <><Texto nome={`${b}.titulo`} rotulo="Título da seção" placeholder={area.extras[0]?.titulo ?? 'Trabalho Voluntário'} /><Lista nome={`${b}.itens`} rotulo="Itens" linhas={3} /></>}</Registros>
            </Grupo>
          </form>

          <section className="rounded-xl bg-painel p-5" aria-label="Ajustes à mão">
            <h2 className="text-lg font-bold">Quer ajustar à mão depois?</h2>
            <p className="mt-2">Baixe em Word: o arquivo é um documento comum, sem proteção, e abre também no Google Docs e no LibreOffice. Para editar no Overleaf, baixe em LaTeX.</p>
            <p className="mt-2"><a className="font-bold text-area underline" href="#dicas">{area.geral ? 'Ver um exemplo de estrutura' : `Ver como estruturar em ${area.nome}`}</a></p>
          </section>

          <section className="rounded-xl bg-painel p-5" aria-label="Regras da profissão">
            <h2 className="text-lg font-bold">{area.geral ? 'Registro profissional' : `Regras em ${area.nome}`}</h2>
            <ul className="mt-2 list-disc space-y-2 pl-5">{area.regras.map((r) => <li key={r.texto}>{r.texto} <Fonte texto={r.fonte} /></li>)}</ul>
          </section>

          <div className="flex flex-wrap items-center gap-3">
            {confirmar ? <><p role="alert">Isso apaga o que você preencheu.</p><button type="button" className="botao-leve text-falta" onClick={voltar}>Apagar e recomeçar</button><button type="button" autoFocus className="botao-leve" onClick={() => setConfirmar(false)}>Continuar editando</button></>
              : <button type="button" className="botao-leve" onClick={() => setConfirmar(true)}>Começar com outro currículo</button>}
          </div>
        </div>

        <div className={`${aba === 'editar' ? 'hidden lg:block' : ''} min-w-0`}>
          <div tabIndex={0} role="region" aria-label="Como o currículo vai ficar" className="lg:sticky lg:top-[9.5rem] lg:max-h-[calc(100vh-10.5rem)] lg:overflow-auto lg:pb-4"><Folha linhas={linhas} ats={ats} /></div>
        </div>
      </div>
      <dialog ref={pergunta} aria-labelledby="t-pergunta" className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-borda bg-painel p-0 text-tinta backdrop:bg-black/60">
        <div className="p-5 sm:p-7">
          <h2 id="t-pergunta" className="text-xl font-bold">{graves.length === 1 ? 'Ainda há 1 item importante para corrigir' : `Ainda há ${graves.length} itens importantes para corrigir`}</h2>
          <ul className="mt-3 list-disc space-y-1 pl-5">{graves.slice(0, 5).map((a) => <li key={a.texto}>{a.texto}</li>)}</ul>
          {graves.length > 5 && <p className="mt-2">E mais {graves.length - 5} na lista "Falta corrigir".</p>}
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="botao-forte" onClick={() => irPara(graves[0]?.campo)}>Corrigir agora</button>
            <button type="button" className="botao-leve" onClick={() => { pergunta.current?.close(); void gerar(pendente) }}>Baixar assim mesmo</button>
          </div>
        </div>
      </dialog>
     </main>
     </ComErro>
    </FormProvider>
  )
}

/** Mostra os links escritos em Markdown nos dados da área. */
export function Fonte({ texto }: { texto: string }) {
  const partes = texto.split(/(\[[^\]]+\]\([^)]+\))/)
  return <span className="text-suave">Fonte: {partes.map((p, i) => { const m = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/); return m ? <a key={i} className="text-area underline" href={m[2]} target="_blank" rel="noreferrer">{m[1]}<span className="sr-only"> (abre em nova aba)</span></a> : p })}.</span>
}

