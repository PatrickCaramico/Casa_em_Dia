/* Dois celulares na mesma casa. A nuvem é um Postgres de teste com o SQL do repositório; o endereço do Supabase é interceptado. */
import { test as base, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { abrirNuvem } from '../nuvem-de-teste.mjs';
import { QUARTA, viverNaPagina, ir, estado } from './comum.mjs';

const AXE = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const test = base.extend({
  nuvem: [async ({}, usar) => { const n = await abrirNuvem(); await usar(n); await n.db.close(); }, { scope: 'worker', timeout: 60000 }],
  celular: async ({ browser, nuvem, baseURL, contextOptions, viewport }, usar) => {
    const abertos = [];
    await usar(async () => {
      const c = await browser.newContext({ baseURL, viewport, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block', acceptDownloads: true, ...contextOptions });
      await c.grantPermissions(['clipboard-read', 'clipboard-write']);
      const x = { rede: true, erros: [], enviados: [] };
      await c.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "globalThis.CD_NUVEM = { url: 'https://teste.supabase.co', chave: 'sb_publishable_teste' };" }));
      await c.route('https://teste.supabase.co/**', async (r) => {
        if (!x.rede) return r.abort('internetdisconnected');
        x.enviados.push(r.request().postData());
        const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
        if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers });
        try { return await r.fulfill({ json: await nuvem.pedir(new URL(r.request().url()).pathname.split('/').pop(), JSON.parse(r.request().postData())), headers }); } catch (e) { return r.fulfill({ status: 400, json: { message: e.message }, headers }); }
      });
      const p = await c.newPage();
      p.on('pageerror', (e) => x.erros.push(String(e)));
      await p.clock.setFixedTime(new Date(QUARTA));
      abertos.push([c, x]);
      return Object.assign(x, { p, agora: () => p.evaluate(() => CD.nuvem.sincronizar()) });
    });
    for (const [c, x] of abertos) { expect(x.erros).toEqual([]); await c.close(); }
  }
});
async function criarCasa(a) {
  await a.p.goto('./');
  await a.p.evaluate(viverNaPagina, 20);
  await a.p.reload();
  await ir(a.p, 'ajustes');
  await a.p.getByRole('button', { name: 'Criar a casa' }).click();
  await expect(a.p.locator('.convite svg')).toBeVisible();
  await a.p.getByRole('button', { name: 'Copiar o link' }).click();
  return a.p.evaluate(() => navigator.clipboard.readText());
}
const feito = (x, nome) => x.p.getByRole('button', { name: `Feito: ${nome}` });

test('criar, convidar, entrar e ver a conclusão do outro, até a que foi feita sem internet', async ({ celular }) => {
  const a = await celular();
  await a.p.goto('./');
  expect(a.enviados, 'desligada por padrão').toEqual([]);
  const link = await criarCasa(a);
  expect(link).toMatch(/#casa=[A-Z0-9]{20}$/);
  expect(a.enviados.join('')).not.toMatch(/Louça|Patrick/i);
  await a.p.evaluate(AXE);
  expect(await a.p.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }).then((r) => r.violations.map((v) => v.id)))).toEqual([]);
  await a.p.keyboard.press('Escape');

  const b = await celular();
  await b.p.goto(link);
  await expect(b.p.locator('dialog')).toContainText('Patrick e Lara, 16 tarefas');
  expect(b.p.url(), 'o código some do endereço').not.toContain('casa=');
  await b.p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await b.p.locator('.perfil', { hasText: 'Lara' }).click();
  await b.p.getByRole('button', { name: 'Casa toda' }).click();

  a.rede = false;
  await ir(a.p, 'hoje');
  await feito(a, 'Lavar a louça').click();
  await a.agora();
  await a.p.reload();
  await ir(a.p, 'ajustes');
  await expect(a.p.locator('#casa-situacao')).toContainText('Sem internet');
  await expect(a.p.locator('#casa-situacao')).toContainText('para ir');
  await b.agora();
  await expect(feito(b, 'Lavar a louça')).toBeVisible();
  a.rede = true;
  await a.agora();
  await b.agora();
  await expect(feito(b, 'Lavar a louça')).toHaveCount(0);
  await expect(b.p.locator('.feitas')).toContainText('Lavar a louça');
  const ids = async (x) => (await estado(x.p)).historico.map((h) => h.id).sort();
  expect(await ids(b)).toEqual(await ids(a));
  expect(await b.p.evaluate(() => CD.loja.aparelho.perfil), 'cada aparelho com o seu perfil').toBe('p2');
  expect(await a.p.evaluate(() => CD.loja.aparelho.perfil)).toBe('p1');
});

