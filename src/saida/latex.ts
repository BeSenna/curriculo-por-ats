import type { Linha } from '../dominio/curriculo'
import { limparTexto } from '../dominio/texto'
import type { Ats } from '../regras/dados'

const ESPECIAIS: Record<string, string> = {
  '[': '{[}', ']': '{]}', '`': '\\textasciigrave{}', "'": '\\textquotesingle{}',
  '\\': '\\textbackslash{}', '{': '\\{', '}': '\\}', '%': '\\%', $: '\\$', '&': '\\&', '#': '\\#', _: '\\_', '^': '\\textasciicircum{}', '~': '\\textasciitilde{}',
  '<': '\\textless{}', '>': '\\textgreater{}', '"': '\\textquotedbl{}', '“': '\\textquotedblleft{}', '”': '\\textquotedblright{}', '‘': '\\textquoteleft{}', '’': '\\textquoteright{}', '–': '\\textendash{}', '—': '\\textemdash{}', '…': '...', '•': '-', '\u00a0': ' ', '‒': '\\textendash{}', '―': '\\textemdash{}', '′': '\\textquotesingle{}', '″': '\\textquotedbl{}', '€': 'EUR', '™': '', '®': '', '©': '(c)', '²': '2', '³': '3', '→': '->', '≥': 'maior ou igual a ', '≤': 'menor ou igual a ',
}
/** Letras raras que fazem o pdfLaTeX parar com erro. */
const SEM_SUPORTE = /[ĦħĸĿŀŉŦŧſ]/

/** Protege os caracteres especiais e descarta o que o pdfLaTeX não aceita, como emoji. */
export const escapar = (t: string) =>
  [...limparTexto(t).replace(/[\u2000-\u200a\u202f\u205f]/g, ' ')].map((c) => {
    if (ESPECIAIS[c] !== undefined) return ESPECIAIS[c]
    if (/[\x20-\x7e\u00a1-\u017f]/.test(c) && !SEM_SUPORTE.test(c)) return c
    const base = c.normalize('NFKD')[0] // "ș" vira "s", em vez de sumir
    return /[A-Za-z0-9]/.test(base) ? base : ''
  }).join('')

export function corpoLatex(linhas: Linha[]): string {
  const s: string[] = []
  linhas.forEach((l, i) => {
    const t = escapar(l.texto)
    if (l.tipo === 'item') {
      if (linhas[i - 1]?.tipo !== 'item') s.push('\\begin{itemize}')
      s.push(`  \\item ${t}`)
      if (linhas[i + 1]?.tipo !== 'item') s.push('\\end{itemize}')
    } else if (l.tipo === 'nome') s.push(`{\\LARGE\\bfseries ${t}\\par}`)
    else if (l.tipo === 'titulo') s.push(`{\\large ${t}\\par}`)
    else if (l.tipo === 'secao') s.push('', `\\section*{${t}}`)
    else if (l.tipo === 'cargo') s.push(`\\cargo{${t}}`)
    else s.push(`${l.inicioDeRegistro ? '\\vspace{3pt}\n' : ''}${t}\\par`)
  })
  return s.join('\n').trim()
}

export function gerarLatex(linhas: Linha[], ats: Ats, autor: string): string {
  return String.raw`% Currículo na estrutura da ${ats.nome}
% No Overleaf: New Project > Blank project. Apague o que estiver em main.tex, cole este código e clique em Recompile.
% Antes de &, %, #, _ e $ no seu texto, coloque uma barra invertida. Exemplo: 30\%
\documentclass[11pt,a4paper]{article}
% --- Mantém o texto legível por máquina: não remova ---
\usepackage{cmap}
\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage{lmodern}
\input{glyphtounicode}
\pdfgentounicode=1
\usepackage{microtype}
\DisableLigatures{encoding=*,family=*}
% --- Aparência ---
\usepackage[brazilian]{babel}
\usepackage[hmargin=1.8cm,vmargin=1.3cm]{geometry}
\usepackage{enumitem}
\usepackage{titlesec}
\usepackage[hidelinks]{hyperref}
\pagestyle{empty}
\setlength{\parindent}{0pt}
\setlength{\parskip}{${ats.formato === 'campo-a-campo' ? '0pt' : '1.5pt'}}
\raggedright
\hyphenpenalty=10000
\exhyphenpenalty=10000
\setlist[itemize]{label={-},leftmargin=1.2em,itemsep=1pt,topsep=1pt,parsep=0pt,partopsep=0pt}
\titleformat{\section}{\large\bfseries}{}{0pt}{}${ats.semFios ? '' : '[\\titlerule]'}
\titlespacing*{\section}{0pt}{6pt}{3pt}
\newcommand{\cargo}[1]{\vspace{2pt}\textbf{#1}\par\nobreak}
\makeatletter\@beginparpenalty=10000\makeatother
\hypersetup{pdftitle={Currículo},pdfauthor={${escapar(autor)}}}

\begin{document}
${corpoLatex(linhas)}
\end{document}
`
}
