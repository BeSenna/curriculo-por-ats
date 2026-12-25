/** Leva o foco ao título da página visível, para o leitor de tela anunciar a mudança. */
export const focarTitulo = () => {
  const h = [...document.querySelectorAll<HTMLElement>('h1')].find((e) => e.getClientRects().length)
  if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }) }
}
