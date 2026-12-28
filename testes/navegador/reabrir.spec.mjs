import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const aviso = (page) => page.locator('#aviso');
const feitas = (page, nome) => page.locator('.feitas li', { hasText: nome }).first();
const foto = async (page, cor) => Buffer.from((await page.evaluate((c) => { const k = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }); const g = k.getContext('2d'); g.fillStyle = c; g.fillRect(0, 0, 60, 40); return k.toDataURL('image/png'); }, cor)).split(',')[1], 'base64');
const tamanhos = (page) => page.evaluate(async () => { const r = {}; for (const k of await CD.fotos.chaves()) { const [id, l] = k.split(':'); r[k] = [...new Uint8Array(await (await CD.fotos.ler(id, l)).arrayBuffer())].join(); } return r; });
const acessivel = async (page) => { await page.evaluate(axe); expect(await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)))).toEqual([]); };

test('reabrir a minha: um toque, volta para hoje, e desfazer deixa tudo como estava', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await page.evaluate(() => CD.loja.ajustar((e) => { e.historico.at(-1).por = ['p1']; }));
  const antes = await estado(page);
  await feitas(page, 'Lavar a louça').getByRole('button', { name: /^Reabrir/ }).click();
  await expect(aviso(page)).toContainText(/Lavar a louça voltou para hoje, com /);
  await expect(page.locator('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Feito: Lavar a louça' })).toBeVisible();
  await expect(page.locator('.feitas')).toHaveCount(0);
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  const depois = await estado(page);
  delete antes.alteradoEm; delete depois.alteradoEm;
  expect(depois).toEqual(antes);
});

test('reabrir a da outra pessoa: pede um sim, e o Histórico conta o que houve', async ({ page }) => {
  await comHistoria(page);
  await page.evaluate(() => { const t = CD.loja.estado.tarefas.find((x) => x.nome === 'Lavar a louça'); CD.loja.ajustar((e, op) => CD.acoes.concluir(e, t.id, { ...op, por: ['p2'] })); });
  await feitas(page, 'Lavar a louça').getByRole('button', { name: /^Reabrir/ }).click();
  const janela = page.locator('dialog');
  await expect(janela).toContainText('Foi a Lara que marcou como feita. Reabrir mesmo assim?');
  await janela.getByRole('button', { name: 'Cancelar' }).click();
  expect((await estado(page)).historico.at(-1).tipo).toBe('feito');
  await feitas(page, 'Lavar a louça').getByRole('button', { name: /^Reabrir/ }).click();
  await janela.getByRole('button', { name: 'Reabrir', exact: true }).click();
  await expect(aviso(page)).toContainText('Lavar a louça voltou para hoje');
  await ir(page, 'historico');
  await expect(feitas(page, 'Lavar a louça')).toContainText('feita por Lara, reaberta por Patrick hoje');
  await expect(feitas(page, 'Lavar a louça').getByRole('button')).toHaveCount(0);
  await acessivel(page);
});

test('pelo Histórico: a de ontem volta para hoje ou fica na data original, uma vez só', async ({ page }) => {
  await comHistoria(page);
  await page.evaluate(() => { const h = CD.loja.estado.historico.findLast((x) => x.nome === 'Lavar a louça'); CD.loja.ajustar(() => { h.por = ['p1']; }); });
  await ir(page, 'historico');
  await feitas(page, 'Lavar a louça').getByRole('button', { name: /^Reabrir/ }).click();
  await aviso(page).getByRole('button', { name: 'Deixar ontem' }).click();
  await expect(aviso(page)).toContainText('voltou com 1 dia de atraso');
  await ir(page, 'hoje');
  await expect(page.locator('.atrasadas .tarefa', { hasText: 'Lavar a louça' })).toHaveCount(1);
  await expect(page.locator('.tarefa', { hasText: 'Lavar a louça' })).toHaveCount(1);
});

