/* Sugestões gentis, tipos de casa, crianças e a busca. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, modelo, viver, SEGUNDA } from './base.mjs';
const D = CD.datas;
const I = CD.insights;
const op = (hoje) => ({ hoje, agora: 0 });

/** `semanas` semanas em que a tarefa de segunda sai `depois` dias mais tarde. */
function atrasando(semanas, depois, freq = { tipo: 'semanal', dia: 1 }) {
  const e = casa([tarefa('Lavar o quintal', { freq, quem: 'p1' })]);
  for (let k = 0; k < semanas; k++) {
    const dia = D.somar(e.tarefas[0].proxima.vence, depois);
    CD.acoes.concluir(e, e.tarefas[0].id, { hoje: dia, agora: 1200, por: ['p1'] });
  }
  return { e, t: e.tarefas[0], hoje: D.somar(SEGUNDA, semanas * 7) };
}

test('atrasa toda segunda: sugere terça, aceita em um toque e não insiste', () => {
  const { e, t, hoje } = atrasando(4, 1);
  const d = I.deHoje(e, hoje);
  assert.deepEqual([d.tipo, d.de, d.para, d.vezes, d.total], ['dia', 1, 2, 4, 4]);
  assert.match(I.texto(d).frase, /“Lavar o quintal” ficou para depois em 4 das últimas 4 vezes que caiu na segunda, e costuma sair na terça/);
  assert.ok(I.aceitar(e, t.id, 'dia', op(hoje)));
  assert.deepEqual(t.freq, { tipo: 'semanal', dia: 2 });
  assert.equal(D.diaSemana(t.proxima.vence), 2);
  assert.equal(I.deHoje(e, hoje), null, 'uma por dia');
  assert.equal(I.deHoje(e, D.somar(hoje, 1)), null, 'o costume antigo não conta contra o dia novo');
});
test('menos de três atrasos, ou cada vez em um dia, não vira sugestão', () => {
  assert.equal(I.deHoje(atrasando(2, 1).e, D.somar(SEGUNDA, 14)), null);
  assert.equal(I.deHoje(atrasando(5, 0).e, D.somar(SEGUNDA, 35)), null);
});
test('dias marcados: troca só o que atrasa', () => {
  const e = casa([tarefa('Lixo', { freq: { tipo: 'dias', dias: [1, 4] }, quem: 'p1' })]);
  const [t] = e.tarefas;
  for (let k = 0; k < 8; k++) { const v = t.proxima.vence; CD.acoes.concluir(e, t.id, { hoje: D.diaSemana(v) === 1 ? D.somar(v, 1) : v, agora: 0, por: ['p1'] }); }
  assert.deepEqual(I.deHoje(e, D.somar(SEGUNDA, 28)).freq, { tipo: 'dias', dias: [2, 4] });
});
test('pulada quase sempre: sugere espaçar; ignorar vale para sempre', () => {
  const e = casa([tarefa('Regar', { freq: { tipo: 'diaria' } })]);
  const [t] = e.tarefas;
  for (let k = 0; k < 6; k++) { const o = op(D.somar(SEGUNDA, k)); if (k % 3 === 0) CD.acoes.concluir(e, t.id, o); else CD.acoes.pular(e, t.id, o); }
  const hoje = D.somar(SEGUNDA, 6);
  assert.deepEqual(I.deHoje(e, hoje).freq, { tipo: 'intervalo', n: 2 });
  I.ignorar(e, t.id, 'espacar', hoje);
  assert.equal(I.deHoje(e, D.somar(hoje, 200)), null);
  const { dados } = CD.modelo.lerBackup(CD.modelo.criarBackup(e, ''), hoje);
  assert.deepEqual(dados.dicas, e.dicas);
  assert.deepEqual(CD.sinc.montar(CD.sinc.quebrar(e), CD.modelo.estadoInicial(hoje), hoje).dicas, e.dicas);
  CD.acoes.excluir(e, t.id);
  assert.equal(e.dicas.length, 0);
});
test('sai sempre em outro período: sugere trocar o preferido', () => {
  const e = casa([tarefa('Varrer', { janela: 'manha', quem: 'p1' })]);
  const [t] = e.tarefas;
  for (let k = 0; k < 6; k++) CD.acoes.concluir(e, t.id, { hoje: D.somar(SEGUNDA, k), agora: 1200, por: ['p1'] });
  const hoje = D.somar(SEGUNDA, 6);
  assert.equal(I.deHoje(e, hoje).janela, 'noite');
  assert.equal(I.deHoje(e, hoje, 'p2'), null, 'a sugestão é de quem faz');
  I.aceitar(e, t.id, 'periodo', op(hoje));
  assert.equal(t.janela, 'noite');
});

