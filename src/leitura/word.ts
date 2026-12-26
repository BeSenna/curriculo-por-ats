import type JSZip from 'jszip'
import { separarMarcador, type Documento, type LinhaLida } from './linha'
import { ehTitulo, EMAIL, LINK, TELEFONE } from './vocabulario'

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

/** O mammoth ignora o cabeçalho e o rodapé, onde muita gente coloca o nome e os contatos. */
async function foraDoCorpo(dados: ArrayBuffer, Zip: typeof JSZip, Parser: typeof DOMParser): Promise<{ cabecalho: string[]; rodape: string[]; links: string[] }> {
  const zip = await Zip.loadAsync(dados)
  const links = new Set<string>()
  const ler = async (tipo: 'header' | 'footer') => {
    const r = new Set<string>() // a primeira página e as outras costumam repetir o mesmo texto
    for (const parte of zip.file(new RegExp(`^word/${tipo}\\d*\\.xml$`))) {
      const bruto = await parte.async('string')
      if (bruto.length > 300_000 || bruto.includes('<!DOCTYPE')) continue // nenhum cabeçalho de verdade é assim
      const xml = new Parser().parseFromString(bruto, 'text/xml')
      const todos = (e: Document | Element, nome: string) => [...e.getElementsByTagNameNS('*', nome)]
      todos(xml, 'Fallback').forEach((x) => x.remove()) // cópia das caixas de texto para versões antigas
      for (const p of todos(xml, 'p').filter((p) => !todos(p, 'p').length)) {
        const texto = todos(p, '*').map((x) => (x.localName === 't' ? x.textContent : x.localName === 'tab' && x.parentElement?.localName === 'r' ? ' | ' : x.localName === 'br' ? '\n' : '')).join('')
        texto.split('\n').map((t) => t.replace(/\s+/g, ' ').replace(/^[ |]+|[ |]+$/g, '')).filter((t) => t && !/^(p[aá]gina|page)?[\s\d/]*(de|of)?[\s\d]*$/i.test(t) && !/curr[ií]cul/i.test(t)).forEach((t) => r.add(t))
      }
      const rel = await zip.file(parte.name.replace('word/', 'word/_rels/') + '.rels')?.async('string')
      for (const m of (rel ?? '').matchAll(/Target="((?:https?:|mailto:)[^"]{1,500})"/gi)) links.add(m[1].replaceAll('&amp;', '&'))
    }
    return [...r].slice(0, 30)
  }
  return { cabecalho: await ler('header'), rodape: await ler('footer'), links: [...links] }
}

const temContato = (t: string) => EMAIL.test(t) || TELEFONE.test(t) || !!t.match(LINK)

export async function lerWord(dados: ArrayBuffer, mammoth: Mammoth, Parser: typeof DOMParser, Zip?: typeof JSZip): Promise<Documento> {
  const entrada = typeof Buffer !== 'undefined' && typeof window === 'undefined' ? { buffer: Buffer.from(dados) } : { arrayBuffer: dados }
  // Title vira h1; sem isso, o nome da pessoa se perde entre os parágrafos comuns.
  const opcoes = { styleMap: ["p[style-name='Title'] => h1:fresh", "p[style-name='Heading 1'] => h2:fresh", "p[style-name='Heading 2'] => h3:fresh", "p[style-name='List Bullet'] => ul > li:fresh"] }
  const { value } = await mammoth.convertToHtml(entrada as never, opcoes as never)
  const d = linhasDoHtml(value, Parser)
  if (Zip) {
    const { cabecalho, rodape, links } = await foraDoCorpo(dados, Zip, Parser)
    const noCorpo = new Set(d.linhas.map((l) => l.texto.toLowerCase()))
    // Um cabeçalho sem contato pode ser só "Confidencial". Ele só vale inteiro se tiver contatos ou se faltar o nome no corpo.
    const inteiro = cabecalho.some(temContato) || (!!d.linhas[0] && ehTitulo(d.linhas[0].texto))
    const usar = [...cabecalho.filter((t) => inteiro || temContato(t)), ...rodape.filter(temContato)].filter((t) => !noCorpo.has(t.toLowerCase()))
    const nome = inteiro ? usar.find((t) => !temContato(t) && !/\d/.test(t)) : undefined
    d.linhas.unshift(...usar.map((texto) => ({ texto, negrito: texto === nome, tamanho: texto === nome ? 18 : 11, marcador: false, x: 0, ocupa: 0, salto: 1 })))
    d.links.push(...links.filter((l) => !d.links.includes(l)))
    if (usar.length) d.avisos.push('Havia dados no cabeçalho ou no rodapé do Word, que algumas plataformas não leem. No arquivo gerado aqui, eles ficam no corpo da página.')
  }
  if (!d.linhas.some((l) => l.texto.includes('@')) && !d.links.some((l) => l.startsWith('mailto:'))) d.avisos.push('Não encontrei seu e-mail no arquivo. Preencha à mão.')
  if (d.linhas.reduce((s, l) => s + l.texto.length, 0) < 80) throw new Error('Não encontrei texto neste arquivo. Se o currículo estiver em caixas de texto ou imagens, preencha os campos à mão.')
  return d
}
