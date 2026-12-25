import { useEffect, useState } from 'react'
import { focarTitulo } from './foco'

export function VoltarAoTopo() {
  const [visivel, setVisivel] = useState(false)
  useEffect(() => {
    const ver = () => setVisivel(window.scrollY > 500)
    ver()
    window.addEventListener('scroll', ver, { passive: true })
    return () => window.removeEventListener('scroll', ver)
  }, [])
  if (!visivel) return null
  return (
    <button type="button" aria-label="Voltar ao topo" title="Voltar ao topo" onClick={() => { focarTitulo(); window.scrollTo({ top: 0 }) }} className="fixed right-4 bottom-4 z-20 flex size-12 items-center justify-center rounded-full border-2 border-painel bg-forte text-sobre-forte shadow-lg hover:bg-forte-foco">
      <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M12 19V5M5 12l7-7 7 7" /></svg>
    </button>
  )
}
