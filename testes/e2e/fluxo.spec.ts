import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'
import { expect, test, type Page } from '@playwright/test'

const layout = (n: string) => `testes/fixtures/layouts/${n}`
const comecar = async (page: Page, arquivo: Parameters<Page['setInputFiles']>[1], ats = 'gupy') => {
  await page.goto('/')
  await page.getByLabel('Sua área').selectOption('financeiro')
  await page.getByLabel('Plataforma da vaga').selectOption(ats)
  await page.setInputFiles('#arquivo', arquivo)
}

test('lê, corrige e baixa em Word e PDF sem enviar nada para fora', async ({ page }) => {
  const externos: string[] = []
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4173|blob:|data:)/.test(r.url())) externos.push(r.url()) })
  await comecar(page, layout('lateral.pdf'))
  await expect(page.getByLabel('Nome completo')).toHaveValue('Paula Teste Ramos')
  await page.getByLabel('Título', { exact: true }).fill('Analista Financeira Pleno')
  await expect(page.getByRole('article', { name: 'Prévia do currículo' })).toContainText('Analista Financeira Pleno')
  for (const [botao, inicio] of [['Baixar Word (.docx)', 'PK'], ['Baixar PDF', '%PDF'], ['Baixar LaTeX (.tex)', '% Curr']] as const) {
    const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: botao }).click()])
    expect(d.suggestedFilename()).toMatch(/^Curriculo-Paula-Teste-Ramos-Gupy\.(docx|pdf|tex)$/)
    expect(readFileSync(await d.path()).subarray(0, inicio.length).toString()).toBe(inicio)
  }
  expect(externos).toEqual([])
})

test('trocar a plataforma muda a estrutura e mantém o que foi editado', async ({ page }) => {
  await comecar(page, layout('datas-direita.pdf'))
  await page.getByLabel('Título', { exact: true }).fill('Engenheiro Civil')
  await page.locator('#e-ats').selectOption('workday')
  await expect(page.getByRole('article', { name: 'Prévia do currículo' })).toContainText('Cargo: Engenheiro Civil')
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Engenheiro Civil')
})

test('reconhece a plataforma pelo endereço', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel(/Cole o endereço/).fill('https://jobs.lever.co/empresa/123')
  await expect(page.getByText('Esta vaga usa Lever.')).toBeVisible()
  await expect(page.getByLabel('Plataforma da vaga')).toHaveValue('lever')
  await page.getByLabel(/Cole o endereço/).fill('Vaga: https://empresa.gupy.io/jobs/1')
  await expect(page.getByText('Esta vaga usa Gupy.')).toBeVisible()
  await page.getByLabel(/Cole o endereço/).fill('https://www.linkedin.com/jobs/view/1')
  await expect(page.locator('#r-link')).toContainText('dentro do próprio LinkedIn')
  // O endereço passa por "vagas.com" enquanto é digitado: a marcação não pode ficar.
  await expect(page.getByLabel('Plataforma da vaga')).toHaveValue('')
  await page.getByLabel(/Cole o endereço/).fill('')
  await page.getByLabel(/Cole o endereço/).pressSequentially('https://vagas.companhia.com.br')
  await expect(page.getByLabel('Plataforma da vaga')).toHaveValue('')
  // O que a pessoa escolheu à mão continua.
  await page.getByLabel('Plataforma da vaga').selectOption('abler')
  await page.getByLabel(/Cole o endereço/).fill('https://outra.com.br/1')
  await expect(page.getByLabel('Plataforma da vaga')).toHaveValue('abler')
})

test('profissão fora da lista: "Outra área" traz dicas gerais e um exemplo próprio', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Sua área').selectOption({ label: 'Outra área (não achei a minha)' })
  await page.getByLabel('Plataforma da vaga').selectOption('gupy')
  await page.getByRole('button', { name: /Preencher do zero/ }).click()
  await expect(page.getByText('Dica geral.').first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Registro profissional' }).first()).toBeVisible()
  await expect(page.getByText('Disponibilidade', { exact: true }).first()).toBeVisible()
  await page.getByRole('link', { name: 'Ver um exemplo de estrutura' }).click()
  await expect(page.getByRole('heading', { name: /^Exemplo geral: montar no Word/ })).toBeVisible()
  await expect(page.getByText('Rogério Exemplo Nunes')).toBeVisible()
})

test('explica por que não leu', async ({ page }) => {
  const caso = (name: string, texto: string) => ({ name, mimeType: 'application/octet-stream', buffer: Buffer.from(texto) })
  await comecar(page, caso('antigo.doc', 'x'))
  await expect(page.getByRole('alert')).toContainText('formato antigo')
  await comecar(page, caso('foto.png', 'x'))
  await expect(page.getByRole('alert')).toContainText('Formato não aceito')
  await comecar(page, caso('ruim.pdf', 'isto não é um pdf'))
  await expect(page.getByRole('alert')).toContainText('vazio ou danificado')
  await comecar(page, layout('digitalizado.pdf'))
  await expect(page.getByRole('alert')).toContainText('imagem ou uma digitalização')
})

