import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const acessivel = async (page) => { await page.evaluate(axe); expect(await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)))).toEqual([]); };
const janela = (page) => page.locator('dialog');
const item = (page, nome) => page.locator('.previa li', { hasText: nome });
const SABADO = '2027-01-09';
/** Lara em casa durante a semana, para haver com quem ficar. */
async function preparar(page) {
  await comHistoria(page);
  await page.evaluate(() => CD.loja.ajustar((e) => { e.pessoas[1].rotina = CD.disponibilidade.rotinaModelo('home'); e.pessoas[1].teto.fds = 20; }));
  await ir(page, 'ajustes');
}
const semCarimbo = (e) => { delete e.alteradoEm; return e; };

test('sábado na empresa: prévia, ajuste à mão, salvar, aparecer nos dois perfis e cancelar', async ({ page }) => {
  await preparar(page);
  await page.getByRole('button', { name: 'Outro dia' }).click();
  await page.locator('[name="data"]').fill(SABADO);
  await page.getByLabel('Chega às').fill('20:00');
  await expect(item(page, 'Passar pano')).toContainText('De Patrick para Lara, à tarde');
  await expect(page.locator('#previa')).toContainText('Espera a chegada');
  await expect(page.locator('#previa')).toContainText('Fica para outro dia');
  await acessivel(page);
  const antes = semCarimbo(await estado(page));
  await page.getByLabel('Quem faz Passar pano').focus();
  await page.getByLabel('Quem faz Passar pano').selectOption('Patrick');
  await expect(item(page, 'Passar pano')).toContainText('Com Patrick, à noite');
  await expect(page.getByLabel('Quem faz Passar pano')).toBeFocused();
  expect(semCarimbo(await estado(page))).toEqual(antes); // a prévia não grava nada
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#aviso')).toContainText('Patrick fora de casa, das 08:00 às 20:00');
  const salvo = await estado(page);
  expect(salvo.tarefas.find((t) => t.nome === 'Passar pano').proxima).toMatchObject({ data: SABADO, resp: ['p1'], janela: 'noite', fixo: true });
  for (const p of ['p1', 'p2']) {
    await page.evaluate((id) => CD.loja.noAparelho({ perfil: id, visao: 'minhas' }), p);
    await ir(page, 'semana');
    await expect(page.locator('.dia', { hasText: 'Sábado' })).toContainText('Patrick fora de casa, das 08:00 às 20:00');
  }
  await page.evaluate(() => CD.loja.noAparelho({ perfil: 'p1' }));
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: /^Editar a rotina de/ }).click(); // sem a escolha, ela volta a ir para a Lara, e o aviso conta
  await page.getByLabel('Quem faz Passar pano').selectOption('Automático');
  await expect(item(page, 'Passar pano')).toContainText('De Patrick para Lara');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#aviso')).toContainText('1 tarefa mudou de dia ou de mãos');
  await page.getByRole('button', { name: /^Cancelar a rotina de/ }).click();
  await expect(page.locator('#aviso')).toContainText('Rotina normal de volta');
  expect(semCarimbo(await estado(page))).toEqual(antes);
});

test('atalho de amanhã: horários de costume, aviso em Hoje para a outra pessoa, editar e desfazer', async ({ page }) => {
  await preparar(page);
  const antes = semCarimbo(await estado(page));
  await page.getByRole('button', { name: 'Amanhã na empresa' }).click();
  await page.getByLabel('Sai às').fill('07:30');
  await page.getByLabel('Chega às').fill('06:00');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('#aviso')).toContainText('A chegada precisa ser depois da saída');
  await page.getByLabel('Chega às').fill('18:15');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await page.evaluate(() => CD.loja.noAparelho({ perfil: 'p2', visao: 'minhas' }));
  await ir(page, 'hoje');
  await expect(page.locator('.rotina-do-dia')).toContainText('Amanhã: Patrick fora de casa, das 07:30 às 18:15.');
  await acessivel(page);
  await page.locator('.rotina-do-dia').getByRole('button').click();
  await expect(page.getByLabel('Chega às')).toHaveValue('18:15');
  await janela(page).getByRole('radio', { name: 'Folga' }).check();
  await expect(page.getByLabel('Sai às')).toBeHidden();
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(page.locator('.rotina-do-dia')).toContainText('Amanhã: Patrick de folga.');
  expect((await estado(page)).excecoes).toHaveLength(1);
  await page.evaluate(() => CD.loja.noAparelho({ perfil: 'p1' }));
  await page.locator('#desfazer').click();
  await page.locator('#desfazer').click();
  expect(semCarimbo(await estado(page))).toEqual(antes);
  await ir(page, 'ajustes'); // o costume volta a ser o padrão, e o próximo atalho já vem preenchido
  await page.getByRole('button', { name: 'Amanhã na empresa' }).click();
  await expect(page.getByLabel('Sai às')).toHaveValue('08:00');
});

test('em tela de 320 px, a janela da rotina não corta nada', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await preparar(page);
  await page.getByRole('button', { name: 'Outro dia' }).click();
  await page.locator('[name="data"]').fill(SABADO);
  await expect(item(page, 'Passar pano')).toBeVisible();
  expect(await page.evaluate(() => { const m = document.querySelector('dialog .miolo'); return [m.scrollWidth - m.clientWidth, document.documentElement.scrollWidth - innerWidth].map((n) => Math.max(0, n)); })).toEqual([0, 0]);
});
