import { expect, it } from 'vitest'
import { apagarCopias } from '../src/tela/copia-antiga'

const falso = (urls: Record<string, string[]>) => ({
  keys: async () => Object.keys(urls),
  open: async (nome: string) => ({
    keys: async () => urls[nome].map((url) => ({ url })),
    delete: async (r: { url: string }) => { urls[nome] = urls[nome].filter((u) => u !== r.url); return true },
  }),
}) as unknown as CacheStorage

it('apaga só as cópias desta pasta, e não as do blog que divide o endereço', async () => {
  const b = 'https://fulano.github.io/'
  const urls = { 'blog-1': [b, `${b}posts/a/`, `${b}curriculo-por-ats/`, `${b}curriculo-por-ats/assets/index-1.js`, `${b}curriculo-por-ats/?atualizar=1`, `${b}curriculo-por-ats-outro/`], outro: [`${b}curriculo-por-ats/licencas.txt`] }
  expect(await apagarCopias(new URL(`${b}curriculo-por-ats/`), falso(urls))).toBe(4)
  expect(urls).toEqual({ 'blog-1': [b, `${b}posts/a/`, `${b}curriculo-por-ats-outro/`], outro: [] })
})
it('sem acesso ao cache, não quebra a página', async () => {
  const pasta = new URL('https://fulano.github.io/x/')
  expect(await apagarCopias(pasta, undefined)).toBe(0)
  expect(await apagarCopias(pasta, { keys: async () => { throw new Error('bloqueado') } } as unknown as CacheStorage)).toBe(0)
})