test('preencher do zero', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Preencher do zero' }).click()
  await expect(page.getByRole('alert')).toContainText('Escolha a área')
  await page.getByLabel('Sua área').selectOption('direito')
  await page.getByLabel('Plataforma da vaga').selectOption('greenhouse')
  await page.getByRole('button', { name: 'Preencher do zero' }).click()
  await page.getByRole('button', { name: 'Adicionar experiência' }).click()
  await page.getByLabel('Cargo', { exact: true }).fill('Advogada')
  await page.getByLabel('Empresa', { exact: true }).fill('Escritório Teste')
  await expect(page.getByRole('article', { name: 'Prévia do currículo' })).toContainText('Advogada | Escritório Teste')
})

test('orientações e dicas no topo, sem perder o que foi preenchido', async ({ page }) => {
  await comecar(page, layout('lateral.pdf'))
  await page.getByLabel('Título', { exact: true }).fill('Título editado')
  await expect(page.locator('#pagina-como-usar')).toBeHidden()
  await expect(page.locator('#pagina-dicas')).toBeHidden()
  await page.getByRole('link', { name: 'Como usar', exact: true }).click()
  await expect(page.locator('#e-area')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Como usar', exact: true })).toBeInViewport()
  await page.getByRole('link', { name: 'Voltar ao currículo' }).first().click()
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Título editado')
  await page.getByRole('link', { name: 'Estrutura por área' }).click()
  await expect(page.locator('#pagina-como-usar')).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Estrutura por área', exact: true })).toBeInViewport()
  await expect(page.locator('#d-area')).toHaveValue('financeiro')
  await page.locator('#d-area').selectOption('educacao')
  await page.getByRole('button', { name: 'No Overleaf (LaTeX)' }).click()
  await expect(page.locator('#pagina-dicas pre').first()).toContainText('Beatriz Exemplo Souza')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar exemplo em .tex' }).click()])
  expect(d.suggestedFilename()).toBe('Exemplo-educacao-gupy.tex')
  await page.goBack()
  await expect(page.getByLabel('Título', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Título editado')
  await expect(page.locator('#e-area')).toHaveValue('financeiro')
})

for (const [nome, width, height] of [['computador', 1300, 850], ['celular', 390, 844], ['celular pequeno', 320, 568]] as const) {
  test(`topo fixo no ${nome}`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await comecar(page, layout('lateral.pdf'))
    const topo = page.locator('header').first()
    const y = async (l: typeof topo) => Math.round((await l.boundingBox())!.y)
    for (const link of ['Meu currículo', 'Como usar', 'Estrutura por área']) {
      await page.getByRole('link', { name: link, exact: true }).click()
      await expect(page.getByRole('link', { name: link, exact: true })).toHaveAttribute('aria-current', 'page')
      await page.waitForTimeout(100)
      await page.evaluate(() => window.scrollTo({ top: 600, behavior: 'instant' }))
      expect(await page.evaluate(() => scrollY)).toBeGreaterThan(100)
      expect(await y(topo)).toBe(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(false)
      if (link === 'Meu currículo') expect(await y(width > 1023 ? page.locator('#e-area') : page.getByRole('group', { name: 'Alternar entre editar e ver' }))).toBeGreaterThanOrEqual(52)
    }
  })
}

test('tema escuro: segue o aparelho, guarda a escolha e mantém a folha branca', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await comecar(page, layout('lateral.pdf'))
  const tema = () => page.evaluate(() => document.documentElement.dataset.tema)
  expect(await tema()).toBe('escuro')
  await expect(page.getByRole('article', { name: 'Prévia do currículo' })).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await page.getByRole('button', { name: 'Usar tema claro' }).click()
  expect(await tema()).toBe('claro')
  const outra = await page.context().newPage()
  await outra.emulateMedia({ colorScheme: 'dark' })
  await outra.goto('/')
  await expect(outra.getByRole('button', { name: 'Usar tema escuro' })).toBeVisible()
})

test('botão de voltar ao topo', async ({ page }) => {
  await page.goto('/#dicas')
  const b = page.getByRole('button', { name: 'Voltar ao topo' })
  await expect(b).toBeHidden()
  await page.evaluate(() => window.scrollTo({ top: 1500, behavior: 'instant' }))
  await b.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  await expect(b).toBeHidden()
})

for (const [tema, contraste] of [['claro', 'normal'], ['escuro', 'normal'], ['claro', 'alto'], ['escuro', 'alto']]) for (const width of [1300, 390]) {
  test(`acessibilidade automática: tema ${tema}, contraste ${contraste}, ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 })
    await page.addInitScript(([t, c]) => { localStorage.setItem('tema', t); localStorage.setItem('acessibilidade', JSON.stringify({ contraste: c })) }, [tema, contraste])
    const conferir = async (onde: string) => {
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
      expect(r.violations.map((v) => `${onde}: ${v.id} ${v.nodes[0].html}`)).toEqual([])
    }
    await page.goto('/')
    await page.getByRole('button', { name: 'Preencher do zero' }).click()
    await conferir('início com erro')
    await page.getByRole('button', { name: 'Acessibilidade' }).click()
    await conferir('painel')
    await page.keyboard.press('Escape')
    for (const p of ['Como usar', 'Estrutura por área']) { await page.getByRole('link', { name: p, exact: true }).click(); await expect(page.getByRole('heading', { level: 1, name: p })).toBeFocused(); await conferir(p) }
    await page.getByRole('button', { name: 'No Overleaf (LaTeX)' }).click()
    await conferir('Overleaf')
    await page.getByRole('link', { name: 'Privacidade e LGPD' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Privacidade e LGPD' })).toBeFocused()
    await conferir('privacidade')
    await comecar(page, layout('lateral.pdf'))
    await conferir('editor')
  })
}

test('uso só com o teclado, do atalho inicial ao download', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'O Safari só leva o Tab aos links se a pessoa ativar essa opção nos ajustes.')
  await page.goto('/')
  // Sem esperar a tela aparecer, o Tab pode ser apertado antes de existir algo para receber o foco.
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Pular para o conteúdo' })).toBeInViewport()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1 })).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('#area')).toBeFocused()
  await page.keyboard.type('Vendas')
  await page.keyboard.press('Tab')
  await page.keyboard.type('Lever')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Tab')
  await expect(page.getByRole('button', { name: 'Preencher do zero' })).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { level: 1, name: 'Edite seu currículo' })).toBeFocused()
  await page.locator('#nome').fill('Ana Teste')
  await page.getByRole('button', { name: 'Baixar Word (.docx)' }).focus()
  const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Enter')])
  expect(d.suggestedFilename()).toBe('Curriculo-Ana-Teste-Lever.docx')
  await expect(page.getByText('Arquivo Word (.docx) pronto.')).toBeAttached()
  await page.getByRole('button', { name: 'Adicionar experiência' }).press('Enter')
  await expect(page.locator('#experiencias-0-cargo')).toBeFocused()
  await page.getByRole('button', { name: 'Remover experiência 1' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Adicionar experiência' })).toBeFocused()
})

for (const width of [1300, 1024, 390, 320]) {
  test(`texto no máximo com espaçamento amplo não corta a página em ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    await page.getByRole('button', { name: 'Acessibilidade' }).click()
    await page.getByLabel('Máximo').check()
    await page.getByLabel('Mais espaço no texto').check()
    await page.getByRole('button', { name: 'Pronto' }).click()
    await page.evaluate(() => document.fonts.ready)
    const cabe = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await cabe()
    for (const p of ['Como usar', 'Privacidade e LGPD', 'Estrutura por área']) {
      await page.getByRole('link', { name: p, exact: true }).click()
      await expect(page.getByRole('heading', { level: 1, name: p })).toBeVisible()
      await page.evaluate(() => document.fonts.ready)
      await cabe()
    }
    for (const a of await page.locator('#d-area option').evaluateAll((o) => o.map((x) => (x as HTMLOptionElement).value))) { await page.locator('#d-area').selectOption(a); await cabe() }
    await comecar(page, layout('lateral.pdf'))
    expect(await page.evaluate(() => document.documentElement.dataset.texto)).toBe('150')
    await cabe()
  })
}

test('mostra a seção que a plataforma não usa e mantém o conteúdo', async ({ page }) => {
  await page.goto('/')
  await page.locator('#area').selectOption('vendas')
  await page.locator('#ats').selectOption('solides')
  await page.getByRole('button', { name: 'Preencher do zero' }).click()
  await page.getByText('Competências comportamentais', { exact: true }).click()
  await page.locator('#competencias').fill('Organização: controlei prazos')
  await expect(page.getByRole('heading', { name: 'Não vai para o arquivo' })).toBeHidden()
  await page.locator('#e-ats').selectOption('lever')
  await expect(page.getByRole('heading', { name: 'Não vai para o arquivo' })).toBeVisible()
  await expect(page.locator('#competencias')).toHaveValue('Organização: controlei prazos')
})

test('mudar a ordem mantém o foco na ficha', async ({ page }) => {
  await comecar(page, layout('lateral.pdf'))
  await page.getByRole('button', { name: 'Subir experiência 2' }).press('Enter')
  await expect(page.getByRole('button', { name: 'Descer experiência 1' })).toBeFocused()
})

test('lê pelo conteúdo quando a extensão está trocada', async ({ page }) => {
  await page.goto('/')
  await page.locator('#area').selectOption('vendas')
  await page.locator('#ats').selectOption('gupy')
  await page.locator('#arquivo').setInputFiles({ name: 'curriculo.docx', mimeType: '', buffer: readFileSync(layout('lateral.pdf')) })
  await expect(page.locator('#nome')).toHaveValue('Paula Teste Ramos')
})

test('funciona com o armazenamento e a área de transferência bloqueados', async ({ page }) => {
  // É o que acontece com cookies bloqueados no Brave, no Edge e no Firefox.
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('bloqueado', 'SecurityError') } })
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: () => Promise.reject(new Error('bloqueado')) } })
  })
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await comecar(page, layout('lateral.pdf'))
  await page.getByRole('button', { name: /^Usar tema/ }).click()
  await page.getByRole('button', { name: 'Acessibilidade' }).click()
  await page.getByLabel('Grande', { exact: true }).check()
  await page.getByRole('button', { name: 'Pronto' }).click()
  expect(await page.evaluate(() => document.documentElement.dataset.texto)).toBe('115')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar PDF' }).click()])
  expect(d.suggestedFilename()).toMatch(/\.pdf$/)
  await page.getByRole('link', { name: 'Estrutura por área' }).click()
  await page.getByRole('button', { name: 'No Overleaf (LaTeX)' }).click()
  await page.getByRole('button', { name: 'Copiar código' }).click()
  await expect(page.getByText('O navegador não deixou copiar')).toBeVisible()
  expect(erros).toEqual([])
})

