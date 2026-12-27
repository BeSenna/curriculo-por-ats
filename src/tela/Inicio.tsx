import { ParteAusente } from '../dominio/carregar'
import { useEffect, useRef, useState } from 'react'
import { curriculoVazio, type Curriculo } from '../dominio/curriculo'
import { formatoRecusado, lerArquivo } from '../leitura/arquivo'
import { AREAS, ATS, atsPeloEndereco, rotuloDaArea } from '../regras/dados'
import { paginaAtual } from './pagina'

/** `arquivo`: veio de um envio, e não de um currículo em branco. */
export type Lido = { curriculo: Curriculo; avisos: string[]; sobras: string[]; arquivo?: boolean }
type Props = { area: string; ats: string; mudarArea: (v: string) => void; mudarAts: (v: string) => void; pronto: (l: Lido) => void }

export function Inicio({ area, ats, mudarArea, mudarAts, pronto }: Props) {
  const [endereco, setEndereco] = useState('')
  const [lendo, setLendo] = useState('')
  const [erro, setErro] = useState('')
  const [falta, setFalta] = useState(false)
  const [sobre, setSobre] = useState(false)
  const [antiga, setAntiga] = useState(false)
  const pelaBusca = useRef('') // plataforma marcada pelo endereço, e não pela pessoa
  const achada = endereco.trim() ? atsPeloEndereco(endereco) : undefined
  const escolheu = area && ats

  const abrir = async (arquivo?: File) => {
    if (!arquivo || lendo) return // um arquivo por vez
    // Se o arquivo não serve, não adianta pedir a área antes.
    const recusa = formatoRecusado(arquivo.name)
    if (recusa) { setAntiga(false); setErro(recusa); return }
    if (!escolheu) { pedirEscolha('Escolha a área e a plataforma antes de enviar o arquivo.'); return }
    setErro(''); setAntiga(false); setLendo(arquivo.name)
    try { pronto({ ...(await lerArquivo(arquivo)), arquivo: true }) }
    catch (e) { if (e instanceof ParteAusente) setAntiga(true); else setErro(e instanceof Error && /^(Este|O arquivo|Formato|Não encontrei)/.test(e.message) ? e.message : 'Não consegui ler este arquivo. Ele pode estar protegido por senha ou danificado. Tente em Word ou preencha à mão.') }
    finally { setLendo('') }
  }
  // Soltar em qualquer lugar da página vale: errar a área tracejada por pouco não pode parecer defeito.
  const abrirAtual = useRef(abrir)
  useEffect(() => { abrirAtual.current = abrir })
  useEffect(() => {
    const solta = (e: DragEvent) => { if (paginaAtual() === '#curriculo') void abrirAtual.current(e.dataTransfer?.files[0]) }
    window.addEventListener('drop', solta)
    return () => window.removeEventListener('drop', solta)
  }, [])
  /** Ao digitar "vagas.companhia.com.br", o endereço passa por "vagas.com": se deixou de valer, a marcação sai. */
  const procurar = (texto: string) => {
    setEndereco(texto)
    const a = atsPeloEndereco(texto)
    if (a) { mudarAts(a.id); pelaBusca.current = a.id; setErro('') }
    else if (texto.trim() && pelaBusca.current) { if (ats === pelaBusca.current) mudarAts(''); pelaBusca.current = '' }
  }
  /** Avisa e leva ao primeiro campo que falta. */
  const pedirEscolha = (texto: string) => { setErro(texto); setFalta(true); document.getElementById(area ? 'ats' : 'area')?.focus() }
  const semArquivo = () => (escolheu ? pronto({ curriculo: curriculoVazio(), avisos: [], sobras: [] }) : pedirEscolha('Escolha a área e a plataforma antes de continuar.'))

  return (
    <main className="mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <h1 className="text-3xl leading-tight font-bold text-balance sm:text-4xl">Organize seu currículo para a plataforma da vaga</h1>
      <p className="mt-3 text-lg text-suave text-pretty">Envie o currículo que você já tem, confira os campos e baixe em Word, PDF ou LaTeX. É gratuito, e o arquivo não sai do seu aparelho.</p>
      <p className="mt-3 text-pretty">As sugestões se baseiam na documentação pública das plataformas e em boas práticas de currículo. Elas não garantem entrevista nem contratação.</p>

      <section className="mt-8 rounded-xl bg-painel p-5 sm:p-7" aria-labelledby="t-vaga">
        <h2 id="t-vaga" className="text-xl font-bold">A vaga</h2>
        <label className="mt-4 block font-bold" htmlFor="area">Sua área</label>
        <select id="area" aria-invalid={falta && !area} aria-describedby={falta && !area ? 'erro-inicio' : undefined} className="campo mt-1" value={area} onChange={(e) => { mudarArea(e.target.value); setErro('') }}>
          <option value="">Escolha a área</option>
          {AREAS.map((a) => <option key={a.slug} value={a.slug}>{rotuloDaArea(a)}</option>)}
        </select>

        <label className="mt-4 block font-bold" htmlFor="ats">Plataforma da vaga</label>
        <select id="ats" aria-invalid={falta && !ats} aria-describedby={falta && !ats ? 'erro-inicio' : undefined} className="campo mt-1" value={ats} onChange={(e) => { mudarAts(e.target.value); pelaBusca.current = ''; setErro('') }}>
          <option value="">Escolha a plataforma</option>
          {ATS.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>

        <label className="mt-4 block" htmlFor="link">Não sabe qual é? Cole o endereço da vaga</label>
        <input id="link" aria-describedby="r-link" className="campo mt-1" inputMode="url" placeholder="https://" value={endereco}
          onChange={(e) => procurar(e.target.value)} />
        <p id="r-link" className="mt-1 min-h-6 text-sm" role="status">
          {achada ? <span className="font-bold text-ats">Esta vaga usa {achada.nome}.</span>
            : endereco.length > 8 ? <span className="text-suave">Não reconheci a plataforma. Clique em "Candidatar-se" e copie o endereço da página que abrir. Se a candidatura for feita dentro do próprio LinkedIn, ou se não achar, use Greenhouse, que serve como modelo geral.</span> : null}
        </p>
      </section>

      <section className="mt-4 rounded-xl bg-painel p-5 sm:p-7" aria-labelledby="t-arq">
        <h2 id="t-arq" className="text-xl font-bold">Seu currículo</h2>
        <label htmlFor="arquivo"
          onDragOver={(e) => { e.preventDefault(); setSobre(true) }} onDragLeave={() => setSobre(false)}
          onDrop={(e) => { e.preventDefault(); setSobre(false); }}
          className={`mt-4 flex min-h-36 flex-col items-center justify-center rounded-lg border-2 border-dashed p-5 text-center focus-within:border-area ${sobre ? 'border-area bg-area-claro' : 'border-borda hover:border-tinta'}`}>
          <span className="text-lg font-bold">{lendo ? `Lendo ${lendo}` : 'Escolher arquivo PDF ou Word'}</span>
          <span className="mt-1 text-suave">{lendo ? 'Leva alguns segundos.' : 'ou arraste para cá, até 10 MB'}</span>
          <input id="arquivo" type="file" className="sr-only" accept=".pdf,.docx,.doc,.odt" disabled={!!lendo} onChange={(e) => { void abrir(e.target.files?.[0]); e.target.value = '' }} />
        </label>
        <p role="status" className="sr-only">{lendo && `Lendo ${lendo}. Leva alguns segundos.`}</p>
        {erro && <p id="erro-inicio" role="alert" className="mt-3 rounded-md bg-falta-claro px-4 py-3 text-falta">{erro}</p>}
        {antiga && (
          <div role="alert" className="mt-3 rounded-md bg-falta-claro px-4 py-3 text-falta">
            <p>Seu arquivo não tem problema: uma parte do site não carregou. Ele pode ter sido atualizado depois que você abriu esta página, ou a internet falhou. Recarregue e envie de novo.</p>
            <button type="button" className="botao-leve mt-3 text-tinta" onClick={() => location.reload()}>Recarregar a página</button>
          </div>
        )}
        <button type="button" className="botao-leve mt-4 disabled:opacity-50" disabled={!!lendo} onClick={semArquivo}>Preencher do zero</button>
      </section>
    </main>
  )
}
