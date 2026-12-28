/* Sincronização: dois aparelhos, uma nuvem de verdade (Postgres com o SQL do repositório) e a internet que cai. */
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, viver, SEGUNDA } from './base.mjs';
const S = CD.sinc;
const op = (hoje = SEGUNDA, agora = 600) => ({ hoje, agora });

let nuvem = null;
let motivo = '';
try { const { abrirNuvem } = await import('./nuvem-de-teste.mjs'); nuvem = await abrirNuvem(); } catch (e) { if (e.code !== 'ERR_MODULE_NOT_FOUND') throw e; motivo = 'sem npm ci: falta o Postgres de teste'; }
const teste = (nome, fazer) => test(nome, { skip: motivo || false }, fazer);
after(() => nuvem && nuvem.db.close());

/** Um celular da casa. `rede`: 'ok', 'sem' ou 'corta' (o servidor recebe, mas a resposta se perde). */
function aparelho(estado, s) {
  const a = {
    s, estado, rede: 'ok', pilha: [], hoje: SEGUNDA,
    mudar: (f) => { a.pilha.push(JSON.stringify(a.estado)); f(a.estado); S.notar(a.s, a.estado); },
    desfazer: () => { a.estado = JSON.parse(a.pilha.pop()); S.notar(a.s, a.estado); },
    pedir: async (f, d) => { if (a.rede === 'sem') throw new Error('sem_rede'); const r = await nuvem.pedir(f, structuredClone(d)); if (a.rede === 'corta') throw new Error('sem_rede'); return r; },
    quadro: {
      ler: () => a.estado,
      receber: (novos) => {
        a.estado = S.aplicar(a.estado, novos, a.hoje);
        S.acertar(a.s, novos, a.estado);
        S.reconciliar(a.estado, op(a.hoje));
        a.pilha = a.pilha.map((x) => JSON.stringify(S.aplicar(JSON.parse(x), novos, a.hoje)));
        S.notar(a.s, a.estado);
      }
    },
    sincronizar: () => S.rodada(a.s, a.cofre, a.quadro, a.pedir)
  };
  return a;
}
async function doisCelulares(tarefas = [tarefa('Louça'), tarefa('Lixo'), tarefa('Pano')]) {
  const codigo = S.novoCodigo();
  const cofre = await S.abrirCofre(codigo);
  await nuvem.pedir('cd_criar', { senha: cofre.senha });
  const a = aparelho(casa(tarefas), S.novo(codigo));
  a.cofre = cofre;
  await a.sincronizar();
  const s = S.novo(codigo);
  const b = aparelho(await S.baixar(s, cofre, nuvem.pedir, CD.modelo.estadoInicial(SEGUNDA), SEGUNDA), s);
  b.cofre = cofre;
  return { a, b, cofre };
}
const nome = (x, n) => x.estado.tarefas.find((t) => t.nome === n);
const concluir = (x, n, por) => x.mudar((e) => CD.acoes.concluir(e, nome(x, n).id, { por, ...op(x.hoje) }));
/** Iguais no que é da casa. */
function iguais(a, b) {
  const d = (x) => Object.fromEntries([...S.quebrar(x.estado)].sort(([m], [n]) => (m < n ? -1 : 1)).map(([k, v]) => [k, S.digital(v)]));
  assert.deepEqual(d(a), d(b));
}
const acertarTudo = async (...l) => { for (let k = 0; k < 3; k++) for (const x of l) await x.sincronizar(); for (const x of l) assert.equal(S.fila(x.s).length, 0); };

