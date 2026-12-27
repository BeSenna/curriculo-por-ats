# Currículo por ATS

Você escolhe a área e a plataforma da vaga, envia o currículo que já tem, confere os campos e baixa em Word (editável), PDF ou LaTeX, organizado para aquela plataforma.

As sugestões se baseiam na documentação pública das plataformas e em boas práticas de currículo. Nem todas explicam uma ordem para as seções: nesses casos, a ordem é uma sugestão deste projeto.

Gratuito, sem cadastro e sem servidor: **o arquivo é lido no próprio navegador e não é enviado para lugar nenhum.**

> Projeto independente, sem vínculo com as plataformas citadas. Não garante aprovação nem entrevista, e não dá "nota de ATS".

## O que faz

- Lê PDF e Word (`.docx`), inclusive currículos em duas colunas e o perfil baixado do LinkedIn.
- Avisa quando parece ter lido algo no lugar errado e pergunta antes de baixar se houver erro importante.
- Mostra o que falta, os trechos do arquivo que não entraram em nenhum campo e as seções que a plataforma escolhida não usa.
- Reconhece a plataforma pelo endereço da vaga. A página não é aberta: só o texto do endereço é analisado.
- Aplica a estrutura de 12 plataformas: Gupy, Greenhouse, Lever, Workday, Bullhorn, SmartRecruiters, Quickin, Sólides, Vagas.com, InHire, Recrutei e Abler.
- Traz dicas e regras profissionais de 23 áreas, e dicas gerais em "Outra área", para as demais profissões.
- Ensina a montar o currículo à mão, no Word ou no Overleaf, com um exemplo fictício por área e plataforma.
- Tem tema claro e escuro, texto maior, alto contraste, espaçamento maior e uso completo pelo teclado. As escolhas ficam salvas só no aparelho.

## O que não faz

- **Não inventa nada.** Se falta um mês, um resultado ou um registro, ele avisa.
- Não lê currículo escaneado ou em imagem, nem os formatos `.doc` e `.odt`. Nesses dois, a mensagem explica como salvar em `.docx`.
- Não descobre a plataforma quando a candidatura é feita dentro do LinkedIn ou, na maioria dos casos, no site da própria empresa. Nesses casos, Greenhouse serve como modelo geral.
- Não reescreve o seu texto.

Greenhouse, Quickin, InHire e Abler usam a mesma estrutura: entre elas mudam só as dicas. A da Recrutei é igual, com uma seção a mais para as competências comportamentais.

A estrutura da Vagas.com segue o formulário do site, para copiar campo a campo: a empresa recebe o cadastro, e não um arquivo.

## Rodar

Precisa do Node 22 ou mais novo.

```bash
npm install
npm run dev        # abre em http://localhost:5173
npm test           # regras, leitura e arquivos gerados
npm run build && npm run test:e2e   # fluxo completo, usa o Chrome instalado
```

## Segurança e privacidade

- O aviso do rodapé e a página "Privacidade e LGPD" ficam em `src/tela/Rodape.tsx` e `src/tela/Privacidade.tsx`. Quem copiar o projeto deve trocar o endereço do repositório em `src/config.ts`.
- O currículo é lido no navegador. A política de segurança do site (`vite.config.ts`) proíbe conexões externas e código de fora, então nem uma biblioteca com falha conseguiria enviar os dados.
- Word e PDF são medidos antes de abrir, para recusar arquivos pequenos que escondem conteúdo gigante (`src/leitura/arquivo.ts` e `src/leitura/medir-pdf.ts`).
- Durante a leitura do PDF, outro limite vale para qualquer tipo de compactação e para PDF com senha de permissão (`protecao-pdf.ts`). Se uma versão nova do `pdfjs-dist` for incompatível, a montagem do site para com uma mensagem explicando.
- O PDF é lido em segundo plano, com limite de 30 segundos (`src/leitura/segundo-plano.ts`). O processo herda a mesma política de segurança.
- Se um dia for preciso conectar algo de fora, como um contador de visitas, libere o endereço nessa política e avise as pessoas no texto de privacidade.
- O Dependabot abre pedidos de atualização. Dê prioridade a `pdfjs-dist` e `mammoth`, que abrem os arquivos recebidos.
- Os arquivos em `testes/fixtures/arquivos-maliciosos-de-teste` imitam ataques, sem causar dano, e servem para provar que o sistema se defende. O LEIA-ME da pasta explica cada um. Eles não vão para o site publicado.

## Navegadores

Feito para as versões atuais de Chrome, Edge, Opera, Brave, Firefox e Safari. Versão mínima, pelos recursos usados: Chrome, Edge ou Brave 111, Opera 97, Firefox 128, Safari 16.4.

A cada push, `navegadores.yml` roda os testes no Edge, no Firefox, no WebKit (motor do Safari) e no Brave. O resultado aparece na aba **Actions** e não impede a publicação. Para rodar no seu computador:

```bash
npx playwright install firefox webkit
npx playwright test --project=firefox                       # ou webkit, edge
BRAVE=/caminho/do/brave npx playwright test --project=brave # ou OPERA=... --project=opera
```

## Publicar no GitHub Pages

1. Envie o projeto para um repositório público, na branch `main`.
2. Em **Settings > Pages**, escolha **GitHub Actions** em *Source*.
3. A cada push na `main`, os testes rodam e o site é publicado.

**Se você também tem um blog em `usuario.github.io`:** temas como o Chirpy guardam no navegador todas as páginas do endereço, inclusive este site, e entregam a cópia antiga depois de uma atualização. No `_config.yml` do blog, inclua `"/curriculo-por-ats"` em `pwa.cache.deny_paths`. Este site também apaga as próprias cópias ao abrir (`src/tela/copia-antiga.ts`).

## Como o código se divide

| Pasta | Função |
|---|---|
| `src/leitura` | PDF ou Word vira um objeto `Curriculo`. O PDF do LinkedIn tem leitor próprio, em `linkedin.ts` |
| `src/regras` | `Curriculo` + plataforma + área vira uma lista ordenada de linhas |
| `src/saida` | Essa lista vira Word, PDF ou LaTeX |
| `src/tela` | Interface |

**Mudar a ordem das seções de uma plataforma:** edite `ESTRUTURAS`, em `src/regras/dados.ts`.
**Incluir um endereço de vaga que o site não reconhece:** edite `enderecos`, no mesmo lugar, e acrescente um caso em `testes/regras.test.ts`.
**Mudar uma dica:** edite `src/regras/areas.json` ou `src/regras/ats-textos.json`.
**Mudar o exemplo de uma área:** edite `src/regras/exemplos.json` e o mesmo currículo em `testes/fixtures/modelos.json`.
**Mudar as orientações de uso:** edite `src/tela/ComoUsar.tsx`.

Os testes comparam a saída com 288 modelos revisados (23 áreas e "Outra área", em 12 plataformas), que estão em `testes/fixtures/modelos.json`. Se a mudança for intencional, atualize também esse arquivo. Todos os currículos de teste são fictícios.

## Licença

MIT.
