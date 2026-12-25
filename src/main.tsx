import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/atkinson-hyperlegible-next/latin-400.css'
import '@fontsource/atkinson-hyperlegible-next/latin-700.css'
import './estilo.css'
import { App } from './App'

createRoot(document.getElementById('raiz')!).render(<StrictMode><App /></StrictMode>)