test('quebrar e montar devolve o mesmo quadro', () => {
  const e = casa(CD.modelo.MODELO, (x) => { x.projetos.push(CD.modelo.limparProjeto({ nome: 'Prateleira', itens: [{ nome: 'Bucha' }] })); });
  viver(e, 20);
  const volta = S.montar(S.quebrar(e), CD.modelo.estadoInicial(SEGUNDA), SEGUNDA);
  const d = (x) => [...S.quebrar(x)].map(([k, v]) => k + S.digital(v)).sort();
  assert.deepEqual(d(volta), d(e));
  assert.equal(S.digital({ a: 1, b: [2] }), S.digital({ b: [2], a: 1 }));
});
test('código da casa: aceita link, traço e minúscula; recusa o resto', () => {
  const c = S.novoCodigo();
  assert.equal(c.length, 20);
  for (const v of [c, S.mostrarCodigo(c), c.toLowerCase(), ` https://x.y/#casa=${c} `]) assert.equal(S.lerCodigo(v), c);
  for (const v of ['', null, c.slice(1), `${c}A`, 'O'.repeat(20)]) assert.equal(S.lerCodigo(v), '');
});
test('duas conclusões da mesma vez têm o mesmo nome; vencimento repetido, não', () => {
  const [a, b] = [casa([tarefa('Louça')]), null];
  const c = structuredClone(a);
  const id = a.tarefas[0].id;
  CD.acoes.concluir(a, id, { por: ['p1'], ...op() });
  CD.acoes.concluir(c, id, { por: ['p2'], ...op() });
  assert.equal(a.historico[0].id, c.historico[0].id);
  CD.acoes.agendar(a, a.tarefas[0], SEGUNDA, op());
  CD.acoes.concluir(a, id, { por: ['p1'], ...op() });
  assert.equal(new Set(a.historico.map((h) => h.id)).size, 2);
  assert.equal(b, null);
});

