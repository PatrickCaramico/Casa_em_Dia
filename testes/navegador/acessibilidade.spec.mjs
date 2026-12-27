import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, comHistoria, ir } from './comum.mjs';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const TELAS = ['hoje', 'semana', 'tarefas', 'manutencao', 'mercado', 'quadro', 'projetos', 'historico', 'ajustes'];

async function conferir(page, onde) {
  await page.evaluate(axe);
  const v = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((x) => `${x.id}: ${x.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)));
  expect(v, onde).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${onde} não rola para o lado`).toBeLessThanOrEqual(0);
}
for (const tema of ['escuro', 'claro']) {
  for (const [parte, telas] of [['1', TELAS.slice(0, 5)], ['2', TELAS.slice(5)]]) test(`axe em todas as telas, parte ${parte}, tema ${tema}`, async ({ page }) => {
    await page.goto('./');
    if (tema === 'claro') await page.locator('#tema').click();
    await conferir(page, 'boas-vindas');
    await page.getByLabel('Família').check();
    await conferir(page, 'boas-vindas, família');
    await comHistoria(page);
    await page.evaluate((t) => CD.loja.ajustar((e) => { e.config.tema = t; }), tema);
    await page.evaluate(() => CD.loja.noAparelho({ perfil: '' }));
    await conferir(page, 'quem está usando');
    await page.locator('.perfil').first().click();
    await page.locator('.da-casa summary').click();
    await conferir(page, 'hoje, visão pessoal');
    await page.evaluate(() => { CD.app.mudarPrefs({ contraste: true, fonte: 'enorme' }); });
    for (const t of ['hoje', 'ajustes']) { await ir(page, t); await conferir(page, `${t} em alto contraste e letra enorme`); }
    await page.evaluate(() => { CD.app.mudarPrefs({ contraste: false, fonte: 'normal' }); CD.loja.noAparelho({ visao: 'casa' }); });
    for (const t of telas) { await ir(page, t); await conferir(page, t); }
  });
  test(`axe nas concluídas de hoje, tema ${tema}`, async ({ page }) => {
    await comHistoria(page);
    await page.evaluate((t) => CD.loja.ajustar((e) => { e.config.tema = t; }), tema);
    await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
    await expect(page.locator('.f-nome')).toHaveCount(1);
    await conferir(page, 'concluídas');
  });
  test(`axe nas janelas, tema ${tema}`, async ({ page }) => {
    await comHistoria(page);
    await page.evaluate((t) => CD.loja.ajustar((e) => { e.config.tema = t; }), tema);
    const janelas = [['opcoes', '.t-nome'], ['rapido', '[data-acao="rapido"]'], ['mutirao', '[data-acao="mutirao"]'], ['compartilhar', '[data-acao="compartilhar"]'], ['excecao', '.modo'], ['perfis', '#perfil'], ['versoes', '#versao'], ['busca', '#buscar'], ['saida', '[data-acao="saida"]']];
    for (const [nome, alvo] of janelas) { await page.locator(alvo).first().click(); await conferir(page, nome); await page.keyboard.press('Escape'); }
    await ir(page, 'ajustes');
    for (const nome of ['rotina', 'pessoa', 'calendario']) { await page.locator(`[data-acao="${nome}"]`).first().click(); await conferir(page, nome); await page.keyboard.press('Escape'); }
    await ir(page, 'tarefas');
    await page.locator('[data-acao="nova"]').click();
    await conferir(page, 'nova tarefa');
  });
}
test('cabe em uma tela de 320 px', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await comHistoria(page);
  for (const t of TELAS) { await ir(page, t); expect(await page.evaluate(() => document.documentElement.scrollWidth), t).toBeLessThanOrEqual(320); }
});
