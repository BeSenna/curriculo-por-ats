import type { Linha } from '../dominio/curriculo'
import type { Ats } from '../regras/dados'

export function Folha({ linhas, ats }: { linhas: Linha[]; ats: Ats }) {
  if (!linhas.length) return <p className="rounded-sm bg-painel p-10 text-suave shadow-md">Preencha os campos e o currículo aparece aqui.</p>
  return (
    <article className="folha mx-auto w-full max-w-[794px] rounded-sm bg-white px-[7%] py-10 wrap-anywhere shadow-md" aria-label="Prévia do currículo">
      {linhas.map((l, i) => (
        <p key={i} className={`${l.tipo} ${l.tipo === 'secao' && !ats.semFios ? 'com-fio' : ''} ${l.inicioDeRegistro ? 'mt-1.5' : ''}`}>{l.texto}</p>
      ))}
    </article>
  )
}
