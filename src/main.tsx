import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-700.css'
import './estilo.css'
import { App } from './App'
import { evitarCopiaAntiga } from './tela/copia-antiga'

document.documentElement.dataset.aberto = 'sim' // a partir daqui, a página nunca se recarrega sozinha
// Tira do endereço a marca usada para fugir da cópia antiga (veja o index.html).
const endereco = new URL(location.href)
if (endereco.searchParams.has('atualizar')) { endereco.searchParams.delete('atualizar'); history.replaceState(null, '', endereco) }

createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>)
evitarCopiaAntiga()
