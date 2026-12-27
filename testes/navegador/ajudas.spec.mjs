import { readFileSync } from 'node:fs';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';

test('energia do dia: um toque muda o teto, e desfazer volta', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Minhas' }).click();
  const grupo = page.getByRole('group', { name: 'Energia do Patrick hoje' });
  await grupo.getByRole('button', { name: 'Cansado' }).click();
  await expect(grupo.getByRole('button', { name: 'Cansado' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#aviso')).toContainText('sem culpa');
  await expect(page.locator('.pessoa .modo').first()).toHaveText('Rotina normal');
  await expect(page.getByRole('group', { name: 'Energia da Lara hoje' })).toHaveCount(0);
  await page.locator('#desfazer').click();
  await expect(grupo.getByRole('button', { name: 'Normal' })).toHaveAttribute('aria-pressed', 'true');
  await grupo.getByRole('button', { name: 'Disposto' }).click();
  await expect(page.locator('#aviso')).toContainText('Boa!');
});

test('mercado: acabou, comprei, material do projeto e texto para mandar', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'mercado');
  await page.getByLabel('O que acabou').fill('café, esponja');
  await page.getByLabel('O que acabou').press('Enter');
  await page.getByRole('button', { name: 'Arroz', exact: true }).click();
  await expect(page.locator('.mercado li')).toHaveCount(3);
  await page.locator('.mercado .item', { hasText: 'café' }).click();
  await expect(page.locator('.mercado .item.ok')).toHaveText('café');
  await page.locator('.item', { hasText: 'Nível' }).click();
  expect((await estado(page)).projetos[0].itens.every((i) => i.ok)).toBe(true);
  await page.getByRole('button', { name: 'Tirar esponja da lista' }).click();
  await page.getByRole('button', { name: 'Mandar no WhatsApp' }).click();
  await expect(page.locator('dialog textarea')).toHaveValue(/\*Lista de mercado\*\n\n• Arroz\n\n\*Para Pendurar os quadros\*\n• Ganchos adesivos/);
});

test('vou viajar: confere em dupla e quem viaja sai do rodízio', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Vou sair' }).click();
  await page.getByLabel('Viagem').check();
  await expect(page.getByLabel('Volta', { exact: true })).toBeVisible();
  await page.getByLabel('O que conferir').fill('Fechar o gás\nRegar as plantas');
  await page.getByRole('button', { name: 'Começar a conferir' }).click();
  await expect(page.locator('#aviso')).toContainText('Boa viagem');
  expect((await estado(page)).excecoes.map((x) => [x.pessoa, x.tipo])).toEqual([['p1', 'viagem'], ['p2', 'viagem']]);
  await page.locator('.mutirao .item', { hasText: 'gás' }).click();
  await page.locator('.mutirao .item', { hasText: 'plantas' }).click();
  await expect(page.locator('.mutirao')).toContainText('Pode ir tranquilo');
  await page.locator('.mutirao').getByRole('button', { name: 'Pronto' }).click();
  await expect(page.locator('.mutirao')).toHaveCount(0);
});

test('quadro da cozinha: tela limpa, relógio, concluir e sair', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'quadro');
  await expect(page.locator('#topo')).toBeHidden();
  await expect(page.locator('#menu')).toBeHidden();
  await expect(page.locator('#q-hora')).toHaveText('19:10');
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await expect(page.getByRole('button', { name: 'Feito: Lavar a louça' })).toHaveCount(0);
  await expect(page.locator('.q-casa .acesa')).toHaveCount(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  await page.getByRole('link', { name: 'Sair do quadro' }).click();
  await expect(page.locator('#topo')).toBeVisible();
});

test('folha para a geladeira e o dia em JSON', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'semana');
  await page.getByRole('button', { name: 'Folha para a geladeira' }).click();
  await expect.poll(() => page.locator('#previa-semana').evaluate((i) => i.naturalHeight)).toBe(1754);
  const [folha] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar' }).click()]);
  expect(folha.suggestedFilename()).toBe('semana-da-casa-2027-01-06.png');
  await page.keyboard.press('Escape');
  await ir(page, 'ajustes');
  const [dia] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Só o dia, em JSON' }).click()]);
  const r = JSON.parse(readFileSync(await dia.path(), 'utf8'));
  expect([r.app, r.data, r.formato]).toEqual(['casa-em-dia', '2027-01-06', 1]);
  expect(r.tarefas.length).toBe(r.resumo.pendentes + r.resumo.atrasadas + r.resumo.feitas);
});

test('tarefa concluída abre para editar com um toque na tela Hoje', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  const antes = await estado(page);
  await page.locator('.feitas').getByRole('button', { name: 'Editar Lavar a louça' }).click();
  await expect(page.getByRole('heading', { name: 'Editar tarefa' })).toBeVisible();
  await page.getByLabel('Nome', { exact: true }).fill('Lavar a louça do jantar');
  await page.locator('dialog button[type="submit"]').click();
  await expect(page.locator('.feitas')).toContainText('Lavar a louça do jantar');
  const depois = await estado(page);
  expect(depois.historico).toEqual(antes.historico);
  expect(depois.tarefas.find((t) => t.nome === 'Lavar a louça do jantar').proxima.data).toBe('2027-01-07');
});
