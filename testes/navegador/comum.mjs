import { test as base, expect } from '@playwright/test';
export { expect };
export const QUARTA = '2027-01-06T19:10:00-03:00';

/** Página com o relógio parado numa quarta à noite, que acusa erro no console e qualquer pedido para fora do endereço do app. */
export const test = base.extend({
  page: async ({ page }, usar) => {
    const problemas = [];
    page.on('pageerror', (e) => problemas.push(String(e)));
    page.on('console', (m) => { if (m.type() === 'error') problemas.push(m.text()); });
    page.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1|blob:|data:|file:)/.test(r.url())) problemas.push(`pedido para fora: ${r.url()}`); });
    await page.clock.setFixedTime(new Date(QUARTA));
    await usar(page);
    expect(problemas).toEqual([]);
  }
});

/** Conta uma história de `dias` dias, com alguns esquecimentos, e deixa salva. Serve para as telas e para as capturas do README. */
export function viverNaPagina(dias) {
  const { CD } = globalThis;
  const D = CD.datas;
  const hoje = D.hoje();
  const inicio = D.somar(hoje, -dias);
  const e = CD.modelo.estadoInicial(inicio);
  e.boasVindas = false;
  CD.modelo.MODELO.forEach((t, k) => CD.acoes.salvar(e, structuredClone(t), { hoje: inicio, agora: 0, ...(t.manutencao ? { vence: D.somar(inicio, 8 + (k % 4) * 9) } : {}) }));
  for (let k = 0; k < dias; k++) {
    const dia = D.somar(inicio, k);
    CD.rodizio.revisar(e, { hoje: dia, agora: 0 });
    CD.equilibrio.abertas(e).filter((t) => t.proxima.data <= dia).forEach((t, i) => {
      if (k % 9 === 4 && i === 0) return;
      if (k === dias - 1 && t.nome === 'Cuidar das plantas') return;
      CD.acoes.concluir(e, t.id, { por: t.proxima.resp, hoje: dia, agora: { manha: 565, almoco: 770, tarde: 935, noite: 1215 }[t.proxima.janela] + i * 7 });
    });
  }
  const projeto = (p) => e.projetos.push(CD.modelo.limparProjeto({ criadoEm: inicio, ...p }));
  projeto({ nome: 'Instalar a prateleira da sala', comodo: 'sala', status: 'fazendo', custo: 180, itens: [{ nome: 'Prateleira 90 cm', ok: true }, { nome: 'Buchas e parafusos', ok: true }, { nome: 'Nível', ok: false }] });
  projeto({ nome: 'Pendurar os quadros', comodo: 'quarto', status: 'ideia', custo: 45, itens: [{ nome: 'Ganchos adesivos', ok: false }] });
  CD.loja.estado = e;
  CD.loja.ajustar(() => {});
  CD.loja.noAparelho({ perfil: 'p1', visao: 'casa' });
}
export async function comHistoria(page, dias = 40) {
  await page.goto('./');
  await page.evaluate(viverNaPagina, dias);
  await page.reload();
  await expect(page.locator('.heroi')).toBeVisible();
}
export const ir = async (page, tela) => { await page.evaluate((t) => { location.hash = t; }, tela); await expect(page.locator('#tela')).toHaveAttribute('data-tela', tela); };
export const estado = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('casa-em-dia')));