test('entrar com um quadro já montado guarda a cópia; sair e apagar da nuvem não mexem no quadro', async ({ celular }) => {
  const a = await celular();
  const link = await criarCasa(a);
  const b = await celular();
  await b.p.goto('./');
  await b.p.evaluate(viverNaPagina, 5);
  await b.p.evaluate(() => CD.loja.ajustar((e) => { e.tarefas[0].nome = 'Só daqui'; }));
  await b.p.reload();
  await ir(b.p, 'ajustes');
  await b.p.getByRole('button', { name: 'Tenho um convite' }).click();
  await b.p.getByLabel('Código ou link').fill('ABCD');
  await b.p.getByRole('button', { name: 'Procurar' }).click();
  await expect(b.p.locator('#aviso')).toContainText('20 letras');
  await b.p.getByLabel('Código ou link').fill(link.split('=')[1].toLowerCase());
  await b.p.getByRole('button', { name: 'Procurar' }).click();
  await b.p.getByLabel('Juntar os dois').check();
  await b.p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await b.agora();
  await a.agora();
  expect((await estado(a.p)).tarefas.map((t) => t.nome)).toContain('Só daqui');
  await b.p.locator('.perfil', { hasText: 'Lara' }).click();
  await ir(b.p, 'ajustes');
  await expect(b.p.getByRole('button', { name: 'Baixar o quadro de antes' })).toBeVisible();

  const tarefas = (await estado(b.p)).tarefas.length;
  await b.p.getByRole('button', { name: 'Sair da casa' }).click();
  await b.p.locator('dialog').getByRole('button', { name: 'Sair da casa' }).click();
  await expect(b.p.getByRole('button', { name: 'Criar a casa' })).toBeVisible();
  expect((await estado(b.p)).tarefas).toHaveLength(tarefas);
  expect(await b.p.evaluate(() => localStorage.getItem('casa-em-dia:sinc'))).toBeNull();

  const c = await celular();
  await c.p.goto(link);
  await c.p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await a.p.keyboard.press('Escape');
  await a.p.getByRole('button', { name: 'Apagar da nuvem' }).click();
  await a.p.locator('dialog').getByRole('button', { name: 'Apagar da nuvem' }).click();
  await expect(a.p.getByRole('button', { name: 'Criar a casa' })).toBeVisible();
  await c.agora();
  await expect(c.p.locator('#aviso')).toContainText('continua inteiro aqui');
  expect((await estado(c.p)).tarefas.length).toBe(tarefas);
  expect((await estado(a.p)).tarefas.length).toBe(tarefas);
});

