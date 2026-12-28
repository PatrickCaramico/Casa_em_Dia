/* Atalhos do ícone, casa de exemplo e recuperação do quadro danificado. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const aviso = (page) => page.locator('#aviso');
const acessivel = async (page) => { await page.evaluate(axe); expect(await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)))).toEqual([]); };
/** Tudo o que há guardado neste endereço: armazenamento, sessão, fotos e cópias. */
const guardado = (page) => page.evaluate(async () => {
  const banco = (nome, loja) => new Promise((ok) => { const p = indexedDB.open(nome); p.onsuccess = () => { const b = p.result; if (![...b.objectStoreNames].includes(loja)) { b.close(); return ok([]); } const r = b.transaction(loja).objectStore(loja).getAllKeys(); r.onsuccess = () => { b.close(); ok(r.result); }; }; });
  return { local: { ...localStorage }, sessao: { ...sessionStorage }, fotos: await banco('casa-em-dia-fotos', 'fotos'), copias: await banco('casa-em-dia-copias', 'copias'), bancos: (await indexedDB.databases()).map((b) => b.name).sort() };
});
const faixa = (page) => page.locator('#faixa-exemplo');

/* ---------- Atalhos ---------- */
test('atalhos abrem direto na ação, no perfil lembrado, e recarregar não repete', async ({ page }) => {
  await comHistoria(page);
  await page.evaluate(() => CD.loja.noAparelho({ perfil: 'p2', visao: 'minhas' }));
  await page.goto('about:blank');
  await page.goto('./#rapido');
  await expect(page.locator('dialog h2')).toHaveText('Quanto tempo você tem?');
  await expect(page.locator('dialog [name="min"][value="10"]')).toBeChecked();
  await expect(page.locator('dialog [name="pessoa"][value="p2"]')).toBeChecked();
  expect(new URL(page.url()).hash).toBe('#hoje');
  await page.reload();
  await expect(page.locator('.heroi')).toBeVisible();
  await expect(page.locator('dialog')).toHaveCount(0);
  // Com o app já aberto, o atalho chega como mudança de endereço.
  await page.evaluate(() => { location.hash = 'acabou'; });
  await expect(page.locator('#acabou-nome')).toBeFocused();
  await page.keyboard.type('Café');
  await page.keyboard.press('Enter');
  await expect(aviso(page)).toContainText('Café na lista.');
  expect((await estado(page)).compras.map((c) => c.nome)).toContain('Café');
});
test('atalho num aparelho sem perfil espera a escolha; numa casa nova, não atrapalha', async ({ page }) => {
  await page.goto('./#acabou');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quem divide a casa?');
  await comHistoria(page);
  await page.evaluate(() => localStorage.removeItem('casa-em-dia:aparelho'));
  await page.goto('about:blank');
  await page.goto('./#rapido');
  await page.locator('.perfil', { hasText: 'Lara' }).click();
  await expect(page.locator('dialog h2')).toHaveText('Quanto tempo você tem?');
});
test('atalho e casa de exemplo sem internet', async ({ page, context }) => {
  await comHistoria(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.goto('about:blank');
  await page.goto('./#acabou');
  await expect(page.locator('#acabou-nome')).toBeFocused();
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: 'Ver como funciona' }).click();
  await expect(faixa(page)).toBeVisible();
  await expect(page.locator('.heroi')).toBeVisible();
  await context.setOffline(false);
});

