import endereco from './leitor?worker&url'
import type { Documento } from './linha'

const LIMITE_DE_TEMPO = 30_000
const PESADO = 'Este PDF é pesado demais para ser lido aqui. Abra o arquivo, salve de novo em PDF ou Word e envie outra vez.'

type Resposta = { pronto?: true; falhou?: true; documento?: Documento; erro?: string }

/** `import()` em vez de `import`: o segundo conta como criar outro processo, e a política de segurança barra. */
const codigo = (leitor: string) => `addEventListener('message', ({ data }) => {
  if (data?.porta) import(${JSON.stringify(leitor)}).then(() => atender(data.porta), () => data.porta.postMessage({ falhou: true }))
})`

/**
 * Lê o PDF em segundo plano e desiste se demorar demais. Devolve `undefined` se o navegador não permitir
 * segundo plano: nesse caso, quem chama lê do jeito comum.
 *
 * O processo nasce de um `blob:` de propósito. Criado direto do arquivo, ele não herdaria a política de
 * segurança da página e poderia fazer conexões externas.
 */
export function lerEmSegundoPlano(dados: ArrayBuffer, limite = LIMITE_DE_TEMPO): Promise<Documento | undefined> {
  return new Promise((ok, falha) => {
    let processo: Worker | undefined
    let lendo = false
    const url = URL.createObjectURL(new Blob([codigo(new URL(endereco, location.href).href)], { type: 'text/javascript' }))
    const canal = new MessageChannel()
    const fim = (acao: () => void) => { clearTimeout(relogio); processo?.terminate(); canal.port1.close(); URL.revokeObjectURL(url); acao() }
    // O tempo só conta para a leitura. Baixar o leitor em internet lenta tem um prazo separado.
    const parar = () => fim(() => (lendo ? falha(new Error(PESADO)) : ok(undefined)))
    let relogio = setTimeout(parar, LIMITE_DE_TEMPO)
    canal.port1.onmessage = ({ data }: MessageEvent<Resposta>) => {
      if (data.falhou) fim(() => ok(undefined))
      else if (data.pronto) {
        lendo = true
        clearTimeout(relogio)
        relogio = setTimeout(parar, limite)
        canal.port1.postMessage(dados) // vai uma cópia: o original serve para tentar do jeito comum
      } else if (data.documento) fim(() => ok(data.documento))
      else fim(() => falha(new Error(data.erro)))
    }
    try {
      processo = new Worker(url, { type: 'module' })
      processo.onerror = (e) => { e.preventDefault(); parar() }
      processo.postMessage({ porta: canal.port2 }, [canal.port2])
    } catch { fim(() => ok(undefined)) }
  })
}
