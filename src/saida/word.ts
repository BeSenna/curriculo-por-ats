import { AlignmentType, BorderStyle, Document, HeadingLevel, LevelFormat, Packer, Paragraph, TextRun } from 'docx'
import type { Linha } from '../dominio/curriculo'
import { limparTexto } from '../dominio/texto'
import type { Ats } from '../regras/dados'

const FONTE = 'Calibri'
const pt = (n: number) => n * 20

/** Word simples de propósito: estilos nativos, sem tabela, coluna, imagem ou caixa de texto. */
export function documentoWord(linhas: Linha[], ats: Ats, autor: string): Document {
  const compacto = ats.formato === 'campo-a-campo'
  const filhos = linhas.map((l) => {
    switch (l.tipo) {
      case 'nome': return new Paragraph({ text: l.texto, heading: HeadingLevel.TITLE })
      case 'secao': return new Paragraph({ text: l.texto, heading: HeadingLevel.HEADING_1, ...(ats.semFios ? {} : { border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: '000000', space: 1 } } }) })
      case 'cargo': return new Paragraph({ text: l.texto, heading: HeadingLevel.HEADING_2 })
      case 'item': return new Paragraph({ text: l.texto, numbering: { reference: 'marcador', level: 0 } })
      default: return new Paragraph({ children: [new TextRun(l.texto)], spacing: { before: l.inicioDeRegistro ? pt(3) : 0, after: pt(compacto ? 0 : 1) } })
    }
  })
  const titulo = (size: number, before: number, after: number) => ({ run: { font: FONTE, size: size * 2, bold: true, color: '000000' }, paragraph: { spacing: { before: pt(before), after: pt(after) }, keepNext: true } })
  return new Document({
    title: 'Currículo', creator: limparTexto(autor), lastModifiedBy: limparTexto(autor), description: '',
    styles: {
      default: {
        document: { run: { font: FONTE, size: 22, language: { value: 'pt-BR' } }, paragraph: { spacing: { after: pt(1) } } },
        title: titulo(18, 0, 0), heading1: titulo(13, compacto ? 5 : 7, compacto ? 1 : 2), heading2: titulo(11, 3, 0),
      },
    },
    numbering: { config: [{ reference: 'marcador', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 284, hanging: 227 } } } }] }] },
    sections: [{ properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 794, bottom: 794, left: 1077, right: 1077 } } }, children: filhos }],
  })
}

export const gerarWord = (linhas: Linha[], ats: Ats, autor: string) => Packer.toBlob(documentoWord(linhas, ats, autor))