/* ---------- Casa de exemplo ---------- */
test('a casa de exemplo não toca em nada da de verdade, e sair volta para onde a pessoa estava', async ({ page }) => {
  await comHistoria(page);
  await page.evaluate(() => CD.app.mudarPrefs({ tema: 'claro', fonte: 'grande' }));
  await ir(page, 'ajustes');
  await page.waitForTimeout(200);
  const antes = await guardado(page);
  const botao = page.getByRole('button', { name: 'Ver como funciona' });
  await botao.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => Math.round(scrollY));
  await botao.click();
  await expect(faixa(page)).toContainText('Casa de exemplo. Nada aqui é salvo na sua.');
  await expect(page.locator('.pessoa h2')).toHaveText(['Bia', 'Caio']);
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
  await expect(page.locator('html')).toHaveAttribute('data-fonte', 'grande');
  await acessivel(page);
  // Mexe em tudo: conclui, muda preferência, compra, e tenta o que fica de fora.
  await page.locator('.feito').first().click();
  await expect(aviso(page)).toContainText('feito por');
  for (const t of ['semana', 'tarefas', 'manutencao', 'mercado', 'projetos', 'historico', 'ajustes']) { await ir(page, t); await expect(faixa(page)).toBeVisible(); }
  await page.evaluate(() => CD.ui.fecharAviso()); // no celular, a pergunta do tempo cobre parte da tela por 14 segundos
  for (const nome of ['Baixar backup', 'Exportar para o calendário', 'Apagar tudo']) { await page.getByRole('button', { name: nome }).click(); await expect(aviso(page)).toContainText('fica de fora do exemplo'); }
  await page.evaluate(async () => { CD.app.mudarPrefs({ tema: 'escuro' }); await CD.fotos.repor('x', 'feita', new Blob(['x'])); await CD.copias.guardar(CD.loja.estado, '2027-01-06'); });
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await faixa(page).getByRole('button', { name: 'Sair' }).click();
  await expect(faixa(page)).toHaveCount(0);
  await expect(page.locator('#tela')).toHaveAttribute('data-tela', 'ajustes');
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'claro');
  await expect.poll(() => page.evaluate(() => Math.round(scrollY))).toBe(y);
  await page.waitForTimeout(200);
  expect(await guardado(page)).toEqual(antes);
});
test('fechar no meio do exemplo não deixa resíduo', async ({ page, context }) => {
  await comHistoria(page);
  await page.waitForTimeout(200);
  const antes = await guardado(page);
  await page.goto('./?exemplo');
  await expect(faixa(page)).toBeVisible();
  await page.locator('.feito').first().click();
  await page.close();
  const outra = await context.newPage();
  await outra.clock.setFixedTime(new Date('2027-01-06T19:10:00-03:00'));
  await outra.goto('./');
  await expect(outra.locator('.pessoa h2')).toHaveText(['Patrick', 'Lara']);
  const depois = await guardado(outra);
  for (const x of [antes, depois]) { x.local['casa-em-dia'] = JSON.parse(x.local['casa-em-dia']); delete x.local['casa-em-dia'].alteradoEm; }
  expect(depois).toEqual(antes);
});
test('na casa nova: ver o exemplo, voltar com o rascunho, e começar com as tarefas dele sem histórico', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-nome]').first().fill('Ana');
  await page.locator('[data-bv]').first().getByLabel('Horário livre').check();
  await page.getByRole('button', { name: 'Ver como funciona' }).click();
  await faixa(page).getByRole('button', { name: 'Sair' }).click();
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await expect(page.locator('[data-nome]').first()).toHaveValue('Ana');
  await expect(page.locator('[data-bv]').first().getByLabel('Horário livre')).toBeChecked();
  await page.getByRole('button', { name: 'Ver como funciona' }).click();
  await faixa(page).getByRole('button', { name: 'Sair' }).click();
  await acessivel(page);
  await page.getByRole('button', { name: 'Começar com estas tarefas' }).click();
  await page.getByRole('button', { name: 'Escolher as tarefas' }).click();
  await expect(page.getByText('Pôr e tirar a mesa')).toBeVisible();
  await page.getByRole('button', { name: 'Combinar a divisão' }).click();
  await page.getByRole('button', { name: 'Montar o quadro' }).click();
  await expect(page.locator('.perfis')).toBeVisible();
  const e = await estado(page);
  expect(e.tarefas.map((t) => t.nome)).toContain('Planejar as refeições da semana');
  expect([e.historico.length, e.compras.length, e.projetos.length, e.excecoes.length]).toEqual([0, 0, 0, 0]);
  expect(e.pessoas.map((p) => p.nome)).toEqual(['Ana', 'Lara']);
});