teste('o segundo celular recebe o quadro inteiro, sem mandar nada dele', async () => {
  const { a, b } = await doisCelulares(CD.modelo.MODELO);
  iguais(a, b);
  assert.equal(S.fila(b.s).length, 0);
  assert.equal(await b.sincronizar(), 0);
});
teste('conclusão feita sem internet chega depois e não se perde', async () => {
  const { a, b } = await doisCelulares();
  a.rede = 'sem';
  concluir(a, 'Louça', ['p1']);
  await assert.rejects(a.sincronizar(), /sem_rede/);
  a.s = JSON.parse(JSON.stringify(a.s)); // fechou e abriu o app
  concluir(b, 'Lixo', ['p2']);
  await b.sincronizar();
  a.rede = 'ok';
  await acertarTudo(a, b);
  iguais(a, b);
  assert.deepEqual(a.estado.historico.map((h) => h.nome).sort(), ['Lixo', 'Louça']);
});
teste('os dois concluem a mesma tarefa sem internet: conta uma vez só', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  concluir(b, 'Louça', ['p2']);
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(a.estado.historico.length, 1);
  assert.ok(nome(a, 'Louça').proxima.vence > SEGUNDA);
});
teste('resposta perdida no caminho: reenviar não duplica', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  a.rede = 'corta';
  await assert.rejects(a.sincronizar());
  await assert.rejects(a.sincronizar());
  a.rede = 'ok';
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(b.estado.historico.length, 1);
});
teste('um conclui sem internet e o outro edita a mesma tarefa: a conclusão fica e a tarefa anda', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  await new Promise((ok) => setTimeout(ok, 300));
  b.mudar(() => { nome(b, 'Louça').obs = 'Usar a esponja nova'; });
  await b.sincronizar();
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(a.estado.historico.length, 1);
  assert.equal(nome(a, 'Louça').obs, 'Usar a esponja nova');
  assert.ok(nome(a, 'Louça').proxima.vence > SEGUNDA, 'não volta a aparecer como aberta');
});
teste('vale quem mexeu por último, mesmo que envie primeiro', async () => {
  const { a, b } = await doisCelulares();
  a.mudar(() => { nome(a, 'Pano').minutos = 11; });
  await new Promise((ok) => setTimeout(ok, 300));
  b.mudar(() => { nome(b, 'Pano').minutos = 22; });
  await b.sincronizar();
  await acertarTudo(a, b);
  assert.equal(nome(a, 'Pano').minutos, 22);
  iguais(a, b);
});
teste('desfazer aqui não apaga o que o outro fez, e a exclusão chega nos dois', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  concluir(b, 'Lixo', ['p2']);
  await acertarTudo(a, b);
  a.desfazer();
  await acertarTudo(a, b);
  iguais(a, b);
  assert.deepEqual(a.estado.historico.map((h) => h.nome), ['Lixo']);
  const { id } = nome(b, 'Pano');
  b.mudar((e) => CD.acoes.excluir(e, id));
  await acertarTudo(a, b);
  assert.equal(nome(a, 'Pano'), undefined);
});
const espera = () => new Promise((ok) => setTimeout(ok, 300));
const reabrir = (x, n, original) => x.mudar((e) => CD.acoes.reabrir(e, e.historico.findLast((h) => h.nome === n && h.tipo === 'feito').id, { ...op(x.hoje), eu: 'p1', original }));
const contam = (x, n) => x.estado.historico.filter((h) => h.nome === n && h.tipo === 'feito');
teste('reabrir em um aparelho chega no outro, e concluir de novo conta uma vez', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  await acertarTudo(a, b);
  reabrir(a, 'Louça');
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(nome(b, 'Louça').proxima.vence, SEGUNDA);
  assert.equal(contam(b, 'Louça').length, 0);
  // Os dois concluem de novo sem internet.
  concluir(a, 'Louça', ['p1']);
  concluir(b, 'Louça', ['p2']);
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(contam(a, 'Louça').length, 1);
  assert.equal(a.estado.historico.length, 1);
  assert.ok(nome(a, 'Louça').proxima.vence > SEGUNDA);
});
for (const primeiro of ['reabrir', 'concluir']) teste(`um reabre e o outro conclui, sem internet: vale o mais recente (${primeiro} veio antes)`, async () => {
  for (const ordem of [0, 1]) {
    const { a, b } = await doisCelulares();
    concluir(a, 'Louça', ['p1']);
    await acertarTudo(a, b);
    await espera();
    const passos = [() => reabrir(a, 'Louça'), () => concluir(b, 'Louça', ['p2'])]; // b conclui a vez seguinte: não sabe da reabertura
    if (primeiro === 'concluir') passos.reverse();
    passos[0]();
    await espera();
    passos[1]();
    await acertarTudo(...(ordem ? [a, b] : [b, a]));
    iguais(a, b);
    assert.equal(contam(a, 'Louça').length, 1, 'uma conclusão só');
    const t = nome(a, 'Louça');
    if (primeiro === 'reabrir') assert.ok(t.proxima.vence > CD.datas.somar(SEGUNDA, 1), 'a conclusão mais nova vale');
    else assert.equal(t.proxima.vence, SEGUNDA, 'a reabertura mais nova vale');
    concluir(b, 'Louça', ['p2']);
    await acertarTudo(a, b);
    iguais(a, b);
    assert.equal(new Set(a.estado.historico.map((h) => h.vence)).size, a.estado.historico.length);
    assert.ok(!a.estado.historico.some((h) => h.vence === nome(a, 'Louça').proxima.vence));
  }
});
teste('mesma vez aberta nos dois: a conclusão antiga não ressuscita o que foi reaberto', async () => {
  const { a, b } = await doisCelulares();
  concluir(b, 'Louça', ['p2']);
  await espera();
  concluir(a, 'Louça', ['p1']);
  reabrir(a, 'Louça');
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(contam(b, 'Louça').length, 0);
  assert.equal(nome(b, 'Louça').proxima.vence, SEGUNDA);
});
teste('um reabre e o outro só edita a tarefa: ela continua no quadro, com a edição', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  await acertarTudo(a, b);
  reabrir(a, 'Louça');
  await espera();
  b.mudar(() => { nome(b, 'Louça').obs = 'Esponja nova'; });
  await acertarTudo(b, a);
  iguais(a, b);
  assert.equal(nome(b, 'Louça').proxima.vence, SEGUNDA);
  assert.equal(nome(a, 'Louça').obs, 'Esponja nova');
  assert.equal(nome(a, 'Louça').ultima, null);
});
teste('desfazer a reabertura volta ao que era, nos dois', async () => {
  const { a, b } = await doisCelulares();
  concluir(a, 'Louça', ['p1']);
  await acertarTudo(a, b);
  const antes = structuredClone(a.estado);
  reabrir(a, 'Louça');
  await acertarTudo(a, b);
  a.desfazer();
  assert.deepEqual(a.estado, antes);
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(contam(b, 'Louça').length, 1);
  assert.ok(nome(b, 'Louça').proxima.vence > SEGUNDA);
});
teste('corrigir quem fez e a conquista guardada viajam', async () => {
  const { a, b } = await doisCelulares();
  a.mudar((e) => viver(e, 14));
  a.hoje = b.hoje = CD.datas.somar(SEGUNDA, 14);
  a.mudar((e) => { const h = e.historico.at(-1); CD.acoes.corrigir(e, h.id, { por: ['p1', 'p2'], data: h.data, hora: '08:00' }, { ...op(a.hoje), eu: 'p2' }); });
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(b.estado.conquistas, 2);
  assert.equal(b.estado.historico.filter((h) => h.passos).length, 1);
});
teste('casa com muito histórico vem em páginas; pessoa nova chega antes das tarefas dela', async () => {
  const { a, b } = await doisCelulares(CD.modelo.MODELO);
  a.mudar((e) => { viver(e, 300); const p = CD.modelo.criarPessoa({ id: 'p3', nome: 'Bia' }, 2); e.pessoas.push(CD.modelo.limparPessoa(p, 2)); e.meta.uteis.p3 = 30; e.meta.fds.p3 = 30; for (const t of e.tarefas) t.quem = 'p3'; });
  assert.ok(a.estado.historico.length > 700);
  await acertarTudo(a, b);
  iguais(a, b);
  assert.ok(b.estado.tarefas.every((t) => t.quem === 'p3'));
});
teste('registro que este app não conhece não é apagado da nuvem', async () => {
  const { a, b, cofre } = await doisCelulares();
  await nuvem.pedir('cd_sincronizar', { senha: cofre.senha, desde: 0, aparelho: 'novo', mudancas: [{ chave: 'compra:x', valor: await cofre.fechar('compra:x', { nome: 'Arroz' }), quando: Date.now() }] });
  await acertarTudo(a, b);
  concluir(a, 'Louça', ['p1']);
  await acertarTudo(a, b);
  const r = await nuvem.pedir('cd_sincronizar', { senha: cofre.senha, desde: 0, aparelho: 'x', mudancas: [] });
  assert.ok(r.registros.find((x) => x.chave === 'compra:x').valor);
  await nuvem.pedir('cd_sincronizar', { senha: cofre.senha, desde: 0, aparelho: 'novo', mudancas: [{ chave: 'formato', valor: await cofre.fechar('formato', 99), quando: Date.now() + 1000 }] });
  await assert.rejects(a.sincronizar(), /app_antigo/);
});
teste('app atualizado passa a entender o que antes só guardava', async () => {
  const { a, b } = await doisCelulares();
  a.mudar((e) => { CD.compras.acabou(e, 'Café', SEGUNDA); });
  await a.sincronizar();
  // Como se `b` fosse da versão anterior: recebeu o registro, não soube usar e só marcou.
  await b.sincronizar();
  b.estado.compras = [];
  b.s.vivos['compra:c-cafe'][3] = 1;
  b.s.versao = '1.2.0';
  assert.equal(S.renovar(b.s, CD.modelo.VERSAO_APP), true);
  await acertarTudo(a, b);
  assert.deepEqual(b.estado.compras.map((c) => c.nome), ['Café']);
  iguais(a, b);
});
teste('acabou o café nos dois celulares: um café só', async () => {
  const { a, b } = await doisCelulares();
  a.mudar((e) => { CD.compras.acabou(e, 'Café', SEGUNDA); });
  b.mudar((e) => { CD.compras.acabou(e, 'cafe', SEGUNDA); });
  await acertarTudo(a, b);
  assert.equal(a.estado.compras.length, 1);
  iguais(a, b);
});
teste('servidor: só as funções, só com a senha, nada legível no banco', async () => {
  const { a, cofre } = await doisCelulares();
  await assert.rejects(nuvem.db.query('select * from casa_privado.registros'), /permission denied/);
  await assert.rejects(nuvem.db.query("select casa_privado.hash('x')"), /permission denied/);
  await assert.rejects(nuvem.pedir('cd_sincronizar', { senha: 'f'.repeat(64), desde: 0, aparelho: 'x', mudancas: [] }), /casa_inexistente/);
  await assert.rejects(nuvem.pedir('cd_apagar', { senha: 'f'.repeat(64) }), /casa_inexistente/);
  await assert.rejects(nuvem.pedir('cd_criar', { senha: 'fraca' }), /senha_invalida/);
  await assert.rejects(nuvem.pedir('cd_sincronizar', { senha: cofre.senha, desde: 0, aparelho: 'x', mudancas: Array(301).fill({}) }), /pedido_invalido/);
  await nuvem.db.exec('reset role');
  const { rows } = await nuvem.db.query('select r.valor, r.chave, c.hash from casa_privado.registros r join casa_privado.casas c on c.id = r.casa');
  const { rows: rls } = await nuvem.db.query("select bool_and(relrowsecurity) ok, count(*)::int n from pg_class where relnamespace = 'casa_privado'::regnamespace and relkind = 'r'");
  await nuvem.db.exec('set role anon');
  assert.deepEqual(rls[0], { ok: true, n: 2 });
  assert.doesNotMatch(JSON.stringify(rows), /Louça|Patrick|Lara/);
  assert.ok(!JSON.stringify(rows).includes(cofre.senha) && !JSON.stringify(rows).includes(a.s.codigo));
  const r = await nuvem.pedir('cd_sincronizar', { senha: cofre.senha, desde: 0, aparelho: 'x', mudancas: [{ chave: 'meta', valor: null, quando: Date.now() + 9e9 }] });
  assert.ok(r.registros.find((x) => x.chave === 'meta').quando <= Date.now() + 61000, 'relógio adiantado não ganha para sempre');
  const outro = await S.abrirCofre(S.novoCodigo());
  await assert.rejects(outro.abrir('meta', await cofre.fechar('meta', 1)));
  await assert.rejects(cofre.abrir('casa', await cofre.fechar('meta', 1)), undefined, 'valor trocado de lugar é recusado');
});
teste('apagar da nuvem: o quadro de cada um continua', async () => {
  const { a, b, cofre } = await doisCelulares();
  await nuvem.pedir('cd_apagar', { senha: cofre.senha });
  await assert.rejects(b.sincronizar(), /casa_inexistente/);
  assert.equal(b.estado.tarefas.length, 3);
  assert.equal(a.estado.tarefas.length, 3);
});

