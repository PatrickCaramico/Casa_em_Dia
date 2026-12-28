import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const aviso = (page) => page.locator('#aviso');
const linha = (page, nome) => page.locator('.tarefa', { hasText: nome });

test('boas-vindas: três passos e o quadro está pronto', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-nome]').first().fill('Bia');
  await page.getByRole('button', { name: 'Escolher as tarefas' }).click();
  await page.getByLabel(/Lavar os tênis/).uncheck();
  await page.getByRole('button', { name: 'Combinar a divisão' }).click();
  await page.getByLabel('Dias úteis').fill('70');
  await page.getByRole('button', { name: 'Montar o quadro' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quem está usando?');
  await page.locator('.perfil', { hasText: 'Bia' }).click();
  await expect(page.locator('.heroi h1')).toContainText('ocê');
  const e = await estado(page);
  expect(e.pessoas[0].nome).toBe('Bia');
  expect(e.tarefas).toHaveLength(15);
  expect(e.meta.uteis).toEqual({ p1: 70, p2: 30 });
});

test('concluir, corrigir quem fez, desfazer e recarregar', async ({ page }) => {
  await comHistoria(page);
  const antes = (await estado(page)).historico.length;
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await expect(aviso(page)).toContainText('Lavar a louça: feito por');
  const [quem] = (await estado(page)).historico.at(-1).por;
  await aviso(page).getByRole('button', { name: /^Foi [ao] / }).click();
  let e = await estado(page);
  expect(e.historico).toHaveLength(antes + 1);
  expect(e.historico.at(-1).por).not.toEqual([quem]);
  await page.reload();
  await expect(page.locator('.feitas')).toContainText('Lavar a louça');
  expect((await estado(page)).historico).toHaveLength(antes + 1);
  await page.getByRole('button', { name: 'Feito: Cuidar das plantas' }).click();
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  e = await estado(page);
  expect(e.historico).toHaveLength(antes + 1);
  await expect(linha(page, 'Cuidar das plantas')).toBeVisible();
});

test('hoje não consigo, adiar, trocar e pular pelas opções da tarefa', async ({ page }) => {
  await comHistoria(page);
  const louca = async () => (await estado(page)).tarefas.find((t) => t.nome === 'Lavar a louça');
  const abrir = () => page.getByRole('button', { name: 'Opções de Lavar a louça' }).click();
  const [antes] = (await louca()).proxima.resp;
  await abrir();
  await page.getByRole('button', { name: /^Trocar/ }).click();
  expect((await louca()).proxima.resp).not.toEqual([antes]);
  expect((await estado(page)).creditos.at(-1)).toMatchObject({ de: antes, nome: 'Lavar a louça' });
  await expect(linha(page, 'Lavar a louça')).toContainText('compensa nas próximas');
  await abrir();
  await page.getByRole('button', { name: /^Reagendar/ }).click();
  expect((await louca()).proxima.data > '2027-01-06').toBe(true);
  await page.locator('#desfazer').click();
  await abrir();
  await page.getByRole('button', { name: 'Fim de semana' }).click();
  expect((await louca()).proxima.data).toBe('2027-01-09');
  await page.locator('#desfazer').click();
  await abrir();
  await page.getByRole('button', { name: /^Pular esta vez/ }).click();
  expect((await louca()).proxima.data).toBe('2027-01-07');
  expect((await estado(page)).historico.at(-1).tipo).toBe('pulou');
});

test('exceção de um toque tira as tarefas de quem viajou, e encerrar devolve a rotina', async ({ page }) => {
  await comHistoria(page);
  const nomes = page.locator('.pessoa', { has: page.getByRole('heading', { name: 'Lara' }) });
  await nomes.locator('.modo').click();
  await page.getByRole('button', { name: /^Viagem/ }).click();
  await expect(nomes).toContainText('Viagem hoje');
  await expect(nomes).toContainText('Livre por hoje');
  expect((await estado(page)).tarefas.filter((t) => t.proxima.data === '2027-01-06' && t.proxima.resp.includes('p2'))).toEqual([]);
  await nomes.locator('.modo').click();
  await page.getByRole('button', { name: 'Encerrar' }).click();
  await expect(nomes).toContainText('Rotina normal');
});

test('criar, buscar, pausar e excluir persistem', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'tarefas');
  await page.getByRole('button', { name: 'Nova tarefa' }).click();
  await page.getByLabel('Nome', { exact: true }).fill('Limpar o <fogão> & forno');
  await page.getByLabel('Frequência').last().selectOption('mensal');
  await page.getByLabel('Dia do mês').fill('31');
  await page.getByRole('button', { name: 'Salvar' }).click();
  await page.getByLabel('Buscar tarefa').fill('fogao');
  const item = page.locator('.cadastro li');
  await expect(item).toHaveCount(1);
  await expect(item).toContainText('Limpar o <fogão> & forno');
  await item.getByRole('button', { name: /^Pausar/ }).click();
  await page.reload();
  await page.getByLabel('Buscar tarefa').fill('fogao');
  await expect(item).toContainText('Pausada');
  await item.getByRole('button', { name: /^Excluir/ }).click();
  await page.reload();
  expect((await estado(page)).tarefas).toHaveLength(16);
});

