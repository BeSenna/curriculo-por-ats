const PASSOS: [string, string][] = [
  ['Escolha a área e a plataforma', 'Não sabe a plataforma? Clique em "Candidatar-se" na vaga e cole o endereço da página que abrir em "Meu currículo". Se a candidatura for feita dentro do próprio LinkedIn, use Greenhouse, que serve como modelo geral.'],
  ['Envie o currículo', 'Vale PDF ou Word (.docx). Não tem um pronto? Use "Preencher do zero".'],
  ['Confira os campos', 'A leitura pode errar, principalmente em currículos com colunas. Veja também os trechos que não entraram em nenhum campo.'],
  ['Corrija o que falta', 'O sistema aponta o que falta, mas não inventa nada. Ele também avisa se alguma seção sua não vai para o arquivo. Azul é dica da sua área; verde, da plataforma.'],
  ['Baixe', 'O botão em destaque é o formato indicado para a plataforma. Quer usar em outra vaga? Troque a plataforma na barra acima do formulário: seus dados continuam.'],
]
const DUVIDAS: [string, string][] = [
  ['Minha profissão não está na lista. O site serve para mim?', 'Sim. Escolha "Outra área", no fim da lista. A leitura do arquivo e a estrutura de cada plataforma são as mesmas: mudam só as dicas, que passam a ser gerais, sem regras específicas da sua profissão.'],
  ['Posso ajustar o arquivo à mão depois?', 'Sim. Baixe em Word (.docx) e edite no Word, no Google Docs ou no LibreOffice. Se prefere LaTeX, baixe o .tex e abra no Overleaf. Mantenha uma coluna só, sem tabelas nem caixas de texto.'],
  ['Meu currículo fica guardado?', 'Não. O arquivo é lido no seu navegador e não é enviado. Ao fechar a página, tudo se apaga, então baixe antes de sair. Só o tema e os ajustes de acessibilidade ficam salvos no aparelho. Os detalhes estão em "Privacidade e LGPD", no fim da página.'],
  ['Já tenho cadastro na Gupy. E agora?', 'O envio de arquivo na Gupy só aparece no primeiro preenchimento. Depois disso, copie cada bloco do sistema para a tela "Meu currículo" da Gupy. A mudança vale para todas as suas candidaturas ativas. A exceção é a Candidatura Rápida, com ícone de raio: nela, anexe o arquivo, porque o cadastro não é usado.'],
  ['O arquivo não foi lido. Por quê?', 'Costuma ser um PDF escaneado, em imagem ou com senha. Teste: abra o arquivo e tente selecionar o texto. Se não der, envie a versão em Word ou preencha à mão.'],
  ['Que recursos de acessibilidade existem?', 'No topo da página, o botão "Acessibilidade" aumenta o texto e liga o alto contraste e o espaçamento maior. Ao lado, você troca entre tema claro e escuro. Tudo funciona só com o teclado: Tab avança, Shift + Tab volta e Enter ou espaço ativa. O primeiro Tab da página mostra o atalho "Pular para o conteúdo".'],
  ['De onde vem a estrutura de cada plataforma?', 'Das páginas de ajuda e dos formulários que as plataformas publicam, consultados em dezembro de 2026, e de boas práticas de currículo. Nem todas explicam uma ordem para as seções. Nesses casos, a ordem é uma sugestão nossa: por isso Greenhouse, Quickin, InHire e Abler usam a mesma. As plataformas podem mudar sem aviso, então siga sempre o que a vaga pedir.'],
  ['Isso garante que eu seja chamado?', 'Não. A estrutura ajuda a plataforma a ler seus dados. Quem decide é a empresa, com critérios próprios.'],
]

export function ComoUsar() {
  return (
    <main id="pagina-como-usar" className="min-h-dvh bg-painel py-12 sm:py-16" aria-labelledby="t-como">
      <div className="mx-auto max-w-5xl px-4">
        <h1 id="t-como" className="text-4xl font-bold">Como usar</h1>
        <ol className="mt-6 grid gap-x-10 gap-y-6 md:grid-cols-2">
          {PASSOS.map(([t, d], i) => (
            <li key={t} className="flex gap-4">
              <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-forte text-lg font-bold text-sobre-forte">{i + 1}</span>
              <div><h2 className="text-lg font-bold">{t}</h2><p className="mt-1 text-pretty">{d}</p></div>
            </li>
          ))}
        </ol>
        <h2 className="mt-12 text-2xl font-bold">Dúvidas comuns</h2>
        <div className="mt-3 max-w-3xl divide-y divide-linha border-y border-linha">
          {DUVIDAS.map(([p, r]) => (
            <details key={p} className="group"><summary className="flex min-h-14 list-none items-center justify-between gap-4 py-2 text-lg font-bold [&::-webkit-details-marker]:hidden">{p}<span aria-hidden className="text-2xl font-normal text-suave group-open:rotate-45">+</span></summary><p className="pb-5 text-pretty">{r}</p></details>
          ))}
        </div>
        <a href="#curriculo" className="botao-leve mt-8">Voltar ao currículo</a>
      </div>
    </main>
  )
}