test('concluir, reabrir e mover dos dois lados, com um sem internet: nada duplica nem ressuscita', async ({ celular }) => {
  test.setTimeout(60000);
  const a = await celular();
  const link = await criarCasa(a);
  await a.p.keyboard.press('Escape');
  const b = await celular();
  await b.p.goto(link);
  await b.p.getByRole('button', { name: 'Entrar', exact: true }).click();
  await b.p.locator('.perfil', { hasText: 'Lara' }).click();
  await b.p.getByRole('button', { name: 'Casa toda' }).click();
  await ir(a.p, 'hoje');
  await a.agora();
  const quadro = async (x) => { const e = await estado(x.p); return { tarefas: e.tarefas.map((t) => [t.id, t.nome, t.proxima && [t.proxima.data, t.proxima.vence, t.proxima.resp]]).sort(), historico: e.historico.map((h) => [h.id, h.tipo, h.por, h.data]).sort() }; };
  const acertar = async () => { for (const x of [a, b, a, b]) await x.agora(); expect(await quadro(b)).toEqual(await quadro(a)); const q = await quadro(a); expect(new Set(q.historico.map((h) => h[0])).size, 'registros sem repetição').toBe(q.historico.length); expect(new Set(q.tarefas.map((t) => t[1])).size, 'tarefas sem repetição').toBe(q.tarefas.length); return q; };
  const inicio = await acertar();
  const louca = (q) => q.historico.filter((h) => h[0].includes(inicio.tarefas.find((t) => t[1] === 'Lavar a louça')[0]) && h[3] === '2027-01-06');
  const tarefa = (q, nome) => q.tarefas.find((t) => t[1] === nome);
  const mover = (x, nome, data) => x.p.evaluate(([n, d]) => CD.loja.mudar('Mover', (e, op) => CD.acoes.adiar(e, e.tarefas.find((t) => t.nome === n).id, d, op)), [nome, data]);

  // Os dois concluem a mesma vez, um deles sem internet, e respondem diferente sobre o tempo.
  b.rede = false;
  await feito(a, 'Lavar a louça').click();
  await a.p.locator('#aviso').getByRole('button', { name: 'Demorou mais' }).click();
  await feito(b, 'Lavar a louça').click();
  await a.agora();
  b.rede = true;
  let q = await acertar();
  expect(louca(q).map((h) => h[1]), 'uma conclusão só').toEqual(['feito']);
  const resposta = async (x) => (await estado(x.p)).historico.find((h) => h.id === louca(q)[0][0]).tempo;
  expect(await resposta(b)).toEqual(await resposta(a));

  // Um reabre enquanto o outro, sem internet, mexe em outra tarefa: a conclusão desfeita não volta.
  a.rede = false;
  await mover(a, 'Cuidar das plantas', '2027-01-08');
  await b.p.evaluate((id) => CD.loja.mudar('Reabrir', (e, op) => CD.acoes.reabrir(e, id, { ...op, eu: 'p2' })), louca(q)[0][0]);
  await b.agora();
  await a.p.reload();
  a.rede = true;
  q = await acertar();
  expect(louca(q).map((h) => h[1])).toEqual(['reaberta']);
  expect(tarefa(q, 'Lavar a louça')[2][0]).toBe('2027-01-06');
  expect(tarefa(q, 'Cuidar das plantas')[2][0]).toBe('2027-01-08');
  await expect(feito(a, 'Lavar a louça')).toHaveCount(1);
  await expect(feito(b, 'Lavar a louça')).toHaveCount(1);

  // Os dois movem a mesma tarefa para dias diferentes: fica um dia só, igual nos dois. E concluir de novo conta uma vez.
  b.rede = false;
  await mover(a, 'Cuidar das plantas', '2027-01-09');
  await mover(b, 'Cuidar das plantas', '2027-01-07');
  await b.p.evaluate(() => CD.ui.fecharAviso()); // no celular ele cobre a tarefa até a pessoa tocar fora
  await feito(b, 'Lavar a louça').click();
  await a.agora();
  b.rede = true;
  q = await acertar();
  expect(['2027-01-09', '2027-01-07']).toContain(tarefa(q, 'Cuidar das plantas')[2][0]);
  expect(louca(q).filter((h) => h[1] === 'feito')).toHaveLength(1);
  for (const x of [a, b]) { await x.p.reload(); await expect(feito(x, 'Lavar a louça')).toHaveCount(0); }
  await acertar();
});