/* ---------- Rotina de um dia ---------- */
const TERCA = CD.datas.somar(SEGUNDA, 1);
const empresa = (x, chega) => x.mudar((e) => CD.rotina.definir(e, { pessoa: 'p1', data: TERCA, tipo: 'presencial', sai: '08:00', chega }, op()));

teste('rotina do dia: chega ao outro aparelho, e os dois marcando o mesmo dia sem internet dá uma só', async () => {
  const { a, b } = await doisCelulares();
  empresa(a, '18:00');
  await acertarTudo(a, b);
  assert.equal(b.estado.excecoes[0].chega, '18:00');
  iguais(a, b);
  a.rede = b.rede = 'sem';
  empresa(a, '19:00');
  await new Promise((r) => setTimeout(r, 5));
  empresa(b, '20:00');
  a.rede = b.rede = 'ok';
  await acertarTudo(a, b);
  assert.deepEqual(a.estado.excecoes.map((x) => x.chega), ['20:00']);
  iguais(a, b);
});

teste('rotina cancelada em um aparelho: o que nasceu por causa dela no outro volta ao lugar', async () => {
  const { a, b } = await doisCelulares([tarefa('Louça', { janela: 'tarde', quem: 'p1', minutos: 10 })]);
  empresa(a, '20:00');
  await acertarTudo(a, b);
  a.rede = b.rede = 'sem';
  a.mudar((e) => CD.rotina.cancelar(e, e.excecoes[0].id, op()));
  concluir(b, 'Louça', ['p1']);
  assert.equal(nome(b, 'Louça').proxima.rotina, TERCA);
  a.rede = b.rede = 'ok';
  await acertarTudo(a, b);
  for (const x of [a, b]) { assert.equal(x.estado.excecoes.length, 0); assert.equal(nome(x, 'Louça').proxima.rotina, undefined); }
  iguais(a, b);
});

