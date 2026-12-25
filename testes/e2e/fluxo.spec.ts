import AxeBuilder from '@axe-core/playwright'
import { readFileSync } from 'node:fs'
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
    const cabe = async () => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
    await cabe()
    for (const p of ['Como usar', 'Estrutura por área']) { await page.getByRole('link', { name: p, exact: true }).click(); await cabe() }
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
    await comecar(page, `testes/fixtures/ataques/${arq}`)
    await expect(page.locator('#e-ats')).toBeVisible()
    // O código aparece como texto comum, e nenhum elemento é criado a partir dele.
    await expect(page.getByRole('article', { name: 'Prévia do currículo' })).toContainText('alert(1)')
    expect(await page.locator('article img, article script, article svg, article iframe, a[href^="javascript"]').count()).toBe(0)
    for (const f of ['Word (.docx)', 'PDF', 'LaTeX (.tex)']) await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `Baixar ${f}` }).click()])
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
    const deu = async (f: () => Promise<unknown>) => { try { await f(); return true } catch { return false } }
    const carrega = (tag: 'img' | 'script') => deu(() => new Promise((ok, falha) => { const e = document.createElement(tag); e.onload = ok; e.onerror = falha; e.src = 'https://example.com/x?d=1'; document.body.append(e) }))
    return { fetch: await deu(() => fetch('https://example.com/x')), imagem: await carrega('img'), script: await carrega('script') }
  })
  expect(r).toEqual({ fetch: false, imagem: false, script: false })
  // Prova que quem barrou foi a política, e não a falta de internet.
  expect(avisos.filter((a) => /content.security.policy/i.test(a)).length).toBeGreaterThanOrEqual(3)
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
  expect(await page.evaluate(() => { const e = new DragEvent('drop', { bubbles: true, cancelable: true }); document.body.dispatchEvent(e); return e.defaultPrevented })).toBe(true)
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