test('colar uma lista', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'tarefas');
  await page.getByRole('button', { name: 'Colar lista' }).click();
  await page.locator('textarea[name="lista"]').fill('Limpar o fogão\nRegar a horta\nLavar a louça');
  await expect(page.locator('#previa li')).toHaveCount(2);
  await page.getByRole('button', { name: 'Adicionar', exact: true }).click();
  expect((await estado(page)).tarefas).toHaveLength(18);
});

test('backup: baixa, apaga tudo, restaura idêntico; o antigo avisa e só acrescenta', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'ajustes');
  const [baixado] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar backup' }).click()]);
  const arquivo = await baixado.path();
  const salvo = JSON.parse(readFileSync(arquivo, 'utf8')).dados;
  await page.clock.setFixedTime(new Date('2027-01-06T20:00:00-03:00'));
  await page.evaluate(() => { location.hash = 'hoje'; });
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await ir(page, 'ajustes');
  await page.setInputFiles('#restaurar', arquivo);
  await expect(page.locator('.alerta')).toContainText('mais antigo');
  await page.getByRole('button', { name: 'Continuar' }).click();
  expect((await estado(page)).historico).toHaveLength(salvo.historico.length + 1);
  await page.getByRole('button', { name: 'Apagar tudo' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByRole('heading', { name: 'Quem divide a casa?' })).toBeVisible();
  await page.setInputFiles('#bv-restaurar', arquivo);
  await page.locator('.perfil').first().click();
  await expect(page.locator('.heroi')).toBeVisible();
  const semHora = (e) => ({ ...e, alteradoEm: '' });
  expect(semHora(await estado(page))).toEqual(semHora(salvo));
});

test('dez minutos, mutirão e compartilhar', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Tenho 10 minutos' }).click();
  await page.locator('#rapido input').first().check();
  await page.getByRole('button', { name: 'Marcar feitas' }).click();
  await expect(aviso(page)).toContainText('1 tarefa feita');
  await page.getByRole('button', { name: 'Vem visita' }).click();
  await page.getByRole('button', { name: 'Começar' }).click();
  await page.locator('.mutirao .item').first().click();
  await expect(page.locator('.mutirao')).toContainText('1 de');
  await page.getByRole('button', { name: 'Compartilhar' }).click();
  const campo = page.locator('textarea[name="texto"]');
  await expect(campo).toHaveValue(/Casa em Dia/);
  await page.getByLabel('Nomes').uncheck();
  expect(await campo.inputValue()).not.toMatch(/Lara|Patrick/);
});

test('projeto com foto comprimida guardada no aparelho', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'projetos');
  await page.locator('input[type="file"]').first().setInputFiles(fileURLToPath(new URL('../../icones/compartilhar.png', import.meta.url)));
  await expect(page.locator('.foto img')).toBeVisible();
  await page.reload();
  await expect(page.locator('.foto img')).toBeVisible();
});

test('imagem do mês e calendário', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'historico');
  await page.getByRole('button', { name: 'Imagem do mês' }).click();
  await expect.poll(() => page.locator('#previa-mes').evaluate((i) => i.naturalWidth)).toBe(1080);
  await page.keyboard.press('Escape');
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: 'Exportar para o calendário' }).click();
  const [ics] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /Baixar arquivo/ }).click()]);
  expect(readFileSync(await ics.path(), 'utf8')).toContain('BEGIN:VEVENT');
});

test('funciona sem internet depois da primeira visita', async ({ page, context }) => {
  await comHistoria(page);
  await page.evaluate(async () => { const r = await navigator.serviceWorker.ready; while (r.active.state !== 'activated') await new Promise((ok) => setTimeout(ok, 50)); });
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await expect(page.locator('.feitas')).toContainText('Lavar a louça');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.fonts.check('600 16px Figtree'))).toBe(true);
});

test('abre também direto do arquivo, sem servidor', async ({ browser }) => {
  const page = await browser.newPage();
  const erros = [];
  page.on('pageerror', (e) => erros.push(String(e)));
  await page.goto(new URL('../../index.html', import.meta.url).href);
  await page.getByRole('button', { name: 'Escolher as tarefas' }).click();
  await page.getByRole('button', { name: 'Combinar a divisão' }).click();
  await page.getByRole('button', { name: 'Montar o quadro' }).click();
  await page.locator('.perfil').first().click();
  await page.reload();
  await expect(page.locator('.heroi')).toBeVisible();
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(10, 11, 26)');
  expect(erros).toEqual([]);
  await page.close();
});

test('teclado: pular para o conteúdo, concluir e continuar no lugar', async ({ page, isMobile }) => {
  test.skip(isMobile, 'teclado físico');
  await comHistoria(page);
  await page.evaluate(() => document.activeElement.blur());
  await page.keyboard.press('Tab');
  await expect(page.getByText('Ir para o conteúdo')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#tela')).toBeFocused();
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).focus();
  await page.keyboard.press('Enter');
  expect(await page.evaluate(() => document.querySelector('#tela').contains(document.activeElement))).toBe(true);
  await page.locator('.tarefa .t-nome').first().focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.locator('.tarefa .t-nome').first()).toBeFocused();
});
