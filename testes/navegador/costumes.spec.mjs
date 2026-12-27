import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const aviso = (page) => page.locator('#aviso');

/** Arrasta uma tarefa com o dedo. O navegador dos testes não tem gesto de arrastar, então os eventos são montados aqui. */
const arrastar = (page, nome, dx, dy = 0) => page.locator('.tarefa', { hasText: nome }).first().evaluate((li, [x, y]) => {
  li.scrollIntoView({ block: 'center' });
  const r = li.getBoundingClientRect();
  const [x0, y0] = [r.left + r.width / 2, r.top + 12];
  const ev = (tipo, k) => li.dispatchEvent(new PointerEvent(tipo, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 7, pointerType: 'touch', clientX: x0 + x * k, clientY: y0 + y * k }));
  ev('pointerdown', 0);
  for (const k of [0.2, 0.5, 0.8, 1]) ev('pointermove', k);
  ev('pointerup', 1);
}, [dx, dy]);

test('arrastar: direita conclui, esquerda adia, pouco ou para baixo não faz nada', async ({ page }) => {
  await comHistoria(page);
  const antes = (await estado(page)).historico.length;
  await arrastar(page, 'Lavar a louça', 50);
  await arrastar(page, 'Lavar a louça', 30, 200);
  expect((await estado(page)).historico).toHaveLength(antes);
  await expect(page.locator('.puxando')).toHaveCount(0);
  await arrastar(page, 'Lavar a louça', 140);
  await expect(aviso(page)).toContainText('Lavar a louça: feito por');
  expect((await estado(page)).historico).toHaveLength(antes + 1);
  await arrastar(page, 'Cuidar das plantas', -140);
  await expect(aviso(page)).toContainText('Cuidar das plantas fica para amanhã');
});

test('teclado: setas andam, C conclui, A adia', async ({ page, isMobile }) => {
  test.skip(isMobile, 'atalhos são do teclado');
  await comHistoria(page);
  await page.locator('.tarefa .t-nome').first().focus();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('.tarefa .t-nome').nth(1)).toBeFocused();
  await page.keyboard.press('ArrowUp');
  const nome = await page.locator('.tarefa .t-nome').first().textContent();
  await page.keyboard.press('a');
  await expect(aviso(page)).toContainText(`${nome} fica para amanhã`);
  const antes = (await estado(page)).historico.length;
  await page.locator('.tarefa .t-nome').first().focus();
  await page.keyboard.press('c');
  await expect.poll(async () => (await estado(page)).historico.length).toBe(antes + 1);
});

test('busca: abre com Ctrl+K, acha sem acento e leva até lá', async ({ page }) => {
  await comHistoria(page);
  await page.keyboard.press('Control+k');
  await page.locator('#busca-termo').fill('louca');
  await expect(page.locator('.achados button').first()).toContainText('Lavar a louça');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Lavar a louça' })).toBeVisible();
  await page.keyboard.press('Escape');
  await page.locator('#buscar').click();
  await page.locator('#busca-termo').fill('merc');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.locator('#tela')).toHaveAttribute('data-tela', 'mercado');
  await page.locator('#buscar').click();
  await page.locator('#busca-termo').fill('qwerty');
  await expect(page.locator('#busca-r')).toContainText('Nada com esse nome');
});

test('sugestão gentil: aceitar muda o dia, dispensar some de vez', async ({ page }) => {
  await comHistoria(page, 0);
  await page.evaluate(() => {
    const { CD } = globalThis;
    const D = CD.datas;
    CD.loja.ajustar((e, op) => {
      e.tarefas = []; e.historico = []; e.dicas = [];
      const t = CD.acoes.salvar(e, { nome: 'Lavar o quintal', freq: { tipo: 'semanal', dia: 1 }, quem: 'p1', minutos: 20 }, { hoje: D.somar(op.hoje, -30), agora: 0 });
      for (let k = 0; k < 4; k++) CD.acoes.concluir(e, t.id, { hoje: D.somar(t.proxima.vence, 1), agora: 1200, por: ['p1'] });
    });
  });
  const cartao = page.getByRole('complementary', { name: 'Sugestão' });
  await expect(cartao).toContainText('costuma sair na terça');
  await cartao.getByRole('button', { name: 'Não sugerir mais' }).click();
  await expect(cartao).toHaveCount(0);
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  await cartao.getByRole('button', { name: 'Mudar para terça' }).click();
  await expect(aviso(page)).toContainText('Combinado. Lavar o quintal');
  expect((await estado(page)).tarefas[0].freq).toEqual({ tipo: 'semanal', dia: 2 });
  await expect(cartao).toHaveCount(0);
});

test('boas-vindas: família com mais uma criança', async ({ page }) => {
  await page.goto('./');
  await page.locator('[data-nome]').first().fill('Bia');
  await page.getByLabel('Família').check();
  await expect(page.locator('[data-bv]')).toHaveCount(3);
  await expect(page.locator('[data-nome]').first()).toHaveValue('Bia');
  await page.getByRole('button', { name: 'Mais uma criança' }).click();
  await expect(page.locator('[data-bv]')).toHaveCount(4);
  await page.reload();
  await expect(page.getByLabel('Família')).toBeChecked();
  await page.locator('[data-bv]').last().getByRole('button', { name: /^Tirar/ }).click();
  await page.getByRole('button', { name: 'Escolher as tarefas' }).click();
  await expect(page.getByLabel(/Guardar os brinquedos/)).toBeChecked();
  await page.getByRole('button', { name: 'Combinar a divisão' }).click();
  await page.getByRole('button', { name: 'Montar o quadro' }).click();
  await expect(page.locator('.perfil', { hasText: 'Bia' })).toBeVisible();
  const e = await estado(page);
  expect(e.pessoas.map((p) => p.crianca)).toEqual([false, false, true]);
  expect(e.tarefas).toHaveLength(21);
});
test('boas-vindas: quem mora só tem dois passos e abre direto no quadro', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('Moro só').check();
  await expect(page.locator('.bv-topo')).toContainText('passo 1 de 2');
  await page.getByRole('button', { name: 'Escolher as tarefas' }).click();
  await page.getByRole('button', { name: 'Montar o quadro' }).click();
  await expect(page.locator('.heroi h1')).toBeVisible();
  expect((await estado(page)).pessoas).toHaveLength(1);
});
test('do modelo: tarefas de outros tipos de casa', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'tarefas');
  await page.getByRole('button', { name: 'Do modelo' }).click();
  await page.locator('dialog').getByLabel(/Dividir as contas do mês/).check();
  await page.getByRole('button', { name: 'Adicionar marcadas' }).click();
  await expect(page.locator('.cadastro')).toContainText('Dividir as contas do mês');
});
