import { separarMarcador, type Documento, type LinhaLida } from './linha'

type Mammoth = { convertToHtml: (e: never, o?: never) => Promise<{ value: string }> }

/** Transforma o HTML do mammoth em linhas. Recebe o DOMParser para poder ser testado fora do navegador. */
export function linhasDoHtml(html: string, Parser: typeof DOMParser): Documento {
  const doc = new Parser().parseFromString(html, 'text/html')
  const linhas: LinhaLida[] = []
  const links = new Set<string>()
  doc.querySelectorAll('a[href]').forEach((a) => /^(https?|mailto):/i.test(a.getAttribute('href')!) && links.add(a.getAttribute('href')!))
  doc.querySelectorAll('br').forEach((b) => b.replaceWith('\n'))
  doc.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li').forEach((el) => {
    if (el.tagName === 'LI' && el.querySelector('p')) return
    const copia = el.cloneNode(true) as Element
    copia.querySelectorAll('ul,ol').forEach((l) => l.remove())
    const nivel = /^H(\d)$/.exec(el.tagName)?.[1]
    // Marca o negrito no próprio texto: com quebras de linha, só parte do parágrafo é negrito.
    copia.querySelectorAll('strong,b').forEach((x) => { x.textContent = (x.textContent ?? '').split('\n').map((t) => t && `\ue000${t}\ue001`).join('\n') })
    for (const marcado of (copia.textContent ?? '').split(/\n|\t{2,}/)) {
      const forte = [...marcado.matchAll(/\ue000([^\ue001]*)/g)].reduce((s, m) => s + m[1].trim().length, 0)
      const bruto = marcado.replace(/[\ue000\ue001]/g, '')
      const { marcador, texto } = separarMarcador(bruto.replace(/\t/g, ' | '))
      if (!texto) continue
      linhas.push({
        texto: texto.replace(/\s+/g, ' '), negrito: !!nivel || forte > texto.length * 0.6, tamanho: nivel ? 16 - Number(nivel) : 11,
        marcador: marcador || !!el.closest('li'), titulo: !!nivel, x: 0, ocupa: 0, salto: 1,
      })
    }
  })
  return { linhas, links: [...links], avisos: [] }
}

export async function lerWord(dados: ArrayBuffer, mammoth: Mammoth, Parser: typeof DOMParser): Promise<Documento> {
  const entrada = typeof Buffer !== 'undefined' && typeof window === 'undefined' ? { buffer: Buffer.from(dados) } : { arrayBuffer: dados }
  // Title vira h1; sem isso, o nome da pessoa se perde entre os parágrafos comuns.
  const opcoes = { styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Heading 1'] => h2:fresh", "p[style-name='Heading 2'] => h3:fresh", "p[style-name='List Bullet'] => ul > li:fresh"] }
  const { value } = await mammoth.convertToHtml(entrada as never, opcoes as never)
  const d = linhasDoHtml(value, Parser)
  if (!/@/.test(value)) d.avisos.push('Não encontrei seu e-mail. Se os contatos estão no cabeçalho ou no rodapé do Word, preencha à mão: essas partes não são lidas aqui, nem por algumas plataformas.')
  if (d.linhas.reduce((s, l) => s + l.texto.length, 0) < 80) throw new Error('Não encontrei texto neste arquivo. Se o currículo estiver em caixas de texto ou imagens, preencha os campos à mão.')
  return d
}