for (const arq of ['codigo.pdf', 'codigo.docx']) {
  test(`arquivo malicioso não executa nada: ${arq}`, async ({ page }) => {
    const alertas: string[] = []
    page.on('dialog', (d) => { alertas.push(d.message()); void d.dismiss() })
    await comecar(page, `testes/fixtures/arquivos-maliciosos-de-teste/${arq}`)
    await expect(page.locator('#e-ats')).toBeVisible()
    // O código aparece como texto comum, e nenhum elemento é criado a partir dele.
    await expect(page.getByRole('article', { name: 'Prévia do currículo' })).toContainText('alert(1)')
    expect(await page.locator('article img, article script, article svg, article iframe, a[href^="javascript"]').count()).toBe(0)
    for (const f of ['Word (.docx)', 'PDF', 'LaTeX (.tex)']) {
      const pronto = page.waitForEvent('download')
      await page.getByRole('button', { name: `Baixar ${f}` }).click()
      // Um dos arquivos tem itens a corrigir, e a página pergunta antes.
      const mesmo = page.getByRole('button', { name: 'Baixar assim mesmo' })
      if (await mesmo.isVisible()) await mesmo.click()
      await pronto
    }
    await page.waitForTimeout(300)
    expect(alertas).toEqual([])
  })
}

