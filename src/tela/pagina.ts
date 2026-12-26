export const TITULOS = { '#curriculo': 'Meu currículo', '#como-usar': 'Como usar', '#dicas': 'Estrutura por área', '#privacidade': 'Privacidade e LGPD' }

/** A página inicial é o currículo: qualquer outro endereço cai nela. O endereço muda antes da tela. */
export const paginaAtual = () => (location.hash in TITULOS ? location.hash : '#curriculo') as keyof typeof TITULOS