const daCasa = (tipo) => {
  const e = CD.modelo.estadoInicial(SEGUNDA);
  CD.casas.ajustarPessoas(e, tipo);
  e.boasVindas = false;
  for (const t of CD.casas.tarefas(tipo)) CD.acoes.salvar(e, t, op(SEGUNDA));
  return e;
};
for (const [tipo, n] of [['casal', 2], ['sozinho', 1], ['republica', 3], ['familia', 3]]) test(`tipo de casa ${tipo}: 8 semanas sem ninguém ficar sobrecarregado`, () => {
  const e = daCasa(tipo);
  assert.equal(e.pessoas.length, n);
  assert.equal(Object.values(e.meta.uteis).reduce((a, b) => a + b), tipo === 'republica' ? 99 : 100);
  assert.deepEqual(CD.modelo.limparEstado(e, SEGUNDA).pessoas, e.pessoas);
  const feitas = viver(e, 56);
  assert.ok(feitas.every((f) => f.resp.length), 'sempre tem responsável');
  for (const p of e.pessoas) for (let k = 0; k < 56; k++) {
    const dia = D.somar(SEGUNDA, k);
    const l = feitas.filter((f) => f.hoje === dia && f.resp.includes(p.id));
    const soma = l.reduce((s, f) => s + f.pontos, 0);
    assert.ok(soma <= p.teto[D.fimDeSemana(dia) ? 'fds' : 'uteis'] || l.length === 1, `${p.nome} em ${dia}: ${soma}`);
  }
  const crianca = e.pessoas.find((p) => p.crianca);
  assert.equal(!!crianca, tipo === 'familia');
  if (crianca) {
    const dela = feitas.filter((f) => f.resp.includes(crianca.id));
    assert.ok(dela.length > 10);
    assert.ok(dela.every((f) => f.esforco === 'leve' && f.minutos <= 15));
  }
});
test('trocar de tipo na ida e na volta não perde nomes nem deixa sobra', () => {
  const e = CD.modelo.estadoInicial(SEGUNDA);
  e.pessoas[0].nome = 'Bia';
  for (const tipo of ['familia', 'republica', 'sozinho', 'casal']) CD.casas.ajustarPessoas(e, tipo);
  assert.deepEqual(e.pessoas.map((p) => [p.id, p.nome, p.crianca]), [['p1', 'Bia', false], ['p2', 'Lara', false]]);
  assert.deepEqual(e.meta, CD.modelo.estadoInicial(SEGUNDA).meta);
});
test('criança: tarefa só dela vale mesmo sendo maior, e juntos também', () => {
  const e = daCasa('familia');
  const c = e.pessoas.find((p) => p.crianca).id;
  const t = CD.acoes.salvar(e, tarefa('Arrumar o quarto', { quem: c, minutos: 25, freq: { tipo: 'semanal', dia: 6 } }), op(SEGUNDA));
  assert.deepEqual(t.proxima.resp, [c]);
});

test('busca: sem acento, por palavra, cômodo e atalho', () => {
  const e = casa(modelo());
  CD.compras.acabou(e, 'Café', SEGUNDA);
  e.projetos.push(CD.modelo.limparProjeto({ nome: 'Prateleira', itens: [{ nome: 'Bucha' }] }));
  const b = (x) => CD.busca.buscar(e, x, SEGUNDA, [['mercado', 'Mercado']]);
  assert.deepEqual(b('LOUCA')[0].itens.map((x) => x.nome), ['Lavar a louça']);
  assert.equal(b('louca')[0].itens[0].acao, 'opcoes');
  assert.equal(b('bucha')[0].itens[0].nome, 'Prateleira');
  assert.deepEqual(b('cafe')[0].itens[0].dados, { tela: 'mercado' });
  assert.equal(b('backup baixar').at(-1).itens[0].acao, 'backup');
  assert.ok(b('banheiro')[0].itens.length >= 1);
  assert.deepEqual([b('   '), b('xyzw')], [[], []]);
  e.tarefas[0].pausada = true;
  assert.equal(b('louca')[0].itens[0].acao, 'editar');
});

test('conquistas: semana limpa conta, semana com sobra não, e o que foi ganho fica', () => {
  const X = CD.enfeites;
  const e = casa([tarefa('Louça', { quem: 'p1' })]);
  viver(e, 21);
  const hoje = D.somar(SEGUNDA, 21);
  assert.equal(X.semanas(e, hoje), 3);
  assert.equal(X.semanas(e, D.somar(SEGUNDA, 6)), 0, 'a semana só conta depois de acabar');
  // A quarta semana termina com uma sobra, feita na segunda seguinte.
  for (let k = 21; k < 27; k++) CD.acoes.concluir(e, e.tarefas[0].id, op(D.somar(SEGUNDA, k)));
  assert.equal(X.semanas(e, D.somar(SEGUNDA, 28)), 3);
  CD.acoes.concluir(e, e.tarefas[0].id, op(D.somar(SEGUNDA, 28)));
  assert.equal(X.semanas(e, D.somar(SEGUNDA, 28)), 3);
  const v = X.ver(e, '2027-02-01');
  assert.deepEqual(v.desenhos, ['flores', 'gato']);
  assert.deepEqual(v.proximo, { nome: 'Uma árvore', faltam: 1 });
});
test('conquistas de época: Natal, festa junina, e nada para quem acabou de começar', () => {
  const e = casa([tarefa('Louça', { quem: 'p1' })]);
  assert.deepEqual(CD.enfeites.ver(e, '2027-12-24').desenhos, []);
  viver(e, 7);
  e.tarefas = [];
  assert.ok(CD.enfeites.ver(e, '2027-12-24').desenhos.includes('natal'));
  assert.ok(CD.enfeites.ver(e, '2027-06-24').desenhos.includes('junina'));
  assert.deepEqual(CD.enfeites.ver(e, '2027-09-10').desenhos, ['flores']);
});
test('foto ao concluir é uma escolha da tarefa e sobrevive à limpeza', () => {
  const e = casa([tarefa('Pia', { pedeFoto: true }), tarefa('Lixo')]);
  assert.deepEqual(CD.modelo.limparEstado(e, SEGUNDA).tarefas.map((t) => t.pedeFoto), [true, false]);
});
