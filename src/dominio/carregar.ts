/**
 * Partes do site carregadas só quando são usadas.
 *
 * A cada publicação, os arquivos ganham nomes novos e os antigos somem. Uma página aberta antes disso
 * não encontra mais as partes que ainda não carregou. Sem tratar esse caso, parece defeito no currículo.
 */
export class ParteAusente extends Error {}

export async function carregar<T>(parte: () => Promise<T>): Promise<T> {
  try { return await parte() } catch (causa) { throw new ParteAusente('Uma parte do site não carregou.', { cause: causa }) }
}