test('a política de segurança impede enviar dados e carregar código de fora', async ({ page }) => {
  const avisos: string[] = []
  page.on('console', (m) => { if (m.type() === 'error') avisos.push(m.text()) })
  await comecar(page, layout('lateral.pdf'))
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar PDF' }).click()])
  expect(avisos, 'o uso normal não esbarra na política').toEqual([])
  const r = await page.evaluate(async () => {
    const barrados: string[] = Object.assign(window, { barrados: [] }).barrados
    document.addEventListener('securitypolicyviolation', (e) => barrados.push(e.effectiveDirective.replace('-elem', '')))
    const deu = async (f: () => Promise<unknown>) => { try { await f(); return true } catch { return false } }
    const carrega = (tag: 'img' | 'script') => deu(() => new Promise((ok, falha) => { const e = document.createElement(tag); e.onload = ok; e.onerror = falha; e.src = 'https://example.com/x?d=1'; document.body.append(e) }))
    return { fetch: await deu(() => fetch('https://example.com/x')), imagem: await carrega('img'), script: await carrega('script') }
  })
  expect(r).toEqual({ fetch: false, imagem: false, script: false })
  // Prova que quem barrou foi a política, e não a falta de internet. O evento é padrão; o texto do console muda em cada navegador.
  await expect.poll(() => page.evaluate(() => [...new Set((window as unknown as { barrados: string[] }).barrados)].sort())).toEqual(['connect-src', 'img-src', 'script-src'])
})

test('rodapé com aviso de LGPD em todas as páginas e preferências que se apagam', async ({ page, request }) => {
  await comecar(page, layout('lateral.pdf'))
  await page.getByLabel('Título', { exact: true }).fill('Título editado')
  for (const link of ['Meu currículo', 'Como usar', 'Estrutura por área']) {
    await page.getByRole('link', { name: link, exact: true }).click()
    await expect(page.getByRole('contentinfo')).toContainText('não armazena')
    await expect(page.getByRole('contentinfo')).toContainText('registra o IP de quem visita')
  }
  await page.getByRole('button', { name: /^Usar tema/ }).click()
  await page.getByRole('link', { name: 'Privacidade e LGPD' }).click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  // O texto diz que só há duas preferências e nenhum cookie: confere se é verdade.
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k !== 'tema' && k !== 'acessibilidade'))).toEqual([])
  expect(await page.context().cookies()).toEqual([])
  expect(await page.evaluate(() => sessionStorage.length)).toBe(0)
  await page.getByRole('button', { name: 'Apagar preferências' }).click()
  expect(await page.evaluate(() => localStorage.length)).toBe(0)
  await page.getByRole('link', { name: 'Voltar ao currículo' }).click()
  await expect(page.getByLabel('Título', { exact: true })).toHaveValue('Título editado')
  const licencas = await (await request.get('/licencas.txt')).text()
  for (const lib of ['pdfjs-dist', 'mammoth', 'docx', 'react']) expect(licencas).toContain(lib)
})

