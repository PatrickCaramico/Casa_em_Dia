import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { test, expect, comHistoria, ir, estado } from './comum.mjs';
const axe = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const acessivel = async (page) => { await page.evaluate(axe); expect(await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => `${v.id}: ${v.nodes[0].html}`)))).toEqual([]); };
const [ONTEM, HOJE, AMANHA, SEXTA, SABADO] = ['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09'];
const cartao = (page, data) => page.locator(`.dia[data-dia="${data}"]`);
const abrir = (page, data) => cartao(page, data).locator('.abrir-dia').click();
const painel = (page) => page.locator('.painel-dia');
const janela = (page) => page.locator('dialog.janela');
const aviso = (page) => page.locator('#aviso');
const vez = async (page, nome) => (await estado(page)).tarefas.find((t) => t.nome === nome).proxima;
/** Casa com poucas tarefas, todas livres, para saber exatamente o que há em cada dia. */
async function comTarefas(page, lista) {
  await comHistoria(page, 1);
  await page.evaluate((l) => CD.loja.ajustar((e, op) => {
    e.tarefas = []; e.historico = []; e.creditos = [];
    for (const p of e.pessoas) p.rotina = CD.disponibilidade.rotinaModelo('livre');
    for (const { data, resp, janela: j, ...t } of l) {
      const x = CD.acoes.salvar(e, { minutos: 20, comodo: 'geral', freq: { tipo: 'unica', data }, ...t }, op);
      Object.assign(x.proxima, { data, resp: [resp || 'p1'], janela: j || 'noite' });
    }
  }), lista);
  await ir(page, 'semana');
}

test('hoje: concluir, reabrir, adiar e trocar no painel refletem no cartão e em Hoje, sem repetir', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: HOJE }, { nome: 'Forno', data: HOJE }]);
  await abrir(page, HOJE);
  await expect(page).toHaveURL(/#semana\/2027-01-06$/);
  await expect(painel(page).locator('.frase-dia')).toContainText('Hoje tem 2 tarefas, cerca de 40 min: Patrick com 40 min (4 de 8 pontos).');
  await acessivel(page);
  await painel(page).getByRole('button', { name: 'Feito: Pano' }).click();
  await expect(painel(page)).toBeVisible();
  await expect(cartao(page, HOJE).locator('.total-dia')).toHaveText('1 tarefa · 20 min · 1 feita');
  await painel(page).getByRole('button', { name: 'Reabrir Pano' }).click();
  await expect(cartao(page, HOJE).locator('.total-dia')).toHaveText('2 tarefas · 40 min');
  await painel(page).getByRole('button', { name: 'Opções de Pano' }).click();
  await janela(page).getByRole('button', { name: /^Trocar/ }).click();
  await expect(painel(page).locator('.do-dia', { hasText: 'Lara' })).toContainText('Pano');
  await painel(page).getByRole('button', { name: 'Opções de Pano' }).click();
  await janela(page).getByRole('button', { name: 'Amanhã', exact: true }).click();
  await expect(painel(page)).toContainText('Foi para amanhã');
  await expect(cartao(page, AMANHA)).toContainText('Pano');
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click(); // o aviso dá para tocar com o painel aberto
  await expect(cartao(page, HOJE).locator('.total-dia')).toHaveText('2 tarefas · 40 min');
  await painel(page).getByRole('button', { name: 'Feito: Pano' }).click();
  await page.keyboard.press('Escape');
  await ir(page, 'hoje');
  await expect(page.locator('.feitas li', { hasText: 'Pano' })).toHaveCount(1);
  await expect(page.locator('.tarefa', { hasText: 'Pano' })).toHaveCount(0);
});

test('dia futuro: não conclui, e adianta para hoje', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }]);
  await abrir(page, SEXTA);
  await expect(painel(page).locator('.feito')).toHaveCount(0);
  await painel(page).getByRole('button', { name: 'Pano', exact: true }).focus();
  await page.keyboard.press('c');
  expect((await estado(page)).historico).toEqual([]);
  await page.keyboard.press('Enter');
  await expect(janela(page)).not.toContainText('Feito por');
  await acessivel(page);
  await janela(page).getByRole('button', { name: /^Adiantar para hoje/ }).click();
  await expect(aviso(page)).toContainText('Pano fica para hoje, com Patrick.');
  await expect(painel(page)).toContainText('Dia livre');
  expect((await vez(page, 'Pano')).data).toBe(HOJE);
});

