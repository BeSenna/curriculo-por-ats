import { Inflate as InflatePako } from 'pako'

/** Só o que usamos do pako: entrega o resultado em pedaços de 64 KB, então dá para parar no meio. */
type Inflador = { push: (d: Uint8Array, fim: boolean) => boolean; onData: (d: Uint8Array) => void; ended: boolean; strm: { next_out: number } }
const novoInflador = () => new (InflatePako as unknown as new () => Inflador)()

const LIMITE_ABERTO = 200 * 1024 * 1024
const CAMADAS = 5
const PASSOU = Symbol('passou do limite')

/** Os dois primeiros bytes de um bloco compactado em zlib, com a mesma regra do pdf.js. */
const compactado = (a: number, b: number) => (a & 0x0f) === 8 && ((a << 8) | b) % 31 === 0 && !(b & 0x20)

/**
 * Diz se o PDF passa do limite depois de aberto, sem guardar o conteúdo. Procura cada `stream` e mede a partir dali,
 * sem confiar no tamanho nem no tipo que o arquivo declara. Se o resultado também estiver compactado, mede a camada seguinte:
 * 12 KB com duas camadas bastam para esconder gigabytes.
 */
export function pdfPassaDoLimite(dados: ArrayBuffer, limite = LIMITE_ABERTO): boolean {
  const b = new Uint8Array(dados)
  let total = 0
  const somar = (n: number) => { total += n; if (total > limite) throw PASSOU }

  const medidor = (camada: number) => {
    const inflador = novoInflador()
    let dentro: ReturnType<typeof medidor> | undefined
    let inicio = true
    inflador.onData = (d) => {
      somar(d.length)
      if (inicio && camada < CAMADAS && compactado(d[0], d[1])) dentro = medidor(camada + 1)
      inicio = false
      dentro?.(d)
    }
    return (d: Uint8Array) => {
      if (inflador.ended) return // o que vem depois do bloco não importa
      // Bloco danificado: conta também o que ainda não tinha sido entregue.
      if (!inflador.push(d, false)) somar(inflador.strm.next_out)
    }
  }

  try {
    for (let i = b.indexOf(115); i >= 0; i = b.indexOf(115, i + 1)) { // 115 = "s"
      if (b[i + 1] !== 116 || b[i + 2] !== 114 || b[i + 3] !== 101 || b[i + 4] !== 97 || b[i + 5] !== 109) continue // "stream"
      if (b[i - 1] === 100 && b[i - 2] === 110 && b[i - 3] === 101) continue // "endstream"
      let j = i + 6
      while (j < b.length && b[j] !== 10 && b[j] !== 13) j++
      j += b[j] === 13 && b[j + 1] === 10 ? 2 : 1
      if (compactado(b[j], b[j + 1])) medidor(1)(b.subarray(j))
    }
  } catch (e) {
    if (e === PASSOU) return true
    throw e
  }
  return false
}

/** Conta usada dentro do pdf.js durante a leitura (veja `protecao-pdf.ts`). Soma o que ele descompacta e interrompe no limite. */
export function vigiarPdf(limite = LIMITE_ABERTO) {
  let total = 0
  const medida = {
    passou: false,
    somar(n: number) {
      total += n
      if (total > limite) { medida.passou = true; throw new Error('passou do limite') }
    },
    recusar() { throw new Error('conteúdo que não é lido aqui') },
  }
  ;(globalThis as { medidaPdf?: typeof medida }).medidaPdf = medida
  return medida
}
export const pararDeVigiar = () => { delete (globalThis as { medidaPdf?: unknown }).medidaPdf }
