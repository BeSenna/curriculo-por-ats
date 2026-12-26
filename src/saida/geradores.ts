import { carregar } from '../dominio/carregar'

export const carregarWord = () => carregar(() => import('./word'))
export const carregarPdf = () => carregar(async () => { const m = await import('./pdf'); await m.carregarFontes(); return m })

/** Traz os geradores para a memória no começo da edição. Depois disso, uma atualização do site não impede o download. */
export const prepararDownload = () => Promise.all([carregarWord(), carregarPdf()]).then(() => true, () => false)
