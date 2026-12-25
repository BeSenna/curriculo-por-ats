type Previa = { claude?: { use: (n: string) => Promise<{ save: (f: { filename: string; data: Blob }) => Promise<unknown> } | null> } }

export async function baixar(dados: Blob, nome: string) {
  // Só na prévia hospedada, que não permite o download comum. Não entra no site publicado.
  if (import.meta.env.MODE === 'previa') {
    const d = await (window as Previa).claude?.use('downloads')
    if (d) { await d.save({ filename: nome, data: dados }); return }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(dados)
  a.download = nome
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
