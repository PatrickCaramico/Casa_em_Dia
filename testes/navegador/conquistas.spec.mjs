import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const aviso = (page) => page.locator('#aviso');
/** Uma foto pequena feita na hora, para o seletor de arquivos. */
const foto = async (page) => Buffer.from((await page.evaluate(() => { const c = Object.assign(document.createElement('canvas'), { width: 60, height: 40 }); const g = c.getContext('2d'); g.fillStyle = '#3ee6f0'; g.fillRect(0, 0, 60, 40); return c.toDataURL('image/png'); })).split(',')[1], 'base64');
const chaves = (page) => page.evaluate(() => CD.fotos.chaves());

test('foto: oferecida ao concluir, vista, removida e nunca obrigatória', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'tarefas');
  await page.locator('.cadastro .t-corpo', { hasText: 'Lavar a louça' }).click();
  await page.getByLabel(/Oferecer uma foto/).check();
  await page.locator('dialog button[type="submit"]').click();
  await ir(page, 'hoje');
  const antes = (await estado(page)).historico.length;
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  expect((await estado(page)).historico).toHaveLength(antes + 1);
  const [seletor] = await Promise.all([page.waitForEvent('filechooser'), aviso(page).getByRole('button', { name: 'Juntar foto' }).click()]);
  await seletor.setFiles({ name: 'pia.png', mimeType: 'image/png', buffer: await foto(page) });
  await expect(aviso(page)).toContainText('Foto guardada neste aparelho');
  await page.locator('.feitas').getByRole('button', { name: 'Ver a foto de Lavar a louça' }).click();
  await expect.poll(() => page.locator('.prova-foto').evaluate((i) => i.naturalWidth)).toBe(60);
  await page.getByRole('button', { name: 'Remover' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Remover' }).click();
  await expect(page.locator('.feitas').getByRole('button', { name: 'Juntar foto a Lavar a louça' })).toBeVisible();
  expect(await chaves(page)).toEqual([]);
});

test('fotos de tarefas com mais de 90 dias somem ao abrir; as de projeto ficam', async ({ page }) => {
  await comHistoria(page, 0);
  const png = [...await foto(page)];
  await page.evaluate(async (b) => {
    const f = new Blob([new Uint8Array(b)], { type: 'image/png' });
    await CD.fotos.guardar('f-abc-2026-09-01', 'prova', f);
    await CD.fotos.guardar('f-abc-2027-01-02', 'prova', f);
    await CD.fotos.guardar('projeto-2020-01-01', 'antes', f);
  }, png);
  await page.reload();
  await expect.poll(() => chaves(page)).toEqual(['f-abc-2027-01-02:prova', 'projeto-2020-01-01:antes']);
});

test('conquistas: a casa mostra, o aviso some depois de visto e o Histórico conta', async ({ page }) => {
  await comHistoria(page, 0);
  await page.evaluate(() => CD.loja.ajustar((e, op) => {
    const D = CD.datas;
    e.tarefas = []; e.historico = [];
    const inicio = D.somar(D.segunda(op.hoje), -28);
    const t = CD.acoes.salvar(e, { nome: 'Louça', quem: 'p1', freq: { tipo: 'diaria' }, minutos: 10 }, { hoje: inicio, agora: 0 });
    for (let k = 0; D.somar(inicio, k) < op.hoje; k++) CD.acoes.concluir(e, t.id, { hoje: D.somar(inicio, k), agora: 1200, por: ['p1'] });
  }));
  const novo = page.getByRole('complementary', { name: 'Novidade na casa' });
  await expect(novo).toContainText('4 semanas em dia, e a casa ganhou flores no jardim, um gato na porta e uma árvore');
  await expect(page.locator('.heroi .e-gato, .heroi .e-copa, .heroi .e-guirlanda')).toHaveCount(3);
  await novo.getByRole('button', { name: 'Dispensar novidade' }).click();
  await page.reload();
  await expect(page.locator('.heroi')).toBeVisible();
  await expect(novo).toHaveCount(0);
  await ir(page, 'historico');
  await expect(page.getByRole('region', { name: 'A casa de vocês' })).toContainText('Mais 2 semanas em dia trazem um banco para descansar');
});