test('corrigir: salvar antes de a foto ficar pronta espera por ela, e desfazer traz a antiga', async ({ page }) => {
  test.slow();
  await comHistoria(page);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  const janela = page.locator('dialog');
  const trocar = async (cor) => {
    await feitas(page, 'Lavar a louça').getByRole('button', { name: /^Corrigir a conclusão/ }).click();
    await janela.locator('#c-arquivo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await foto(page, cor) });
    await janela.getByRole('button', { name: 'Salvar' }).click();
    await janela.getByRole('button', { name: 'Salvar' }).click({ timeout: 300 }).catch(() => {}); // toque repetido não salva duas vezes
    await expect(janela).toHaveCount(0);
    await expect(aviso(page)).toContainText('Lavar a louça: feito por');
  };
  // Um celular lento: preparar e ler a foto demoram.
  await page.evaluate(() => { for (const n of ['comprimir', 'ler']) { const f = CD.fotos[n]; CD.fotos[n] = async (...a) => { await new Promise((r) => setTimeout(r, 900)); return f(...a); }; } });
  await trocar('#3ee6f0');
  await expect.poll(async () => Object.keys(await tamanhos(page)).length).toBe(1);
  const primeira = await tamanhos(page);
  await trocar('#ff0000');
  await expect.poll(async () => JSON.stringify(await tamanhos(page)) === JSON.stringify(primeira), { timeout: 9000 }).toBe(false);
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  await expect.poll(() => tamanhos(page), { timeout: 9000 }).toEqual(primeira);
});

test('corrigir: a foto escolhida enquanto a antiga ainda carregava não se perde', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  const janela = page.locator('dialog');
  const abrir = () => feitas(page, 'Lavar a louça').getByRole('button', { name: /^Corrigir a conclusão/ }).click();
  await abrir();
  await janela.locator('#c-arquivo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await foto(page, '#3ee6f0') });
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await expect.poll(async () => Object.keys(await tamanhos(page)).length).toBe(1);
  const primeira = await tamanhos(page);
  const vermelha = await foto(page, '#ff0000');
  await page.evaluate(() => { const f = CD.fotos.ler; CD.fotos.ler = async (...a) => { await new Promise((r) => setTimeout(r, 900)); return f(...a); }; });
  await abrir();
  const campo = await janela.locator('#c-arquivo').elementHandle(); // o seletor de fotos do celular abre a partir deste campo
  await expect(janela.locator('#c-foto img')).toBeVisible(); // e a foto antiga aparece com ele ainda aberto
  await campo.setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: vermelha });
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await expect(aviso(page)).toContainText('Lavar a louça: feito por');
  await expect.poll(async () => JSON.stringify(await tamanhos(page)) === JSON.stringify(primeira), { timeout: 9000 }).toBe(false);
});

test('corrigir: quem fez, dia e foto, com desfazer', async ({ page }) => {
  test.slow(); // comprime duas fotos
  await comHistoria(page);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  const abrir = () => feitas(page, 'Lavar a louça').getByRole('button', { name: /^Corrigir a conclusão/ }).click();
  const janela = page.locator('dialog');
  await abrir();
  await janela.locator('#c-arquivo').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: await foto(page, '#3ee6f0') });
  await expect(janela.getByRole('img', { name: 'Foto de Lavar a louça' })).toBeVisible();
  await acessivel(page);
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await expect.poll(async () => Object.keys(await tamanhos(page)).length).toBe(1);
  const primeira = await tamanhos(page);
  await abrir();
  await janela.locator('#c-arquivo').setInputFiles({ name: 'b.png', mimeType: 'image/png', buffer: await foto(page, '#ff0000') });
  await expect(janela.locator('#c-foto img')).toBeVisible();
  for (const [nome, sim] of [['Patrick', false], ['Lara', true]]) await janela.getByLabel(nome).setChecked(sim);
  await janela.getByLabel('Hora').fill('23:50');
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await expect(aviso(page)).toContainText('que já passaram');
  await janela.getByLabel('Dia').fill('2027-01-05');
  await janela.getByLabel('Hora').fill('20:15');
  const antes = await estado(page);
  await janela.getByRole('button', { name: 'Salvar' }).click();
  await expect(aviso(page)).toContainText('Lavar a louça: feito por Lara, ontem às 20:15');
  await expect.poll(async () => JSON.stringify(await tamanhos(page)) === JSON.stringify(primeira)).toBe(false);
  const h = (await estado(page)).historico.find((x) => x.passos);
  expect([h.por, h.data, h.hora]).toEqual([['p2'], '2027-01-05', '20:15']);
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  expect((await estado(page)).historico).toEqual(antes.historico);
  await expect.poll(() => tamanhos(page)).toEqual(primeira);
  await page.setViewportSize({ width: 320, height: 640 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
