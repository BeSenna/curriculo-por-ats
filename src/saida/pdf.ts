import type { Content, TDocumentDefinitions } from 'pdfmake/interfaces'
import type { Linha } from '../dominio/curriculo'
import { limparTexto, semEmoji } from '../dominio/texto'
import type { Ats } from '../regras/dados'

const LARGURA = 595.28 - 2 * 51

export function definicaoPdf(linhas: Linha[], ats: Ats, autor: string): TDocumentDefinitions {
  const compacto = ats.formato === 'campo-a-campo'
  // A fonte do PDF não tem emoji: em vez de um quadrado vazio, ele sai.
  const conteudo: Content[] = linhas.map((l) => ({ ...l, texto: semEmoji(l.texto) })).map((l, i) => {
    switch (l.tipo) {
      case 'nome': return { text: l.texto, fontSize: 18, bold: true }
      case 'titulo': return { text: l.texto, fontSize: 11.5, margin: [0, 1, 0, 1] }
      case 'secao': return {
        stack: [
          { text: l.texto, fontSize: 12.5, bold: true },
          ...(ats.semFios ? [] : [{ canvas: [{ type: 'line' as const, x1: 0, y1: 1.5, x2: LARGURA, y2: 1.5, lineWidth: 0.5 }] }]),
        ],
        margin: [0, 8, 0, 3], headlineLevel: 1,
      }
      case 'cargo': return { text: l.texto, bold: true, margin: [0, linhas[i - 1]?.tipo === 'secao' ? 0 : 4, 0, 0], headlineLevel: 2 }
      // O marcador vai no próprio texto: em lista, alguns leitores o separam da frase.
      case 'item': return { text: `• ${l.texto}`, margin: [9, 0, 0, 1.5], leadingIndent: -7 }
      default: return { text: l.texto, margin: [0, l.inicioDeRegistro ? 4 : 0, 0, compacto ? 0 : 1] }
    }
  })
  return {
    pageSize: 'A4', pageMargins: [51, 38, 51, 38], content: conteudo, language: 'pt-BR',
    defaultStyle: { font: 'Roboto', fontSize: 10.5, lineHeight: compacto ? 1 : 1.12, fontFeatures: { liga: false } as never }, // Sem ligadura: "fi" desenhado como uma letra só perde o "i" em alguns leitores,
    info: { title: 'Currículo', author: limparTexto(autor) },
    // Título nunca fica sozinho no fim da página. Na seção, a conta inclui o próprio título, o cargo e a linha seguinte.
    pageBreakBefore: (no, consulta) => !!no.headlineLevel && consulta.getFollowingNodesOnPage().filter((n) => n.text).length < (no.headlineLevel === 1 ? 3 : 1) && (consulta.getNodesOnNextPage().length > 0),
  }
}

/** A biblioteca e a fonte. O navegador guarda na memória depois da primeira vez. */
export const carregarFontes = () => Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])

export async function gerarPdf(linhas: Linha[], ats: Ats, autor: string): Promise<Blob> {
  const [{ default: pdfMake }, { default: fontes }] = await carregarFontes()
  const p = pdfMake as unknown as { addVirtualFileSystem?: (v: unknown) => void; createPdf: (d: TDocumentDefinitions) => { getBlob: (cb?: (b: Blob) => void) => Promise<Blob> | void } }
  p.addVirtualFileSystem?.(fontes)
  const doc = p.createPdf(definicaoPdf(linhas, ats, autor))
  return new Promise((ok, falha) => { const r = doc.getBlob(ok); if (r instanceof Promise) r.then(ok, falha) })
}
