export function Rodape() {
  return (
    <footer className="bg-topo text-white">
      <div className="mx-auto max-w-5xl px-4 py-8 pr-20">
        <p className="text-lg font-bold">Seus dados ficam com você</p>
        <p className="mt-2 max-w-3xl text-pretty">O currículo é lido só neste navegador. O sistema não recebe, não armazena e não compartilha seus dados pessoais, protegidos pela LGPD (Lei nº 13.709/2018). Ao fechar a página, o que você preencheu se apaga.</p>
        <p className="mt-2 max-w-3xl text-pretty">{import.meta.env.MODE === 'previa' ? 'Esta prévia está hospedada no Claude.' : 'A hospedagem (GitHub Pages) registra o IP de quem visita, por segurança.'}</p>
        <ul className="mt-4 flex flex-wrap gap-x-6">
          <li><a href="#privacidade" className="inline-flex min-h-11 items-center font-bold underline underline-offset-4 focus-visible:outline-white">Privacidade e LGPD</a></li>
          {import.meta.env.MODE !== 'previa' && <li><a href="./licencas.txt" className="inline-flex min-h-11 items-center underline underline-offset-4 focus-visible:outline-white">Licenças de terceiros</a></li>}
        </ul>
        <p className="mt-3 text-sm">Projeto gratuito e independente, sem vínculo com as plataformas citadas.</p>
      </div>
    </footer>
  )
}
