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
