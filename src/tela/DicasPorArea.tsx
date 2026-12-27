import { useEffect, useMemo, useState } from 'react'
import type { Linha } from '../dominio/curriculo'
import { AREAS, ATS, buscarArea, buscarAts, rotuloDaArea, type Area, type Ats } from '../regras/dados'
import { exemploDaArea } from '../regras/exemplos'
import { montar } from '../regras/montar'
import { baixar } from '../saida/baixar'
import { corpoLatex, gerarLatex } from '../saida/latex'
import { Fonte } from './Editor'

type Modo = 'word' | 'overleaf'
const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1)

/** Agrupa as linhas em blocos: o topo e cada seção. */
function blocos(linhas: Linha[]) {
  const r: Linha[][] = []
  for (const l of linhas) if (!r.length || l.tipo === 'secao') r.push([l]); else r.at(-1)!.push(l)
  return r
}
function dicasDo(b: Linha[], area: Area, ats: Ats) {
  const s = b[0].secao
  const daArea = s === 'extras' ? area.extras.find((e) => e.titulo === b[0].texto)?.dica : area.dicas[s]
  let doAts = ats.dicas[s]?.replace('{abrev}', area.abreviacao)
  if (s === 'experiencia' && ats.dicaProjetosNaExperiencia && b.some((l) => /^projeto/i.test(l.texto))) doAts = `${doAts ?? ''} ${ats.dicaProjetosNaExperiencia}`.trim()
  return { daArea, doAts }
}

const deQue = (area: Area) => (area.geral ? 'geral' : `de ${area.nome}`)
const passosWord = (area: Area, ats: Ats): [string, string][] => [
  ['Comece pelo exemplo', `Baixe o exemplo ${deQue(area)} em Word e troque os dados pelos seus. Prefere do zero? Abra um documento A4 em branco e siga a ordem das seções abaixo.`],
  ['Use os estilos do Word', 'Nome em "Título", seções em "Título 1", cargos em "Título 2" e listas com o marcador do próprio Word. No Google Docs, os estilos ficam no mesmo menu.'],
  ['Mantenha simples', 'Uma coluna e uma fonte comum, como Calibri ou Arial, em tamanho 11. Nada de tabela, caixa de texto, ícone, foto ou barra de nível.'],
  ['Contatos no corpo da página', 'Não use cabeçalho nem rodapé: algumas plataformas não leem o que está ali.'],
  ['Passou de uma página?', 'Corte texto antes de diminuir a letra. Com muitos anos de experiência, duas páginas são normais.'],
  ['Salve com seu nome', `Use Curriculo-Nome-Sobrenome. Para ${ats.nome}, envie em ${ats.arquivo === 'docx' ? 'Word (.docx)' : 'PDF: Arquivo > Salvar como > PDF'}, salvo se a vaga pedir outro formato.`],
]
const passosOverleaf = (area: Area): [string, string][] => [
  ['Crie um projeto vazio', 'Em overleaf.com, clique em New Project, depois em Blank project, dê um nome e clique em Create.'],
  ['Cole o código', `Copie o código do exemplo ${deQue(area)}, apague tudo o que estiver em main.tex e cole no lugar.`],
  ['Troque os dados', 'O título da seção fica em \\section*{...}, o cargo em \\cargo{...} e cada item da lista depois de \\item. Não mexa no que vem antes de \\begin{document}.'],
  ['Cuidado com os símbolos', 'Antes de &, %, #, _ e $, coloque uma barra invertida: C\\#, 30\\%, R\\$ 40 mil. Sem ela, o Overleaf mostra erro ou some com o texto.'],
  ['Gere o PDF', 'Clique em Recompile. O botão de baixar o PDF fica ao lado. Se der erro, veja a linha indicada: quase sempre é uma chave ou barra faltando.'],
  ['Teste a leitura', 'Abra o PDF, copie tudo e cole no bloco de notas. Se o texto sair em ordem e com os acentos certos, a plataforma também deve conseguir ler.'],
]