test('ações ao mesmo tempo ou por engano não estragam o currículo', async ({ page }) => {
  await page.goto('/')
  // Soltar o arquivo fora da área não pode tirar a pessoa da página.
  // Repete até a página terminar de montar: em alguns navegadores, o teste chega antes dela.
  await expect.poll(() => page.evaluate(() => { const e = new DragEvent('drop', { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented })).toBe(true)
  // Durante a leitura, não dá para começar do zero.
  await page.route('**/assets/pdf*', async (r) => { await new Promise((ok) => setTimeout(ok, 700)); await r.continue() })
  await page.locator('#area').selectOption('vendas')
  await page.locator('#ats').selectOption('gupy')
  await page.locator('#arquivo').setInputFiles(layout('lateral.pdf'))
  await expect(page.getByRole('button', { name: 'Preencher do zero' })).toBeDisabled()
  await expect(page.locator('#nome')).toHaveValue('Paula Teste Ramos')
  // Remover tem volta, no mesmo lugar e com o conteúdo.
  const cargos = async () => [await page.locator('#experiencias-0-cargo').inputValue(), await page.locator('#experiencias-1-cargo').inputValue()]
  const antes = await cargos()
  const itens = await page.locator('#experiencias-0-itens').inputValue()
  await page.locator('#experiencias-0-itens').fill(`${itens}\nItem novo`)
  await page.getByRole('button', { name: 'Remover experiência 1' }).click()
  await expect(page.locator('#experiencias-1-cargo')).toHaveCount(0)
  await page.getByRole('button', { name: 'Desfazer remoção' }).click()
  expect(await cargos()).toEqual(antes)
  await expect(page.locator('#experiencias-0-itens')).toHaveValue(`${itens}\nItem novo`)
  await expect(page.getByRole('button', { name: 'Desfazer remoção' })).toHaveCount(0)
})

test('PDF pesado não congela a tela', async ({ page }) => {
  // 285 KB que viram 300 MB: gerado aqui para não pesar no repositório.
  const comprimido = deflateSync(Buffer.alloc(300_000_000, ' '))
  const partes = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>', '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Contents 4 0 R>>'].map((t, i) => Buffer.from(`${i + 1} 0 obj${t}endobj\n`))
  const pdf = Buffer.concat([Buffer.from('%PDF-1.4\n'), ...partes, Buffer.from(`4 0 obj<</Length ${comprimido.length}/Filter/FlateDecode>>stream\n`), comprimido, Buffer.from('\nendstream endobj\ntrailer<</Root 1 0 R>>')])
  await page.goto('/')
  await page.locator('#area').selectOption('vendas')
  await page.locator('#ats').selectOption('gupy')
  await page.evaluate(() => { let antes = performance.now(); const w = window as unknown as { parada: number }; w.parada = 0; setInterval(() => { const n = performance.now(); w.parada = Math.max(w.parada, n - antes); antes = n }, 20) })
  await page.locator('#arquivo').setInputFiles({ name: 'pesado.pdf', mimeType: 'application/pdf', buffer: pdf })
  await expect(page.locator('#erro-inicio')).toContainText('grande demais depois de aberto', { timeout: 40_000 })
  expect(await page.evaluate(() => (window as unknown as { parada: number }).parada)).toBeLessThan(700)
})

test('o processo em segundo plano também não consegue enviar dados', async ({ page }) => {
  await page.goto('/')
  const tentar = (politica: 'blob' | 'direto') => page.evaluate((p) => new Promise<string>((ok) => {
    const codigo = "fetch('https://example.com/x').then(() => postMessage('enviou'), () => postMessage('barrado')); addEventListener('securitypolicyviolation', (e) => postMessage('politica: ' + e.effectiveDirective))"
    try {
      const w = new Worker(p === 'blob' ? URL.createObjectURL(new Blob([codigo], { type: 'text/javascript' })) : `${location.origin}/licencas.txt`, { type: 'module' })
      const r: string[] = []
      w.onmessage = (e) => { r.push(String(e.data)); if (r.length === 2) ok(r.sort().join(', ')) }
      w.onerror = () => ok('recusado')
      setTimeout(() => ok(r.join(', ') || 'sem resposta'), 4000)
    } catch { ok('recusado') }
  }), politica)
  expect(await tentar('blob')).toBe('barrado, politica: connect-src')
  // Um processo criado direto de um endereço não herdaria a política, então nem pode nascer.
  expect(await tentar('direto')).toBe('recusado')
})

test('o PDF é lido em segundo plano, e o processo termina depois', async ({ page }) => {
  const arquivos: string[] = []
  page.on('request', (r) => arquivos.push(r.url()))
  await comecar(page, layout('lateral.pdf'))
  await expect(page.locator('#nome')).toHaveValue('Paula Teste Ramos')
  expect(arquivos.some((u) => u.includes('/leitor-'))).toBe(true)
  expect(arquivos.some((u) => u.includes('/pdf.worker-')), 'não caiu no jeito comum').toBe(false)
  await expect.poll(() => page.workers().length).toBe(0)
})

test('sem segundo plano, o PDF é lido do jeito comum', async ({ page }) => {
  await page.addInitScript(() => { Object.defineProperty(window, 'Worker', { value: class { constructor() { throw new Error('bloqueado') } } }) })
  await comecar(page, layout('lateral.pdf'))
  await expect(page.locator('#nome')).toHaveValue('Paula Teste Ramos')
})

// Cada arquivo tem de 2 a 23 KB e esconde de 250 MB a 3 GB, em formatos que não dá para medir antes de abrir.
for (const tipo of ['senha', 'ascii85', 'lzw', 'runlength', 'brotli']) {
  test(`recusa PDF-bomba: ${tipo}`, async ({ page }) => {
    await page.goto('/')
    await page.locator('#area').selectOption('vendas')
    await page.locator('#ats').selectOption('gupy')
    const inicio = Date.now()
    await page.locator('#arquivo').setInputFiles(`testes/fixtures/arquivos-maliciosos-de-teste/bomba-${tipo}.pdf`)
    // Brotli é recusado sem ser aberto.
    await expect(page.locator('#erro-inicio')).toContainText(tipo === 'brotli' ? 'Não consegui ler este arquivo' : 'grande demais depois de aberto', { timeout: 28_000 })
    expect(Date.now() - inicio, 'parou pelo tamanho, e não pelo tempo').toBeLessThan(25_000)
    // A aba continua viva e aceita outro arquivo.
    await page.locator('#arquivo').setInputFiles(layout('lateral.pdf'))
    await expect(page.locator('#nome')).toHaveValue('Paula Teste Ramos')
  })
}

for (const arq of ['foto.pdf', 'foto-protegida.pdf']) {
  test(`currículo legítimo continua sendo lido: ${arq}`, async ({ page }) => {
    await comecar(page, layout(arq))
    await expect(page.locator('#nome')).toHaveValue('Rita Teste Campos')
    await expect(page.locator('#experiencias-0-empresa')).toHaveValue('Clínica Ipê Ltda.')
  })
}

test('acentos do nome e da plataforma viram letras comuns no nome do arquivo', async ({ page }) => {
  await comecar(page, layout('lateral.pdf'))
  await page.locator('#nome').fill('José Conceição')
  await page.locator('#e-ats').selectOption('solides')
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar PDF' }).click()])
  expect(d.suggestedFilename()).toBe('Curriculo-Jose-Conceicao-Solides.pdf')
})

test('mostra o que encontrou, leva ao campo com erro e pergunta antes de baixar', async ({ page }) => {
  await comecar(page, layout('lateral.pdf'))
  await expect(page.getByRole('region', { name: 'Sobre a leitura do arquivo' })).toContainText(/Encontrei 2 empregos.*Está certo\?/)
  const inicio = page.locator('#experiencias-1-inicio')
  await inicio.fill('01/20204')
  await expect(inicio).toHaveAttribute('aria-invalid', 'true')
  const baixou: string[] = []
  page.on('download', (d) => baixou.push(d.suggestedFilename()))
  await page.getByRole('button', { name: 'Baixar PDF' }).click()
  const janela = page.getByRole('dialog', { name: 'Ainda há 1 item importante para corrigir' })
  await expect(janela).toContainText('A data "01/20204" em "Assistente Financeira" não existe. Corrija.')
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
  await janela.getByRole('button', { name: 'Corrigir agora' }).click()
  await expect(janela).toBeHidden()
  await expect(inicio).toBeFocused()
  expect(baixou).toEqual([])
  // Baixar assim mesmo.
  await page.getByRole('button', { name: 'Baixar PDF' }).click()
  await Promise.all([page.waitForEvent('download'), janela.getByRole('button', { name: 'Baixar assim mesmo' }).click()])
  await expect(janela).toBeHidden()
  // O aviso da lista também leva ao campo, mesmo com a parte fechada.
  await inicio.locator('xpath=ancestor::details/summary').click()
  await expect(inicio).toBeHidden()
  await page.getByRole('button', { name: /01\/20204/ }).click()
  await expect(inicio).toBeFocused()
  // Corrigido, baixa direto.
  await inicio.fill('01/2020')
  await expect(inicio).toHaveAttribute('aria-invalid', 'false')
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar PDF' }).click()])
  await expect(janela).toBeHidden()
})

test('no celular, "Corrigir agora" volta para a aba de edição', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 })
  await comecar(page, layout('lateral.pdf'))
  await page.locator('#experiencias-0-empresa').fill('')
  await page.getByRole('button', { name: 'Ver currículo' }).click()
  await page.getByRole('button', { name: 'Baixar PDF' }).click()
  await page.getByRole('button', { name: 'Corrigir agora' }).click()
  await expect(page.locator('#experiencias-0-empresa')).toBeFocused()
  await expect(page.locator('#experiencias-0-empresa')).toBeInViewport()
})