/* ---------- Quadro danificado ---------- */
test('quadro danificado: mostra o que houve, não apaga nada e restaura a cópia automática', async ({ page }) => {
  await comHistoria(page);
  await page.getByRole('button', { name: 'Feito: Lavar a louça' }).click();
  await page.evaluate(() => CD.copias.guardar(CD.loja.estado, CD.loja.op().hoje));
  const antes = await estado(page);
  const estragado = await page.evaluate(() => { const s = localStorage.getItem('casa-em-dia').slice(0, -500); localStorage.setItem('casa-em-dia', s); return s; });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('O quadro não abriu');
  await expect(page.locator('#menu')).toBeHidden();
  const copia = page.getByRole('button', { name: /^Restaurar a cópia de hoje, às \d\d:\d\d/ });
  await expect(copia).toContainText(`${antes.tarefas.length} tarefas e ${antes.historico.length} registros`);
  await acessivel(page);
  await page.locator('#tema').click(); // mexer na tela não pode gravar por cima
  expect(await page.evaluate(() => [localStorage.getItem('casa-em-dia'), localStorage.getItem('casa-em-dia:recuperar')])).toEqual([estragado, estragado]);
  const [arquivo] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar o arquivo com defeito' }).click()]);
  expect(readFileSync(await arquivo.path(), 'utf8')).toBe(estragado);
  await copia.click();
  await expect(aviso(page)).toContainText('Quadro restaurado da cópia de hoje');
  const depois = await estado(page);
  for (const x of [antes, depois]) delete x.alteradoEm;
  expect(depois).toEqual(antes);
  expect(await page.evaluate(() => CD.copias.defeito().then((x) => x.texto))).toBe(estragado);
});
test('quadro danificado sem cópia: importa um backup; começar do zero pede um sim e guarda o que havia', async ({ page }) => {
  await comHistoria(page, 10);
  const backup = await page.evaluate(() => CD.modelo.criarBackup(CD.loja.estado, 'x'));
  const danificar = async () => { await page.evaluate(async () => { await CD.copias.apagar(); localStorage.setItem('casa-em-dia', '{"pessoas":['); }); await page.reload(); await expect(page.getByText('Nenhuma cópia neste aparelho.')).toBeVisible(); };
  await danificar();
  await page.locator('#rec-arquivo').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from('{}') });
  await expect(aviso(page)).toContainText('não é um backup');
  await page.locator('#rec-arquivo').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup) });
  await expect(aviso(page)).toContainText('Backup importado');
  await expect(page.locator('.heroi')).toBeVisible();
  await danificar();
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Cancelar' }).click();
  expect(await page.evaluate(() => localStorage.getItem('casa-em-dia'))).toBe('{"pessoas":[');
  await page.getByRole('button', { name: 'Começar do zero' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Começar do zero' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quem divide a casa?');
  expect(await page.evaluate(() => localStorage.getItem('casa-em-dia:recuperar'))).toBe('{"pessoas":[');
});
test('o navegador limpou o quadro, mas há cópia: oferece trazer de volta', async ({ page }) => {
  await comHistoria(page, 10);
  await page.evaluate(async () => { await CD.copias.guardar(CD.loja.estado, CD.loja.op().hoje); localStorage.removeItem('casa-em-dia'); });
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('O quadro sumiu deste navegador');
  await page.getByRole('button', { name: /^Restaurar a cópia/ }).click();
  await expect(page.locator('.heroi')).toBeVisible();
  expect((await estado(page)).tarefas).toHaveLength(16);
});
test('cópias: uma por dia, só as três últimas; apagar tudo leva as cópias junto', async ({ page }) => {
  await comHistoria(page, 5);
  const dias = await page.evaluate(async () => { for (const d of ['2027-01-02', '2027-01-03', '2027-01-04', '2027-01-04', '2027-01-05']) await CD.copias.guardar(CD.loja.estado, d); return (await CD.copias.lista('2027-01-06')).map((x) => x.dia); });
  expect(dias).toEqual(['2027-01-06', '2027-01-05', '2027-01-04']);
  await ir(page, 'ajustes');
  await page.getByRole('button', { name: 'Apagar tudo' }).click();
  await page.locator('dialog').getByRole('button', { name: 'Apagar tudo' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quem divide a casa?');
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Quem divide a casa?');
  expect(await page.evaluate(() => CD.copias.lista('2027-01-06'))).toEqual([]);
});
