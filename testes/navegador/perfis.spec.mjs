import { fileURLToPath } from 'node:url';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const aparelho = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('casa-em-dia:aparelho')));
const tema = (page) => page.locator('html').getAttribute('data-tema');
const entrar = async (page, nome) => { await page.locator('#perfil').click(); await page.locator('dialog .perfil', { hasText: nome }).click(); };

test('o aparelho pergunta uma vez, lembra o perfil e mostra só o que é dele', async ({ page }) => {
  await comHistoria(page);
  await page.evaluate(() => localStorage.removeItem('casa-em-dia:aparelho'));
  await page.reload();
  await expect(page.locator('h1')).toHaveText('Quem está usando?');
  await page.locator('.perfil', { hasText: 'Lara' }).click();
  await page.reload();
  await expect(page.locator('.heroi h1')).toContainText('ocê');
  const e = await estado(page);
  const deQuem = (nome) => e.tarefas.find((t) => t.nome === nome).proxima.resp;
  for (const nome of await page.locator('.so-eu .t-nome').allTextContents()) expect(deQuem(nome)).toContain('p2');
  await expect(page.locator('.da-casa .t-nome').first()).toBeHidden();
  await page.locator('.da-casa summary').click();
  for (const nome of await page.locator('.da-casa .t-nome').allTextContents()) expect(deQuem(nome)).toEqual(['p1']);
  await page.getByRole('button', { name: 'Casa toda' }).click();
  await expect(page.locator('.pessoas .painel')).toHaveCount(2);
  await ir(page, 'historico');
  await page.getByRole('button', { name: 'Minhas' }).click();
  await expect(page.locator('.legenda li')).toHaveCount(1);
  await expect(page.locator('.legenda')).toHaveText('Lara');
  await ir(page, 'semana');
  await expect(page.getByRole('button', { name: 'Minhas' })).toHaveAttribute('aria-pressed', 'true');
});

test('tema e letra são de cada perfil e um não muda o do outro', async ({ page }) => {
  await comHistoria(page);
  await page.locator('#tema').click();
  expect(await tema(page)).toBe('claro');
  await entrar(page, 'Lara');
  expect(await tema(page)).toBe('escuro');
  await ir(page, 'ajustes');
  await page.getByLabel('Muito grande').check();
  await expect(page.locator('html')).toHaveAttribute('data-fonte', 'enorme');
  await entrar(page, 'Patrick');
  expect(await tema(page)).toBe('claro');
  await expect(page.locator('html')).toHaveAttribute('data-fonte', 'normal');
  await page.reload();
  expect(await tema(page)).toBe('claro');
  await ir(page, 'ajustes');
  await page.getByLabel('Por horário').check(); // são 19h10
  expect(await tema(page)).toBe('escuro');
  await page.getByLabel('Escuro a partir das').fill('20:00');
  await page.getByLabel('Escuro a partir das').blur();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
});

test('foto do perfil: recorta, comprime, aparece no topo e sai quando a pessoa quer', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'ajustes');
  await page.locator('#foto-perfil').setInputFiles(fileURLToPath(new URL('../../icones/compartilhar.png', import.meta.url)));
  await page.locator('#recorte').press('ArrowRight');
  await page.getByLabel('Aproximar').fill('2');
  await page.getByRole('button', { name: 'Usar esta foto' }).click();
  const { foto } = (await estado(page)).pessoas[0];
  expect(foto).toMatch(/^data:image\/jpeg;base64,/);
  expect(foto.length).toBeLessThan(60000);
  await expect(page.locator('#perfil .com-foto')).toHaveCSS('background-image', /data:image\/jpeg/);
  await page.reload();
  await expect(page.locator('#perfil .com-foto')).toHaveCSS('background-image', /data:image\/jpeg/);
  await page.getByRole('button', { name: 'Remover foto' }).click();
  await expect(page.locator('#perfil .avatar')).toHaveText('P');
});

test('avatar ilustrado: escolhe, aparece no topo e nas tarefas, e dá para desfazer', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: 'Escolher avatar' }).click();
  await expect(page.locator('.galeria label')).toHaveCount(17);
  await page.getByLabel('Gato').check();
  await page.getByRole('button', { name: 'Usar este' }).click();
  expect((await estado(page)).pessoas[0].avatar).toBe('gato');
  await page.reload();
  await expect(page.locator('#perfil .ilustrado svg')).toBeVisible();
  await ir(page, 'hoje');
  await expect(page.locator('.pessoa .ilustrado')).toHaveCount(1);
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: 'Escolher avatar' }).click();
  await page.getByLabel('Só a inicial').check();
  await page.getByRole('button', { name: 'Usar este' }).click();
  await expect(page.locator('#perfil .avatar')).toHaveText('P');
  await page.locator('#desfazer').click();
  await expect(page.locator('#perfil .ilustrado')).toBeVisible();
});

test('PIN: pede só na troca, recusa o errado e tem saída para quem esqueceu', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: 'Criar PIN' }).click();
  await expect(page.locator('dialog')).toContainText('não é segurança de verdade');
  await page.getByLabel('Quatro números').fill('2580');
  await page.getByRole('button', { name: 'Salvar' }).click();
  expect(JSON.stringify(await estado(page))).not.toContain('2580');
  await entrar(page, 'Lara');
  await entrar(page, 'Patrick');
  await page.getByLabel('PIN de 4 números').fill('1111');
  await page.getByRole('button', { name: 'Entrar' }).click();
  expect((await aparelho(page)).perfil).toBe('p2');
  await page.getByLabel('PIN de 4 números').fill('2580');
  await page.getByRole('button', { name: 'Entrar' }).click();
  expect((await aparelho(page)).perfil).toBe('p1');
  await entrar(page, 'Lara');
  await entrar(page, 'Patrick');
  await page.getByRole('button', { name: 'Esqueci' }).click();
  await page.getByRole('button', { name: 'Tirar e entrar' }).click();
  await expect.poll(async () => (await aparelho(page)).perfil).toBe('p1');
});

test('visitar a 1.0.0 e voltar: usa uma cópia, e nada do quadro se perde', async ({ page }) => {
  await comHistoria(page);
  await page.evaluate(() => CD.app.mudarPrefs({ contraste: true })); // algo que a 1.0.0 não conhece
  const antes = await page.evaluate(() => ({ ...localStorage }));
  await page.locator('#versao').click();
  await expect(page.locator('.versoes > li').first()).toContainText('Você está aqui');
  await page.getByRole('button', { name: 'Visitar a 1.0.0' }).click();
  await page.getByRole('button', { name: 'Visitar', exact: true }).click();
  await expect(page.locator('#faixa-visita')).toContainText('Visitando a 1.0.0');
  await expect(page.locator('#versao')).toHaveCount(0);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await expect(page.locator('.feitas')).toContainText('Lavar a louça');
  await page.reload();
  await expect(page.locator('.feitas'), 'a visita continua depois de recarregar').toContainText('Lavar a louça');
  expect(await page.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, Object.getOwnPropertyDescriptor(localStorage, k).value])))).toEqual(antes);
  await page.getByRole('button', { name: 'Voltar para a atual' }).click();
  await expect(page.locator('#versao')).toBeVisible();
  expect(await page.evaluate(() => ({ ...localStorage }))).toEqual(antes);
  await expect(page.getByRole('button', { name: 'Feito: Lavar a louça' })).toBeVisible();
});
