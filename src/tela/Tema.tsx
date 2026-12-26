import { useEffect, useState } from 'react'

type Tema = 'claro' | 'escuro'
const raiz = document.documentElement
const escolhido = () => { try { const t = localStorage.getItem('tema'); return t === 'claro' || t === 'escuro' ? t : null } catch { return null } }

/** Começa com o tema do aparelho. Só guarda a escolha de quem clica. O index.html aplica o tema antes da tela aparecer. */
export function BotaoTema() {
  const [tema, setTema] = useState<Tema>(raiz.dataset.tema === 'escuro' ? 'escuro' : 'claro')
  useEffect(() => { raiz.dataset.tema = tema }, [tema])
  useEffect(() => {
    const m = matchMedia('(prefers-color-scheme: dark)')
    const muda = () => { if (!escolhido()) setTema(m.matches ? 'escuro' : 'claro') }
    m.addEventListener('change', muda)
    return () => m.removeEventListener('change', muda)
  }, [])
  const outro: Tema = tema === 'escuro' ? 'claro' : 'escuro'
  const nome = `Usar tema ${outro}`
  return (
    <button type="button" aria-label={nome} title={nome} onClick={() => { setTema(outro); try { localStorage.setItem('tema', outro) } catch { /* sem armazenamento, vale só nesta visita */ } }} className="flex size-10 shrink-0 items-center justify-center rounded-md hover:bg-white/15 focus-visible:outline-white sm:size-11">
      <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        {tema === 'escuro'
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          : <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />}
      </svg>
    </button>
  )
}