/* ---------- 1.8: mover entre dias ---------- */
const QUINTA = CD.datas.somar(SEGUNDA, 3);
const levar = (x, n, data) => x.mudar((e) => {
  const r = CD.dias.encaixe(e, nome(x, n).id, data, op(x.hoje));
  CD.acoes.levar(e, nome(x, n).id, r.lugar || r.outro || r.depois, op(x.hoje));
});
teste('mover em um celular chega ao outro, e a vez segue uma só', async () => {
  const { a, b } = await doisCelulares([tarefa('Pano', { freq: { tipo: 'semanal', dia: 2 } })]);
  levar(a, 'Pano', QUINTA);
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(nome(b, 'Pano').proxima.data, nome(a, 'Pano').proxima.data);
  assert.notEqual(nome(b, 'Pano').proxima.data, nome(b, 'Pano').proxima.vence);
  assert.equal(b.estado.tarefas.length, 1);
});
teste('um moveu e o outro concluiu, sem internet: conta uma vez, e a próxima é a seguinte', async () => {
  const { a, b } = await doisCelulares([tarefa('Pano', { freq: { tipo: 'semanal', dia: 0 } })]);
  concluir(b, 'Pano', ['p2']);
  await espera();
  levar(a, 'Pano', QUINTA);
  await acertarTudo(a, b);
  iguais(a, b);
  assert.equal(contam(a, 'Pano').length, 1);
  assert.ok(nome(a, 'Pano').proxima.vence > SEGUNDA);
});

