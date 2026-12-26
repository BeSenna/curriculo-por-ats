import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { Acessibilidade } from './tela/Acessibilidade'
import { ComoUsar } from './tela/ComoUsar'
import { DicasPorArea } from './tela/DicasPorArea'
import { Editor } from './tela/Editor'
import { Inicio, type Lido } from './tela/Inicio'
import { focarTitulo } from './tela/foco'
import { Privacidade } from './tela/Privacidade'
import { Rodape } from './tela/Rodape'
import { BotaoTema } from './tela/Tema'
import { VoltarAoTopo } from './tela/VoltarAoTopo'

const TITULOS = { '#curriculo': 'Meu currículo', '#como-usar': 'Como usar', '#dicas': 'Estrutura por área', '#privacidade': 'Privacidade e LGPD' }

/** A página inicial é o currículo: qualquer outro endereço cai nela. */
const paginaAtual = () => (location.hash in TITULOS ? location.hash : '#curriculo') as keyof typeof TITULOS

const PAGINAS = [['#curriculo', 'Meu currículo'], ['#como-usar', 'Como usar'], ['#dicas', 'Estrutura por área']] as const

export function App() {
  const [area, setArea] = useState('')
  const [ats, setAts] = useState('')
  const [lido, setLido] = useState<Lido>()

  // O currículo continua montado nas outras páginas, para não perder nada.
  const [pagina, setPagina] = useState(paginaAtual)
  const anterior = useRef(pagina)
  const rolagem = useRef(0)
  useEffect(() => {
    const muda = () => setPagina(paginaAtual())
    window.addEventListener('hashchange', muda)
    return () => window.removeEventListener('hashchange', muda)
  }, [])
  useLayoutEffect(() => {
    if (anterior.current === pagina) return
    anterior.current = pagina
    window.scrollTo({ top: pagina === '#curriculo' ? rolagem.current : 0, behavior: 'instant' })
  }, [pagina])
  const montou = useRef(false)
  useEffect(() => {
    document.title = `${TITULOS[pagina]} | Currículo por ATS`
    if (montou.current) focarTitulo()
  }, [pagina, lido])
  useEffect(() => { montou.current = true; return () => { montou.current = false } }, [])
  const guardarRolagem = () => { if (pagina === '#curriculo') rolagem.current = window.scrollY }

  const recomecar = () => { rolagem.current = 0; setLido(undefined); window.scrollTo(0, 0) }
  const pergunta = useRef<HTMLDialogElement>(null)
  /** O nome do site leva ao começo. Com um currículo aberto isso apaga tudo, então pergunta antes. */
  const irAoInicio = (e: MouseEvent) => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return // abrir em outra aba
    if (lido) { e.preventDefault(); pergunta.current?.showModal(); return }
    rolagem.current = 0
    if (pagina === '#curriculo') { e.preventDefault(); window.scrollTo(0, 0); focarTitulo() }
  }
  const responder = (apagar: boolean) => {
    pergunta.current?.close()
    if (apagar) recomecar()
    location.hash = '#curriculo'
  }

  // Soltar um arquivo fora da área certa faria o navegador sair da página e apagar tudo.
  useEffect(() => {
    const barra = (e: DragEvent) => e.preventDefault()
    window.addEventListener('dragover', barra)
    window.addEventListener('drop', barra)
    return () => { window.removeEventListener('dragover', barra); window.removeEventListener('drop', barra) }
  }, [])

  // Nada fica salvo: avisa antes de fechar a página com dados preenchidos.
  useEffect(() => {
    if (!lido) return
    const avisa = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', avisa)
    return () => window.removeEventListener('beforeunload', avisa)
  }, [lido])

  return (
    <div onClickCapture={(e) => { if ((e.target as Element).closest?.('a[href^="#"]')) guardarRolagem() }}>
      <a href="#conteudo" onClick={(e) => { e.preventDefault(); focarTitulo() }} className="sr-only focus:not-sr-only focus:fixed focus:top-1 focus:left-2 focus:z-30 focus:rounded-md focus:bg-painel focus:px-4 focus:py-3 focus:font-bold focus:text-tinta">Pular para o conteúdo</a>
      <header className="topo sticky top-0 z-20 h-13 bg-topo text-white">
        <div className="mx-auto flex h-full max-w-[1500px] items-center gap-x-1 px-4 sm:gap-x-3">
          <a href="#curriculo" onClick={irAoInicio} className="hidden min-h-11 items-center text-lg whitespace-nowrap sm:flex font-bold focus-visible:outline-white">Currículo por ATS</a>
          <nav aria-label="Páginas" className="-ml-1.5 flex min-w-0 overflow-x-auto sm:ml-auto">
            {PAGINAS.map(([h, t]) => <a key={h} href={h} aria-current={pagina === h ? 'page' : undefined} className="flex min-h-11 items-center px-1.5 text-[0.9rem] whitespace-nowrap underline-offset-8 hover:underline focus-visible:outline-white aria-[current=page]:font-bold aria-[current=page]:underline sm:px-3 sm:text-base">{t.startsWith('Meu ') && <span className="whitespace-pre max-[379px]:sr-only">Meu </span>}<span className={t.startsWith('Meu ') ? 'max-[379px]:capitalize' : undefined}>{t.replace(' por área', '').replace('Meu ', '')}</span>{t.endsWith(' por área') && <span className="whitespace-pre max-sm:sr-only"> por área</span>}</a>)}
          </nav>
          <div className="-mr-2 ml-auto flex shrink-0 sm:ml-0"><BotaoTema /><Acessibilidade /></div>
        </div>
      </header>
      <div id="conteudo">
      <div hidden={pagina !== '#curriculo'}>
        {lido
          ? <Editor lido={lido} area={area} ats={ats} mudarArea={setArea} mudarAts={setAts} voltar={recomecar} />
          : <Inicio area={area} ats={ats} mudarArea={setArea} mudarAts={setAts} pronto={(l) => { setLido(l); window.scrollTo(0, 0) }} />}
      </div>
      <div hidden={pagina !== '#como-usar'}><ComoUsar /></div>
      <div hidden={pagina !== '#dicas'}><DicasPorArea area={area} ats={ats} /></div>
      <div hidden={pagina !== '#privacidade'}><Privacidade /></div>
      </div>
      <Rodape />
      <dialog ref={pergunta} aria-labelledby="t-inicio" className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] rounded-xl border border-borda bg-painel p-0 text-tinta backdrop:bg-black/60">
        <div className="p-5 sm:p-7">
          <h2 id="t-inicio" className="text-xl font-bold">Voltar ao início e recomeçar?</h2>
          <p className="mt-2">Isso apaga o que você preencheu. Se ainda não baixou o currículo, baixe antes.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" autoFocus className="botao-forte" onClick={() => responder(false)}>Continuar editando</button>
            <button type="button" className="botao-leve text-falta" onClick={() => responder(true)}>Apagar e recomeçar</button>
          </div>
        </div>
      </dialog>
      <VoltarAoTopo />
    </div>
  )
}