export function DicasPorArea({ area: daVaga, ats: atsDaVaga }: { area: string; ats: string }) {
  const [slug, setSlug] = useState(daVaga || 'administrativo')
  const [id, setId] = useState(atsDaVaga || 'greenhouse')
  const [modo, setModo] = useState<Modo>('word')
  const [aviso, setAviso] = useState('')
  useEffect(() => { if (daVaga) setSlug(daVaga) }, [daVaga])
  useEffect(() => { if (atsDaVaga) setId(atsDaVaga) }, [atsDaVaga])
  useEffect(() => setAviso(''), [slug, id, modo])

  const area = buscarArea(slug)!
  const ats = buscarAts(id)!
  const linhas = useMemo(() => montar(exemploDaArea(slug, ats), ats, area), [slug, ats, area])
  const passos = modo === 'word' ? passosWord(area, ats) : passosOverleaf(area)
  const arquivo = `Exemplo-${slug}-${id}`

  const tentar = async (f: () => Promise<unknown>, certo: string, errado = 'Não deu certo. Tente de novo.') => {
    try { await f(); setAviso(certo) } catch { setAviso(errado) }
  }
  const word = () => tentar(async () => baixar(await (await import('../saida/word')).gerarWord(linhas, ats, ''), `${arquivo}.docx`), 'Exemplo gerado. Troque todos os dados antes de usar.')
  const tex = () => tentar(() => baixar(new Blob([gerarLatex(linhas, ats, '')], { type: 'text/x-tex' }), `${arquivo}.tex`), 'Exemplo gerado. Troque todos os dados antes de usar.')
  const copiar = () => tentar(() => navigator.clipboard.writeText(gerarLatex(linhas, ats, '')), 'Código copiado. Cole em main.tex, no Overleaf.', 'O navegador não deixou copiar. Baixe o exemplo em .tex.')

  return (
    <main id="pagina-dicas" className="min-h-dvh py-12 sm:py-16" aria-labelledby="t-dicas">
      <div className="mx-auto max-w-5xl px-4">
        <h1 id="t-dicas" className="text-4xl font-bold">Estrutura por área</h1>
        <p className="mt-2 max-w-2xl text-lg text-suave">Escolha sua área e veja a ordem das seções, o que escrever em cada uma e um exemplo pronto.</p>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div><label htmlFor="d-area" className="block font-bold text-area">Área</label>
            <select id="d-area" className="campo mt-1" value={slug} onChange={(e) => setSlug(e.target.value)}>{AREAS.map((a) => <option key={a.slug} value={a.slug}>{rotuloDaArea(a)}</option>)}</select></div>
          <div><label htmlFor="d-ats" className="block font-bold text-ats">Plataforma</label>
            <select id="d-ats" className="campo mt-1" value={id} onChange={(e) => setId(e.target.value)}>{ATS.map((a) => <option key={a.id} value={a.id}>{a.nome}{a.id === 'greenhouse' ? ' (serve como modelo geral)' : ''}</option>)}</select></div>
        </div>

        <div className="mt-6 grid grid-cols-2 overflow-hidden rounded-md border border-tinta bg-painel sm:inline-grid" role="group" aria-label="Como você vai montar o currículo">
          {([['word', 'À mão, no Word'], ['overleaf', 'No Overleaf (LaTeX)']] as const).map(([m, t]) => <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)} className={`min-h-12 px-3 font-bold sm:px-5 ${modo === m ? 'bg-forte text-sobre-forte' : ''}`}>{t}</button>)}
        </div>

        <div className="mt-6 rounded-xl bg-painel p-5 sm:p-7">
          <h2 className="text-2xl font-bold">{area.geral ? 'Exemplo geral' : area.nome}: {modo === 'word' ? 'montar no Word ou no Google Docs' : 'montar no Overleaf (LaTeX)'}</h2>
          <ol className="mt-4 grid gap-x-10 gap-y-4 md:grid-cols-2">
            {passos.map(([t, d], i) => <li key={t} className="flex gap-3"><b aria-hidden className="w-5 shrink-0 text-right">{i + 1}.</b><p className="text-pretty wrap-anywhere"><b>{t}{t.endsWith('?') ? '' : '.'}</b> {d}</p></li>)}
          </ol>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {modo === 'word' ? <button type="button" className="botao-forte" onClick={() => void word()}>Baixar exemplo em Word</button>
              : <><button type="button" className="botao-forte" onClick={() => void copiar()}>Copiar código</button><button type="button" className="botao-leve" onClick={() => void tex()}>Baixar exemplo em .tex</button></>}
            <p role="status" className="font-bold text-ats">{aviso}</p>
          </div>
        </div>

        <h2 className="mt-10 text-2xl font-bold">O que vai em cada parte</h2>
        <p className="mt-1 text-suave">Nesta ordem. Todos os dados do exemplo são fictícios.</p>
        <ol className="mt-4 space-y-4">
          {blocos(linhas).map((b, i) => {
            const { daArea, doAts } = dicasDo(b, area, ats)
            const topo = b[0].tipo !== 'secao'
            return (
              <li key={i} className="grid gap-4 rounded-xl bg-painel p-5 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-8">
                <div>
                  <h3 className="text-lg font-bold">{topo ? 'Nome e contatos' : b[0].texto}</h3>
                  {daArea && <p className="mt-2 text-area">{maiuscula(daArea)}</p>}
                  {doAts && <p className="mt-2 text-ats"><b>{ats.nome}.</b> {maiuscula(doAts)}</p>}
                </div>
                {modo === 'word'
                  ? <div className="folha rounded-sm border border-linha p-4 wrap-anywhere">{b.map((l, j) => <p key={j} className={`${l.tipo} ${l.tipo === 'secao' && !ats.semFios ? 'com-fio' : ''} ${j === 0 ? '!mt-0' : ''}`}>{l.texto}</p>)}</div>
                  : <pre tabIndex={0} aria-label={`Código de ${topo ? 'nome e contatos' : b[0].texto}`} className="overflow-x-auto rounded-sm border border-linha bg-mesa/40 p-4 text-sm whitespace-pre-wrap wrap-anywhere"><code>{corpoLatex(b)}</code></pre>}
              </li>
            )
          })}
        </ol>

        <div className="mt-6 rounded-xl bg-painel p-5 sm:p-7">
          <h2 className="text-xl font-bold">{area.geral ? 'Registro profissional' : `Regras da profissão em ${area.nome}`}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">{area.regras.map((r) => <li key={r.texto}>{r.texto} <Fonte texto={r.fonte} /></li>)}</ul>
          <p className="mt-3 text-sm text-suave">Consulta feita em dezembro de 2026. Isto não é orientação jurídica: em caso de dúvida, procure o seu conselho.</p>
        </div>
        <a href="#curriculo" className="botao-leve mt-8">Voltar ao currículo</a>
      </div>
    </main>
  )
}