teste('tempo real: a mesma vez concluída nos dois sem internet conta uma resposta só, a da conclusão que ficou', async () => {
  const { a, b } = await doisCelulares([tarefa('Louça')]);
  const responder = (x, r) => x.mudar((e) => CD.acoes.responderTempo(e, e.historico.at(-1).id, r, op(x.hoje)));
  for (const r of ['mais', 'mais']) { concluir(a, 'Louça', ['p1']); responder(a, r); a.hoje = b.hoje = CD.datas.somar(a.hoje, 1); }
  await acertarTudo(a, b);
  a.rede = b.rede = 'sem';
  concluir(a, 'Louça', ['p1']); responder(a, 'menos');
  await espera();
  concluir(b, 'Louça', ['p2']); responder(b, 'mais');
  a.rede = b.rede = 'ok';
  await acertarTudo(a, b);
  iguais(a, b);
  for (const x of [a, b]) {
    assert.deepEqual(x.estado.historico.map((h) => h.tempo), ['mais', 'mais', 'mais']);
    assert.deepEqual(x.estado.historico.at(-1).por, ['p2']);
    assert.equal(nome(x, 'Louça').real, 25, 'os dois aprenderam o mesmo');
  }
  // Enquanto um edita a tarefa, a resposta do outro não apaga a edição.
  a.mudar((e) => { nome(a, 'Louça').obs = 'com esponja nova'; return e; });
  concluir(b, 'Louça', ['p2']); responder(b, 'mais');
  await acertarTudo(a, b);
  assert.equal(nome(b, 'Louça').real, nome(a, 'Louça').real);
  // Zerar em um zera nos dois.
  a.mudar((e) => CD.acoes.zerarTempo(e, nome(a, 'Louça').id, op(a.hoje)));
  await acertarTudo(a, b);
  assert.equal(nome(b, 'Louça').real, undefined);
  iguais(a, b);
});

teste('quem recupera uma cópia antiga volta para a casa sem apagar o que os outros fizeram, e leva só o que falta lá', async () => {
  const { a, b } = await doisCelulares();
  const copia = structuredClone(b.estado); // a cópia automática do b, de antes
  concluir(a, 'Louça', ['p1']);
  a.mudar((e) => CD.acoes.excluir(e, nome(a, 'Pano').id));
  await acertarTudo(a, b);
  copia.projetos.push(CD.modelo.limparProjeto({ id: 'so-na-copia', nome: 'Nunca enviado' }));
  b.estado = copia;
  b.s = S.recomecar(b.s.codigo, copia);
  await acertarTudo(b, a);
  iguais(a, b);
  assert.deepEqual(b.estado.tarefas.map((t) => t.nome).sort(), ['Lixo', 'Louça']);
  assert.equal(b.estado.historico.length, 1);
  assert.equal(a.estado.projetos[0].nome, 'Nunca enviado');
});
