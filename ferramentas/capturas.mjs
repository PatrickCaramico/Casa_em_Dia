/* Refaz as capturas do README em docs/, com uma história inventada: npm run servir em um terminal e npm run capturas em outro. */
import { chromium } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { QUARTA, viverNaPagina } from '../testes/navegador/comum.mjs';
const docs = fileURLToPath(new URL('../docs/', import.meta.url));
const nav = await chromium.launch({ channel: process.env.NAVEGADOR || undefined });

/** O navegador converte para WebP: metade do peso do PNG. */
async function guardar(page, nome, png) {
  const b64 = await page.evaluate(async (dados) => {
    const i = new Image();
    i.src = `data:image/png;base64,${dados}`;
    await i.decode();
    const c = Object.assign(document.createElement('canvas'), { width: i.width, height: i.height });
    c.getContext('2d').drawImage(i, 0, 0);
    return c.toDataURL('image/webp', 0.88).split(',')[1];
  }, png.toString('base64'));
  writeFileSync(`${docs}${nome}.webp`, Buffer.from(b64, 'base64'));
}
async function sessao(vp, tema, fotos) {
  const c = await nav.newContext({ viewport: vp, deviceScaleFactor: vp.width < 500 ? 2 : 1.5, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce' });
  // Uma nuvem de faz de conta: liga a tela da casa sem conversar com ninguém.
  await c.route('**/js/config.js', (r) => r.fulfill({ contentType: 'text/javascript', body: "globalThis.CD_NUVEM = { url: 'https://exemplo.supabase.co', chave: 'sb_publishable_exemplo' };" }));
  await c.route('https://exemplo.supabase.co/**', (r) => r.abort());
  const p = await c.newPage();
  await p.clock.setFixedTime(new Date(QUARTA));
  await p.goto('http://127.0.0.1:8080/');
  await p.evaluate(viverNaPagina, 40);
  await p.evaluate((t) => CD.loja.ajustar((e, op) => {
    e.config.tema = t; e.config.resumoVisto = op.hoje;
    e.pessoas[0].avatar = 'barba'; e.pessoas[1].avatar = 'cachos';
    for (const x of CD.resumos.deHoje(e, op.hoje).slice(1, 3)) CD.acoes.concluir(e, x.id, { hoje: op.hoje, agora: 1130, por: x.proxima.resp });
  }), tema);
  for (const [nome, tela, antes] of fotos) {
    await p.goto(`http://127.0.0.1:8080/#${tela}`);
    await p.reload();
    if (antes) await antes(p);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(200);
    await guardar(p, nome, await p.screenshot());
  }
  await c.close();
}
const convite = (p) => p.evaluate(() => {
  CD.nuvem.s = { ...CD.sinc.novo('CASAEMDXAEXEMPLQ2345'), em: new Date().toISOString() };
  CD.app.acoes['casa-convidar']();
});
const laraEmCasa = (p) => p.evaluate(() => CD.loja.ajustar((e) => { e.pessoas[1].rotina = CD.disponibilidade.rotinaModelo('home'); e.pessoas[1].teto.fds = 20; }));
const abrirDia = async (p, data) => { await foraNoSabado(p); await p.locator(`.dia[data-dia="${data}"] .abrir-dia`).click(); };
const foraNoSabado = (p) => p.evaluate(() => CD.loja.ajustar((e, op) => { CD.rotina.definir(e, { pessoa: 'p1', data: '2027-01-09', tipo: 'presencial', sai: '08:00', chega: '20:00' }, op); }));
const mover = async (p) => { await abrirDia(p, '2027-01-09'); await p.locator('.painel-dia [data-acao="opcoes"]').first().click(); await p.locator('.janela [data-acao="mover"]').click(); };
const loucaDemora = (p) => p.evaluate(() => CD.loja.ajustar((e, op) => { const t = e.tarefas.find((x) => x.nome === 'Lavar a louça'); for (const h of e.historico.filter((x) => x.tarefa === t.id).slice(-4)) CD.acoes.responderTempo(e, h.id, 'mais', op); }));
const perguntar = async (p) => { await p.locator('.feito').first().click(); await p.locator('#aviso .pergunta').waitFor(); };
const naPratica = async (p) => { await loucaDemora(p); await p.locator('.t-nome', { hasText: 'Lavar a louça' }).first().click(); await p.locator('.janela [data-acao="editar"]').click(); await p.locator('.pratica').scrollIntoViewIfNeeded(); };
const exemplo = async (p) => { await p.goto('http://127.0.0.1:8080/?exemplo'); await p.locator('#faixa-exemplo').waitFor(); };
const danificado = async (p) => { await p.evaluate(async () => { await CD.copias.guardar(CD.loja.estado, CD.loja.op().hoje); localStorage.setItem('casa-em-dia', '{"pessoas":['); }); await p.reload(); await p.locator('.recuperar .principal').waitFor(); };
const cel = { width: 390, height: 844 };
const pc = { width: 1280, height: 800 };
await Promise.all([
  sessao(pc, 'escuro', [['hoje', 'hoje'], ['semana', 'semana'], ['dia', 'semana', (p) => abrirDia(p, '2027-01-09')], ['historico', 'historico'], ['quadro', 'quadro']]),
  sessao(pc, 'claro', [['hoje-claro', 'hoje']]),
  sessao(cel, 'escuro', [['celular-dia', 'semana', (p) => abrirDia(p, '2027-01-09')], ['celular-mover', 'semana', mover], ['celular-perfis', 'hoje', (p) => p.locator('#perfil').click()], ['celular-minhas', 'hoje', (p) => p.getByRole('button', { name: 'Minhas' }).click()], ['celular-avatares', 'ajustes', (p) => p.locator('[data-acao="avatar"]').click()], ['celular-convite', 'ajustes', convite], ['celular-busca', 'hoje', async (p) => { await p.locator('#buscar').click(); await p.locator('#busca-termo').fill('ba'); }], ['celular-mercado', 'mercado', (p) => p.evaluate(() => CD.loja.ajustar((e, op) => { CD.compras.acabou(e, 'Café, Esponja, Tomate, Sabonete', op.hoje); CD.compras.marcar(e, 'c-esponja', op.hoje); }))], ['geladeira', 'semana', async (p) => { await p.locator('[data-acao="geladeira"]').click(); await p.waitForTimeout(900); }]]),
  sessao(cel, 'escuro', [['celular-hoje', 'hoje'], ['celular-feitas', 'hoje', (p) => p.locator('.feitas').evaluate((x) => { document.documentElement.scrollTop = x.offsetTop - 90; })], ['celular-corrigir', 'hoje', (p) => p.locator('[data-acao="conclusao"]').first().click()], ['celular-opcoes', 'hoje', (p) => p.locator('.pessoa .t-nome').first().click()], ['celular-mutirao', 'hoje', (p) => p.locator('[data-acao="mutirao"]').click()], ['celular-rotina', 'ajustes', (p) => p.locator('[data-acao="rotina"]').last().click()], ['celular-minha-rotina', 'ajustes', async (p) => { await laraEmCasa(p); await p.locator('#s-rotina').evaluate((x) => { document.documentElement.scrollTop = x.closest('section').offsetTop - 80; }); }], ['celular-previa', 'ajustes', async (p) => { await p.getByRole('button', { name: 'Outro dia' }).click(); await p.locator('[name="data"]').fill('2027-01-09'); await p.waitForTimeout(400); await p.locator('.miolo').evaluate((x) => { x.scrollTop = 190; }); }]]),
  sessao(cel, 'escuro', [['celular-tempo', 'hoje', perguntar], ['celular-pratica', 'hoje', naPratica], ['celular-atalhos', 'ajustes', (p) => p.locator('#s-app').evaluate((x) => { document.documentElement.scrollTop = x.closest('section').offsetTop - 80; })], ['celular-exemplo', 'hoje', exemplo], ['celular-recuperar', 'hoje', danificado]]),
  sessao(cel, 'claro', [['celular-claro', 'hoje', (p) => p.locator('.pessoas').evaluate((x) => { document.documentElement.scrollTop = x.offsetTop - 80; })], ['celular-mes', 'historico', async (p) => { await p.locator('[data-acao="mes"][data-n="-1"]').click(); await p.locator('[data-acao="mes-imagem"]').click(); await p.waitForTimeout(500); await p.locator('.miolo').evaluate((x) => { x.scrollTop = 999; }); }]])
]);
await nav.close();