test('dia livre, dia passado e semana passada só para ver', async ({ page }) => {
  await comHistoria(page);
  await ir(page, 'semana');
  await page.getByRole('button', { name: 'Semana anterior' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana passada');
  // O que foi feito é só para ver; só o que ainda está em aberto aceita ações.
  await expect(page.locator('.dia button.item-dia').filter({ hasNotText: 'de outro dia' })).toHaveCount(0);
  await expect(page.locator('.dia span.item-dia').first()).toBeVisible();
  await acessivel(page);
  await abrir(page, ONTEM);
  await expect(painel(page)).toContainText('O que já passou é só para ver');
  await expect(painel(page).locator('.feitas li').first()).toBeVisible();
  await expect(painel(page).getByRole('button', { name: /Reabrir|Corrigir|Nova tarefa/ })).toHaveCount(0);
  await acessivel(page);
  await painel(page).getByRole('link', { name: 'Histórico' }).click();
  await expect(painel(page)).toHaveCount(0);
  await expect(page.locator('#tela')).toHaveAttribute('data-tela', 'historico');
  await page.goBack();
  await expect(painel(page)).toBeVisible(); // o endereço ainda guarda o dia
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Voltar para esta semana' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana');
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }]);
  await expect(cartao(page, SABADO).getByText('Dia livre')).toBeAttached();
  await abrir(page, SABADO);
  await expect(painel(page).locator('.frase-dia')).toHaveText('Sábado está livre.');
});

test('Minhas ou Casa toda vale no cartão, e no painel não muda a Semana', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }, { nome: 'Forno', data: SEXTA, resp: 'p2' }]);
  await page.locator('#tela').getByRole('button', { name: 'Minhas' }).click();
  await expect(cartao(page, SEXTA).locator('.total-dia')).toHaveText('1 tarefa · 20 min');
  await abrir(page, SEXTA);
  await expect(painel(page).locator('.t-nome')).toHaveText(['Pano']);
  await painel(page).getByRole('button', { name: 'Casa toda' }).click();
  await expect(painel(page).locator('.t-nome')).toHaveText(['Pano', 'Forno']);
  await expect(painel(page).getByRole('button', { name: 'Casa toda' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(cartao(page, SEXTA).locator('.total-dia')).toHaveText('1 tarefa · 20 min');
  expect(await page.evaluate(() => CD.loja.aparelho.visao)).toBe('minhas');
});

test('dia cheio: o cartão diz quantas faltam, e o painel lista todas', async ({ page }) => {
  await comTarefas(page, Array.from({ length: 7 }, (_, k) => ({ nome: `Tarefa ${k + 1}`, data: SABADO, minutos: 5 })));
  await expect(cartao(page, SABADO).locator('li')).toHaveCount(4);
  await expect(cartao(page, SABADO).locator('.total-dia')).toHaveText('7 tarefas · 35 min');
  await cartao(page, SABADO).getByRole('button', { name: /^\+3 tarefas/ }).click();
  await expect(painel(page).locator('.tarefa')).toHaveCount(7);
  await painel(page).getByRole('button', { name: 'Fechar o dia' }).click();
  await expect(cartao(page, SABADO).locator('.abrir-dia')).toBeFocused();
});

test('casa nova: a barra não afirma equilíbrio', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: HOJE, minutos: 90 }]);
  await page.evaluate(() => CD.loja.ajustar((e, op) => { CD.acoes.concluir(e, e.tarefas[0].id, { ...op, por: ['p1'] }); }));
  await expect(page.locator('.equilibrio')).toContainText('Ainda juntando as primeiras semanas');
  await expect(page.locator('.equilibrio')).not.toContainText(/Tudo dentro|%/);
  await expect(page.locator('.divisao.comeco')).toBeVisible();
});

test('teclado: setas entre os dias, Enter e Espaço abrem, Esc fecha e o foco volta; o voltar também fecha', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }]);
  await cartao(page, HOJE).locator('.abrir-dia').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(cartao(page, SEXTA).locator('.abrir-dia')).toBeFocused();
  for (const tecla of ['Enter', 'Space']) {
    await page.keyboard.press(tecla);
    await expect(painel(page).getByRole('heading', { name: 'Sexta, 8 de janeiro' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(painel(page)).toHaveCount(0);
    await expect(page).toHaveURL(/#semana$/);
    await expect(cartao(page, SEXTA).locator('.abrir-dia')).toBeFocused();
  }
  await page.keyboard.press('Enter');
  await expect(painel(page)).toBeVisible();
  await page.goBack();
  await expect(painel(page)).toHaveCount(0);
  await page.goForward();
  await expect(painel(page)).toBeVisible();
  await page.reload();
  await expect(painel(page).getByRole('heading', { name: 'Sexta, 8 de janeiro' })).toBeVisible();
  await page.evaluate(() => { location.hash = 'semana/2031-01-01'; });
  await expect(painel(page)).toHaveCount(0);
  await expect(aviso(page)).toContainText('fora do que a Semana mostra');
  await expect(page).toHaveURL(/#semana$/);
});

test('o painel abre no próprio toque: um Esc logo em seguida fecha, e ele não reaparece', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }]);
  const abertos = await page.evaluate((d) => {
    document.querySelector(`.dia[data-dia="${d}"] .abrir-dia`).click();
    const n = document.querySelectorAll('.painel-dia[open]').length;
    if (n) document.querySelector('.painel-dia [data-sair]').click();
    return n;
  }, SEXTA);
  expect(abertos).toBe(1);
  await expect(page).toHaveURL(/#semana$/);
  await expect(painel(page)).toHaveCount(0);
  await abrir(page, SEXTA);
  await expect(painel(page)).toBeVisible();
});

