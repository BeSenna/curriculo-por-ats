/**
 * Outro site no mesmo endereço (um blog em usuario.github.io, por exemplo) pode instalar um service worker,
 * que guarda as páginas de todo o endereço e passa a entregar para sempre a primeira versão que viu deste site.
 * Aqui só apagamos as cópias desta pasta: assim, a próxima visita busca a versão atual. O resto do cache não é nosso.
 */
export async function apagarCopias(pasta = new URL('./', location.href), guardados: CacheStorage | undefined = globalThis.caches): Promise<number> {
  let n = 0
  try {
    for (const nome of (await guardados?.keys()) ?? []) {
      const cache = await guardados!.open(nome)
      for (const pedido of await cache.keys()) if (pedido.url.startsWith(pasta.origin + pasta.pathname) && (await cache.delete(pedido))) n++
    }
  } catch { /* sem acesso ao cache: nada a fazer */ }
  return n
}

/** Depois de abrir, e de novo ao sair, porque o service worker guarda também o que carrega durante o uso. */
export function evitarCopiaAntiga() {
  setTimeout(() => void apagarCopias(), 3000)
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') void apagarCopias() })
}
