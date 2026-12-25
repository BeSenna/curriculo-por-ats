# Arquivos maliciosos de teste

Estes arquivos foram criados para este projeto e imitam o que alguém mal-intencionado poderia enviar.
Os testes de tela (`testes/e2e/fluxo.spec.ts`) abrem cada um e conferem se o sistema se defende.

Não são vírus, não roubam dados, não acessam a internet e não têm dados de pessoas reais.
Eles não vão para o site publicado.

**Não abra as "bombas" em outros programas:** elas podem deixar o programa lento ou travá-lo.

## Código escondido

O código só mostraria um aviso na tela (`alert`). O teste confirma que ele aparece como texto comum e que nada é executado.

| Arquivo | O que tenta |
|---|---|
| `codigo.pdf` | Código no texto, em um link e em uma ação ao abrir o PDF |
| `codigo.docx` | Código no texto e em um link |

## Bombas

São pequenas no disco e crescem muito ao abrir, para esgotar a memória.
O teste confirma que são recusadas e que a página continua funcionando.

| Arquivo | Como esconde o tamanho | Como é recusado |
|---|---|---|
| `bomba-ascii85.pdf` | Texto ASCII85 sobre compactação dupla | Passa do limite de tamanho aberto |
| `bomba-lzw.pdf` | Compactação LZW | Passa do limite de tamanho aberto |
| `bomba-runlength.pdf` | Compactação RunLength | Passa do limite de tamanho aberto |
| `bomba-senha.pdf` | PDF protegido, com compactação dupla | Passa do limite de tamanho aberto |
| `bomba-brotli.pdf` | Compactação Brotli | Recusado sem ser aberto |

Se apagar ou alterar algum arquivo, os testes de segurança deixam de valer ou falham.
