/* A pergunta de um toque depois de concluir, e onde o tempo na prática aparece. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const aviso = (page) => page.locator('#aviso');
const louca = (page) => page.getByRole('button', { name: 'Feito: Lavar a louça' });
const ultima = async (page) => (await estado(page)).historico.findLast((h) => h.nome === 'Lavar a louça');
const acessivel = async (page) => { await page.evaluate(axe); expect(await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)))).toEqual([]); };
/** Respostas nas `n` últimas louças, sem passar pela tela. */
const responderAntes = (page, n, r = 'mais') => page.evaluate(([k, x]) => CD.loja.ajustar((e, op) => { for (const h of e.historico.filter((y) => y.nome === 'Lavar a louça' && y.tipo === 'feito').slice(-k)) CD.acoes.responderTempo(e, h.id, x, op); }), [n, r]);

test('responder é um toque, não fecha o aviso, e desfazer volta a conclusão com a resposta', async ({ page }) => {
  await comHistoria(page);
  await responderAntes(page, 2);
  const antes = await estado(page);
  await louca(page).click();
  await expect(aviso(page)).toContainText('Eram 20 min. Como foi?');
  await acessivel(page);
  const larguras = await aviso(page).evaluate((x) => [x.scrollWidth <= x.clientWidth, ...[...x.querySelectorAll('.pergunta .b')].map((b) => b.getBoundingClientRect().height >= 40)]);
  expect(larguras.every(Boolean)).toBe(true);
  await aviso(page).getByRole('button', { name: 'Demorou mais' }).click();
  await expect(aviso(page)).toContainText('Anotado. Na prática: ~25 min.');
  await expect(aviso(page).getByRole('button', { name: 'Como esperado' })).toHaveCount(0);
  expect((await ultima(page)).tempo).toBe('mais');
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  const depois = await estado(page);
  delete antes.alteradoEm; delete depois.alteradoEm;
  expect(depois).toEqual(antes);
});

test('ignorar não muda nada; corrigir quem fez leva a resposta e não pergunta de novo', async ({ page }) => {
  await comHistoria(page);
  await louca(page).click();
  await aviso(page).getByRole('button', { name: 'Fechar aviso' }).click();
  expect(await ultima(page)).not.toHaveProperty('tempo');
  await page.evaluate(() => CD.app.desfazer());
  await louca(page).click();
  await aviso(page).getByRole('button', { name: 'Foi mais rápido' }).click();
  await expect(aviso(page)).toContainText('Com mais 2 respostas');
  await aviso(page).getByRole('button', { name: /^Foi (a|o) / }).click();
  await expect(aviso(page)).toContainText('Lavar a louça: feito por');
  await expect(aviso(page).locator('.pergunta')).toHaveCount(0);
  expect((await ultima(page)).tempo).toBe('menos');
});

test('desligar vale só para o perfil', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'ajustes');
  await page.getByText('Depois de concluir, perguntar').click();
  await ir(page, 'hoje');
  await louca(page).click();
  await expect(aviso(page)).toContainText('Lavar a louça: feito por');
  await expect(aviso(page).locator('.pergunta')).toHaveCount(0);
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  await page.evaluate(() => CD.loja.noAparelho({ perfil: 'p2', visao: 'casa' }));
  await louca(page).click();
  await expect(aviso(page).locator('.pergunta')).toBeVisible();
});

test('na tarefa: estimado e na prática lado a lado, e zerar volta ao estimado', async ({ page }) => {
  await comHistoria(page);
  await responderAntes(page, 4);
  await expect(page.locator('.tarefa', { hasText: 'Lavar a louça' })).toContainText('~30 min');
  await page.locator('.tarefa', { hasText: 'Lavar a louça' }).locator('.t-nome').click();
  await expect(page.locator('dialog')).toContainText('estimado: 20 min, na prática: ~30 min');
  await page.locator('dialog').getByRole('button', { name: /Editar tarefa/ }).click();
  await expect(page.getByLabel('Duração em minutos')).toHaveValue('20');
  await expect(page.locator('.pratica')).toContainText('Na prática: ~30 min, por 4 respostas');
  await acessivel(page);
  await page.getByRole('button', { name: 'Zerar o tempo aprendido de Lavar a louça' }).click();
  await expect(aviso(page)).toContainText('Lavar a louça volta aos 20 min estimados.');
  await expect(page.locator('.tarefa', { hasText: 'Lavar a louça' })).not.toContainText('~');
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect(page.locator('.tarefa', { hasText: 'Lavar a louça' })).toContainText('~30 min');
});

test('corrigir a conclusão também aceita a resposta; a sugestão atualiza o estimado', async ({ page }) => {
  await comHistoria(page);
  await louca(page).click();
  await page.locator('.feitas li', { hasText: 'Lavar a louça' }).getByRole('button', { name: /^Corrigir/ }).click();
  await page.locator('dialog').getByLabel('Demorou mais').check();
  await page.locator('dialog').getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('dialog')).toHaveCount(0);
  expect((await ultima(page)).tempo).toBe('mais');
  await page.evaluate(() => CD.loja.ajustar((e, op) => { e.dicas = []; for (const h of e.historico.filter((y) => y.nome === 'Lavar a louça').slice(-7)) CD.acoes.responderTempo(e, h.id, 'mais', op); }));
  await expect(page.locator('.dica-dia')).toContainText('mas na prática tem levado cerca de');
  await page.locator('.dica-dia').getByRole('button', { name: /^Mudar para/ }).click();
  await expect(aviso(page)).toContainText(/Combinado. Lavar a louça: estimada em \d+ min/);
  await expect(page.locator('.dica-dia')).toHaveCount(0);
});
test('tocar ou rolar fora recolhe a pergunta, sem fechar o Desfazer nem responder', async ({ page }) => {
  await comHistoria(page);
  const pergunta = aviso(page).locator('.pergunta');
  for (const fora of [() => page.locator('.heroi h1').click(), () => page.mouse.wheel(0, 200)]) {
    await louca(page).click();
    await expect(pergunta).toBeVisible();
    await page.mouse.move(5, 5);
    await fora();
    await expect(pergunta).toHaveCount(0);
    expect((await ultima(page)).tempo).toBeUndefined();
    await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
    await expect(louca(page)).toBeVisible();
  }
});