test('site atualizado com a página aberta: o envio explica e não culpa o arquivo', async ({ page }) => {
  for (const arq of ['lateral.pdf', 'tabela.docx']) {
    await page.goto('/')
    await page.locator('#area').selectOption('vendas')
    await page.locator('#ats').selectOption('abler')
    // Os arquivos antigos somem do servidor.
    await page.context().route('**/assets/*.js', (r) => r.fulfill({ status: 404, body: '' }))
    await page.setInputFiles('#arquivo', layout(arq))
    await expect(page.getByRole('alert')).toContainText('Seu arquivo não tem problema')
    await page.context().unroute('**/assets/*.js')
    await page.getByRole('button', { name: 'Recarregar a página' }).click()
    await expect(page.locator('#area')).toHaveValue('')
    await page.locator('#area').selectOption('vendas')
    await page.locator('#ats').selectOption('abler')
    await page.setInputFiles('#arquivo', layout(arq))
    await expect(page.locator('#nome')).not.toHaveValue('')
  }
})

test('site atualizado durante a edição: Word, PDF e LaTeX continuam baixando', async ({ page }) => {
  const prontos = Promise.all([page.waitForResponse(/assets\/word-/), page.waitForResponse(/assets\/vfs_fonts-/)])
  await comecar(page, layout('lateral.pdf'))
  await prontos
  await page.waitForTimeout(500)
  await page.context().route('**/assets/*.js', (r) => r.fulfill({ status: 404, body: '' }))
  for (const f of ['Word (.docx)', 'PDF', 'LaTeX (.tex)']) await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `Baixar ${f}` }).click()])
  await expect(page.getByRole('alert')).toHaveCount(0)
})

