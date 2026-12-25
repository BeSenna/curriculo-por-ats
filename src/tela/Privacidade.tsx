import { useState, type ReactNode } from 'react'
import { PRIVACIDADE_ATUALIZADA, REPOSITORIO } from '../config'

const Externo = ({ href, children }: { href: string; children: ReactNode }) => <a className="text-area underline" href={href} target="_blank" rel="noreferrer">{children}<span className="sr-only"> (abre em nova aba)</span></a>
const Parte = ({ titulo, children }: { titulo: string; children: ReactNode }) => <section className="mt-8"><h2 className="text-2xl font-bold">{titulo}</h2><div className="mt-2 space-y-3 text-pretty">{children}</div></section>

export function Privacidade() {
  const [aviso, setAviso] = useState('')
  const apagar = () => {
    try { localStorage.removeItem('tema'); localStorage.removeItem('acessibilidade'); setAviso('Preferências apagadas. Na próxima visita, o site volta ao padrão.') }
    catch { setAviso('Seu navegador bloqueia esse armazenamento, então não há nada salvo.') }
  }
  const previa = import.meta.env.MODE === 'previa'
  return (
    <main id="pagina-privacidade" className="min-h-dvh bg-painel py-12 sm:py-16" aria-labelledby="t-priv">
      <div className="mx-auto max-w-3xl px-4">
        <h1 id="t-priv" className="text-4xl font-bold">Privacidade e LGPD</h1>
        <p className="mt-2 text-lg text-suave">Um currículo tem nome, telefone, e-mail e histórico de trabalho. São dados pessoais, protegidos pela <Externo href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm">Lei Geral de Proteção de Dados</Externo>. Veja o que acontece com eles aqui.</p>

        <Parte titulo="Seu currículo não sai do aparelho">
          <p>O arquivo é aberto e organizado pelo seu navegador. Ele não é enviado ao autor do projeto nem a outra empresa, e não passa por inteligência artificial. O Word, o PDF e o LaTeX também são criados no seu aparelho.</p>
          <p>O que você preenche existe só enquanto a página está aberta. Ao fechar ou recarregar, tudo se apaga.</p>
        </Parte>

        <Parte titulo="O que fica salvo no navegador">
          <p>Só duas preferências, e apenas se você mudar alguma: o tema claro ou escuro e os ajustes de acessibilidade. Elas ficam no seu aparelho e não identificam você.</p>
          <p className="flex flex-wrap items-center gap-3"><button type="button" className="botao-leve" onClick={apagar}>Apagar preferências</button><span role="status" className="font-bold text-ats">{aviso}</span></p>
        </Parte>

        <Parte titulo="O que o site não usa">
          <p>Não há cadastro, cookies, propaganda nem contador de visitas.</p>
        </Parte>

        <Parte titulo="Quem hospeda o site">
          {previa
            ? <p>Esta é uma prévia hospedada no Claude, que segue a política de privacidade da Anthropic.</p>
            : <p>O site fica no GitHub Pages. Como acontece em qualquer hospedagem, o GitHub registra o endereço IP de quem visita, por segurança. Esse registro é do GitHub: o autor do projeto não tem acesso a ele, e o conteúdo do seu currículo não faz parte dele. <Externo href="https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages">Veja a explicação do GitHub, em inglês</Externo>.</p>}
        </Parte>

        <Parte titulo="Cuidados que dependem de você">
          <ul className="list-disc space-y-2 pl-5">
            <li>O arquivo baixado contém seus dados. Em computador compartilhado, apague-o da pasta de downloads.</li>
            <li>Não coloque CPF, RG, estado civil nem endereço completo no currículo.</li>
            <li>Só use o currículo de outra pessoa com a autorização dela.</li>
            <li>Quando você envia o currículo a uma vaga, vale a política de privacidade da empresa e da plataforma.</li>
          </ul>
        </Parte>

        <Parte titulo="Seus direitos">
          <p>A LGPD garante o direito de consultar, corrigir e apagar seus dados. Como este projeto não recebe nem guarda nenhum, não há registro seu para consultar ou apagar aqui. Para dados que você enviou a uma vaga, peça à empresa ou à plataforma.</p>
          <p>Dúvidas sobre privacidade: {REPOSITORIO ? <Externo href={`${REPOSITORIO}/issues`}>escreva no repositório do projeto</Externo> : 'escreva no repositório do projeto, no GitHub'}. As mensagens lá são públicas, então não inclua dados pessoais.</p>
        </Parte>

        <p className="mt-10 text-sm text-suave">Atualizado em {PRIVACIDADE_ATUALIZADA}.</p>
        <a href="#curriculo" className="botao-leve mt-6">Voltar ao currículo</a>
      </div>
    </main>
  )
}
