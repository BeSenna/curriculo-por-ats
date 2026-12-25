import { useEffect, useRef, useState } from 'react'

type Ajustes = { texto: '100' | '115' | '130' | '150'; contraste: 'normal' | 'alto'; espaco: 'normal' | 'amplo' }
const PADRAO: Ajustes = { texto: '100', contraste: 'normal', espaco: 'normal' }
const TAMANHOS: [Ajustes['texto'], string][] = [['100', 'Padrão'], ['115', 'Grande'], ['130', 'Maior'], ['150', 'Máximo']]
const raiz = document.documentElement

/** O index.html aplica os ajustes salvos antes da tela aparecer; aqui só se lê o que ele aplicou. */
const atuais = (): Ajustes => ({ ...PADRAO, ...(Object.fromEntries((['texto', 'contraste', 'espaco'] as const).filter((k) => raiz.dataset[k]).map((k) => [k, raiz.dataset[k]])) as Partial<Ajustes>) })

export function Acessibilidade() {
  const [a, setA] = useState(atuais)
  const janela = useRef<HTMLDialogElement>(null)
  useEffect(() => { Object.assign(raiz.dataset, a) }, [a])
  const mudar = (novo: Partial<Ajustes>) => {
    const v = { ...a, ...novo }
    setA(v)
    try { localStorage.setItem('acessibilidade', JSON.stringify(v)) } catch { /* sem armazenamento, vale só nesta visita */ }
  }
  return (
    <>
      <button type="button" aria-label="Acessibilidade" title="Acessibilidade" aria-haspopup="dialog" onClick={() => janela.current?.showModal()} className="flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-white/15 focus-visible:outline-white sm:size-11">
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><circle cx="12" cy="7" r="0.8" fill="currentColor" /><path d="M7 10.2l5 1 5-1M12 11.2v3M9.3 18l2.7-3.8 2.7 3.8" /></svg>
      </button>
      <dialog ref={janela} aria-labelledby="t-acess" onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close() }} className="m-auto max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] rounded-xl border border-borda bg-painel p-0 text-tinta backdrop:bg-black/60">
        <div className="p-5 sm:p-7">
          <h2 id="t-acess" className="text-2xl font-bold">Acessibilidade</h2>
          <fieldset className="mt-5">
            <legend className="font-bold">Tamanho do texto</legend>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TAMANHOS.map(([v, t]) => (
                <label key={v} className="flex min-h-12 items-center gap-3 rounded-md border border-borda px-3 has-checked:border-area has-checked:bg-area-claro">
                  <input type="radio" name="texto" className="size-5 accent-area" checked={a.texto === v} onChange={() => mudar({ texto: v })} />{t}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-5 space-y-2">
            <label className="flex min-h-12 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-area" checked={a.contraste === 'alto'} onChange={(e) => mudar({ contraste: e.target.checked ? 'alto' : 'normal' })} /><span><b className="block">Alto contraste</b>Vale para o tema claro e o escuro.</span></label>
            <label className="flex min-h-12 items-center gap-3"><input type="checkbox" className="size-5 shrink-0 accent-area" checked={a.espaco === 'amplo'} onChange={(e) => mudar({ espaco: e.target.checked ? 'amplo' : 'normal' })} /><span><b className="block">Mais espaço no texto</b>Afasta letras, palavras e linhas.</span></label>
          </div>
          <p className="mt-5 text-suave">Os ajustes mudam só a tela, não o arquivo baixado.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" className="botao-forte" onClick={() => janela.current?.close()}>Pronto</button>
            <button type="button" className="botao-leve" onClick={() => mudar(PADRAO)}>Restaurar padrão</button>
          </div>
        </div>
      </dialog>
    </>
  )
}