test('se os geradores não carregam, avisa no começo da edição', async ({ page }) => {
  await page.goto('/')
  await page.route(/assets\/word-/, (r) => r.fulfill({ status: 404, body: '' }))
  await page.locator('#area').selectOption('vendas')
  await page.locator('#ats').selectOption('abler')
  await page.setInputFiles('#arquivo', layout('lateral.pdf'))
  await expect(page.getByRole('alert')).toContainText('Se ainda não editou, recarregue a página')
  await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar LaTeX (.tex)' }).click()])
})

test('o nome do site volta ao início, e pergunta antes se houver currículo aberto', async ({ page }) => {
  const marca = page.getByRole('link', { name: 'Currículo por ATS', exact: true })
  const janela = page.getByRole('dialog', { name: 'Voltar ao início e recomeçar?' })
  // Sem currículo aberto: vai direto.
  await page.goto('/#dicas')
  await marca.click()
  await expect(page.locator('#arquivo')).toBeAttached()
  await expect(page).toHaveURL(/#curriculo$/)
  await expect(janela).toBeHidden()
  await page.evaluate(() => scrollTo(0, 9999))
  await marca.click()
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0)
  // Com currículo aberto: continuar não perde nada.
  await comecar(page, layout('lateral.pdf'))
  await page.locator('#nome').fill('Nome Editado')
  await marca.click()
  await expect(janela).toBeVisible()
  expect((await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id)).toEqual([])
  await janela.getByRole('button', { name: 'Continuar editando' }).click()
  await expect(page.locator('#nome')).toHaveValue('Nome Editado')
  await marca.click()
  await page.keyboard.press('Escape')
  await expect(janela).toBeHidden()
  await expect(page.locator('#nome')).toHaveValue('Nome Editado')
  // "Meu currículo" continua voltando para a edição, sem perguntar.
  await page.getByRole('link', { name: 'Como usar', exact: true }).click()
  await page.getByRole('link', { name: 'Meu currículo', exact: true }).click()
  await expect(page.locator('#nome')).toHaveValue('Nome Editado')
  // De outra página, apagar leva à home limpa, no topo.
  await page.evaluate(() => scrollTo(0, 600))
  await page.getByRole('link', { name: 'Como usar', exact: true }).click()
  await marca.click()
  await janela.getByRole('button', { name: 'Apagar e recomeçar' }).click()
  await expect(page).toHaveURL(/#curriculo$/)
  await expect(page.locator('#arquivo')).toBeAttached()
  await expect(page.locator('#nome')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Preencher do zero' })).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(0)
})

test('cópia antiga da página: busca a versão nova sozinha, uma vez só', async ({ page }) => {
  // Conta endereços, e não pedidos: o WebKit do Playwright pode avisar duas vezes do mesmo.
  const aberturas = new Set<string>()
  page.on('request', (r) => { if (r.isNavigationRequest()) aberturas.add(r.url()) })
  // Os arquivos da cópia antiga não existem mais. Na segunda abertura, existem.
  let sempre = false
  await page.route(/assets\/index-.*\.(js|css)$/, (r) => (sempre || aberturas.size < 2 ? r.fulfill({ status: 404, body: '' }) : r.continue()))
  await page.goto('/#como-usar')
  await expect(page.getByRole('heading', { level: 1, name: 'Como usar' })).toBeVisible()
  expect([...aberturas]).toHaveLength(2)
  await expect(page).toHaveURL(/\/#como-usar$/) // sem sobra no endereço
  // Se continuar faltando, para e mostra a orientação, sem recarregar para sempre.
  aberturas.clear(); sempre = true
  await page.goto('/?x=1')
  await expect(page.getByText('Se esta mensagem não sumir, recarregue a página.')).toBeVisible()
  await page.waitForTimeout(1500)
  expect([...aberturas]).toHaveLength(2)
  await expect(page).toHaveURL(/x=1&atualizar=\d+$/)
})

test('depois de aberta, a página nunca se recarrega sozinha', async ({ page }) => {
  await comecar(page, layout('lateral.pdf'))
  await page.locator('#nome').fill('Nome Editado')
  await page.route('**/nao-existe.*', (r) => r.fulfill({ status: 404, body: '' }))
  let aberturas = 0
  page.on('request', (r) => { if (r.isNavigationRequest()) aberturas++ })
  await page.evaluate(() => Promise.all(['script', 'link'].map((t) => new Promise((ok) => {
    const e = document.createElement(t) as HTMLScriptElement & HTMLLinkElement
    e.onerror = ok; e.rel = 'stylesheet'; if (t === 'script') e.src = 'assets/nao-existe.js'; else e.href = 'assets/nao-existe.css'
    document.head.append(e)
  }))))
  await page.waitForTimeout(800)
  expect(aberturas).toBe(0)
  await expect(page.locator('#nome')).toHaveValue('Nome Editado')
})

test('arquivo do LibreOffice: explica como salvar em Word', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('#arquivo')).toHaveAttribute('accept', /\.odt/) // dá para escolher o arquivo e ver a explicação
  await comecar(page, { name: 'curriculo.odt', mimeType: 'application/vnd.oasis.opendocument.text', buffer: Buffer.from('x') })
  await expect(page.getByRole('alert')).toContainText('Salvar como, escolha "Documento do Word (.docx)"')
})

test('soltar o arquivo em qualquer ponto da home funciona, e o formato é explicado antes de tudo', async ({ page }) => {
  const soltar = (onde: string, nome: string, dados = 'eA==', clicarAntes = '') => page.evaluate(([onde, nome, dados, clicarAntes]) => {
    if (clicarAntes) document.querySelector<HTMLElement>(clicarAntes)!.click()
    const t = new DataTransfer()
    t.items.add(new File([Uint8Array.from(atob(dados), (c) => c.charCodeAt(0))], nome))
    const e = document.querySelector(onde)!
    for (const tipo of ['dragenter', 'dragover', 'drop']) e.dispatchEvent(new DragEvent(tipo, { bubbles: true, cancelable: true, dataTransfer: t }))
  }, [onde, nome, dados, clicarAntes])
  const pdf = readFileSync(layout('lateral.pdf')).toString('base64')
  await page.goto('/')
  await expect(page.locator('#arquivo')).toBeAttached()
  // Sem escolher área e plataforma: a explicação do formato vem primeiro.
  for (const onde of ['h1', 'label[for=arquivo]', 'footer']) {
    await page.reload()
    await expect(page.locator('#arquivo')).toBeAttached()
    await soltar(onde, 'curriculo.odt')
    await expect(page.getByRole('alert')).toContainText('formato do LibreOffice')
  }
  await soltar('h1', 'curriculo.pdf', pdf)
  await expect(page.getByRole('alert')).toContainText('Escolha a área e a plataforma')
  // Em outra página do site, soltar não faz nada.
  await page.locator('#area').selectOption('vendas')
  await page.locator('#ats').selectOption('gupy')
  // Nem no instante em que o endereço já mudou e a home ainda está desenhada.
  await soltar('footer', 'curriculo.pdf', pdf, 'nav a[href="#como-usar"]')
  await expect(page.getByRole('heading', { level: 1, name: 'Como usar' })).toBeVisible()
  await soltar('footer', 'curriculo.pdf', pdf)
  await page.waitForTimeout(800)
  await page.getByRole('link', { name: 'Meu currículo', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Organize seu currículo/ })).toBeVisible()
  await expect(page.locator('#nome')).toHaveCount(0)
  // Fora da área tracejada, abre normalmente, uma vez só.
  await soltar('h1', 'curriculo.pdf', pdf)
  await expect(page.locator('#nome')).toHaveValue('Paula Teste Ramos')
  // Com o currículo aberto, soltar outro arquivo não apaga a edição.
  await page.locator('#nome').fill('Nome Editado')
  await soltar('footer', 'curriculo.pdf', pdf)
  await page.waitForTimeout(800)
  await expect(page.locator('#nome')).toHaveValue('Nome Editado')
})