test('arrastar entre dias, no computador, com desfazer', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no celular é "Mover para outro dia"');
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }]);
  await cartao(page, SEXTA).locator('[data-mover]').dragTo(cartao(page, SABADO));
  await expect(aviso(page)).toContainText('Pano fica para sábado, com Patrick.');
  await expect(cartao(page, SABADO)).toContainText('Pano');
  await expect(cartao(page, SEXTA)).not.toContainText('Pano');
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  expect((await vez(page, 'Pano')).data).toBe(SEXTA);
});

test('mover para um dia fora: avisa, sugere e desfaz', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA }]);
  await page.evaluate((d) => CD.loja.ajustar((e, op) => { CD.rotina.definir(e, { pessoa: 'p1', data: d, tipo: 'viagem' }, op); }), SABADO);
  await abrir(page, SEXTA);
  await painel(page).getByRole('button', { name: 'Opções de Pano' }).click();
  await janela(page).getByRole('button', { name: /^Mover para outro dia/ }).click();
  await expect(janela(page).getByRole('button', { name: /^Sáb, 9/ })).toContainText('Patrick está fora nesse dia');
  await acessivel(page);
  await janela(page).getByRole('button', { name: /^Sáb, 9/ }).click();
  await expect(janela(page)).toContainText('Patrick está fora nesse dia. O que prefere?');
  await expect(janela(page).getByRole('button', { name: /^Deixar para domingo/ })).toBeVisible();
  await expect(janela(page).getByRole('button', { name: 'Mover mesmo assim' })).toHaveCount(0);
  await janela(page).getByRole('button', { name: /^Passar para a Lara/ }).click();
  await expect(aviso(page)).toContainText('Pano fica para sábado, com Lara.');
  expect(await vez(page, 'Pano')).toMatchObject({ data: SABADO, resp: ['p2'], fixo: true });
  await aviso(page).getByRole('button', { name: 'Desfazer' }).click();
  expect(await vez(page, 'Pano')).toMatchObject({ data: SEXTA, resp: ['p1'] });
});

test('nova tarefa no dia, rotina do dia, feriado, aniversário e compartilhar', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SABADO }]);
  await page.evaluate(() => CD.loja.ajustar((e) => { e.pessoas[1].aniversario = '01-09'; }));
  await expect(cartao(page, SABADO)).toContainText('Aniversário da Lara');
  await abrir(page, SABADO);
  await expect(painel(page).getByRole('button', { name: 'Marcar folga' })).toBeVisible();
  await painel(page).getByRole('button', { name: 'Nova tarefa' }).click();
  await janela(page).getByLabel('Nome').fill('Bolo');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(painel(page)).toContainText('Bolo');
  expect(await vez(page, 'Bolo')).toMatchObject({ data: SABADO, vence: SABADO });
  await painel(page).getByRole('button', { name: 'Nova tarefa' }).click();
  await janela(page).getByLabel('Nome').fill('Flores');
  await janela(page).getByLabel('Frequência').selectOption('Toda semana');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  expect(await vez(page, 'Flores')).toMatchObject({ data: SABADO, vence: SABADO });
  await painel(page).getByRole('button', { name: 'Mudar a rotina' }).click();
  await janela(page).getByLabel('Chega às').fill('20:00');
  await janela(page).getByRole('button', { name: 'Salvar' }).click();
  await expect(painel(page).locator('.rotinas-dia')).toContainText('Patrick fora de casa, das 08:00 às 20:00');
  await painel(page).getByRole('button', { name: 'Compartilhar' }).click();
  await expect(janela(page).getByLabel('Mensagem, pode editar')).toHaveValue(/\*Casa em Dia: sáb, 9\/01\*[\s\S]*• Bolo/);
  await page.evaluate(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }); }); // a janela de compartilhar é do sistema: aqui, o arquivo
  const [imagem] = await Promise.all([page.waitForEvent('download'), janela(page).getByRole('button', { name: 'Imagem' }).click()]);
  expect(imagem.suggestedFilename()).toBe('dia-da-casa-2027-01-09.png');
});

test('sugestão da semana em um toque, semana que vem, e nada corta em 320 px', async ({ page }) => {
  await comTarefas(page, [{ nome: 'Pano', data: SEXTA, minutos: 40, janela: 'tarde' }, { nome: 'Forno', data: SEXTA, minutos: 40 }]);
  await expect(page.locator('.resumo-semana')).toContainText('Sexta está pesada para o Patrick');
  await page.getByRole('button', { name: 'Passar para a Lara' }).click();
  await expect(page.locator('.resumo-semana')).not.toContainText('pesada');
  expect([(await vez(page, 'Pano')).resp[0], (await vez(page, 'Forno')).resp[0]].sort()).toEqual(['p1', 'p2']);
  await page.setViewportSize({ width: 320, height: 640 });
  const cabe = () => page.evaluate(() => [document.documentElement, ...document.querySelectorAll('.painel-dia .miolo')].every((x) => x.scrollWidth <= x.clientWidth));
  expect(await cabe()).toBe(true);
  await abrir(page, SEXTA);
  await expect(painel(page)).toBeVisible();
  expect(await cabe()).toBe(true);
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Próxima semana' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Semana que vem');
  await expect(page.locator('.dia')).toHaveCount(7);
});
