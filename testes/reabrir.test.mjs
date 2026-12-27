/* Reabrir e corrigir uma tarefa já feita: volta uma vez só, com as contas certas. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, viver, modelo, SEGUNDA } from './base.mjs';
const D = CD.datas;
const A = CD.acoes;
const dia = (n) => D.somar(SEGUNDA, n);
const op = (n = 0, agora = 600) => ({ hoje: dia(n), agora, eu: 'p1' });
const feito = (e, t, n, por = ['p1'], agora = 600) => { A.concluir(e, t.id, { hoje: dia(n), agora, por }); return e.historico.find((h) => h.tarefa === t.id && h.data === dia(n) && h.tipo === 'feito'); };
const uma = (extra, mudar) => { const e = casa([tarefa('Louça', extra)], mudar); return [e, e.tarefas[0]]; };
const pontos = (e, n = 0) => CD.equilibrio.medir(e, dia(n - 27), dia(n));
/** Sobrevive a salvar e abrir sem mudar nada. */
const inteiro = (e, n = 0) => assert.deepEqual(JSON.parse(JSON.stringify(CD.modelo.limparEstado(e, dia(n)))), JSON.parse(JSON.stringify(e)));
/** Nenhum vencimento vale duas vezes, nem o que está aberto repete um já feito. */
function semRepetir(e) {
  for (const t of e.tarefas) {
    const v = e.historico.filter((h) => h.tarefa === t.id && h.tipo !== 'reaberta').map((h) => h.vence);
    if (t.proxima) v.push(t.proxima.vence);
    assert.equal(new Set(v).size, v.length, `${t.nome}: ${v}`);
  }
}

test('reabrir a de hoje: volta para hoje, sai das contas, e concluir de novo agenda uma vez só', () => {
  const [e, t] = uma();
  const h = feito(e, t, 0);
  assert.equal(t.proxima.vence, dia(1));
  assert.equal(A.reabrir(e, h.id, op()), t);
  assert.deepEqual([t.proxima.data, t.proxima.vence, t.ultima], [dia(0), dia(0), null]);
  assert.ok(t.proxima.resp.length && CD.resumos.textoMotivo(e, t.proxima, dia(0)));
  assert.equal(pontos(e).total, 0);
  assert.equal(h.tipo, 'reaberta');
  assert.deepEqual(CD.resumos.notas(e, h, dia(0)), ['feita por Patrick, reaberta por Patrick hoje']);
  assert.equal(A.reabrir(e, h.id, op()), null, 'só reabre uma vez');
  inteiro(e);
  const de = feito(e, t, 0, ['p2']);
  assert.equal(e.historico.length, 1, 'o mesmo registro');
  assert.match(CD.resumos.notas(e, de, dia(0))[0], /^antes, feita por Patrick hoje às 10:00 e reaberta por Patrick hoje$/);
  assert.equal(t.proxima.vence, dia(1));
  assert.equal(pontos(e).pessoas.p2.vezes, 1);
  semRepetir(e);
  inteiro(e);
});
test('reabrir a de ontem: a vez de hoje dá lugar a ela; na data original, aparece atrasada', () => {
  for (const original of [false, true]) {
    const [e, t] = uma();
    const h = feito(e, t, 0);
    A.reabrir(e, h.id, { ...op(1), original });
    assert.equal(t.proxima.data, dia(original ? 0 : 1));
    assert.equal(A.atrasadas(e, dia(1)).length, original ? 1 : 0);
    CD.rodizio.revisar(e, op(1));
    assert.equal(t.proxima.data, dia(original ? 0 : 1), 'conferir o dia não muda isso');
    feito(e, t, 1);
    assert.equal(t.proxima.vence, dia(2));
    semRepetir(e);
  }
});
test('reabrir uma antiga, com outras feitas depois, em toda frequência', () => {
  for (const freq of [{ tipo: 'diaria' }, { tipo: 'dias', dias: [1, 4] }, { tipo: 'intervalo', n: 3 }, { tipo: 'semanal', dia: 1 }, { tipo: 'quinzenal', dia: 1 }, { tipo: 'mensal', dia: 4 }, { tipo: 'meses', n: 1 }]) {
    const e = casa([tarefa('Louça', { freq })]);
    viver(e, 90);
    const [t] = e.tarefas;
    const n = e.historico.length;
    const h = e.historico[0];
    const depois = structuredClone(e.historico.slice(1));
    A.reabrir(e, h.id, op(90));
    assert.equal(t.proxima.vence, h.vence);
    assert.equal(t.proxima.data, dia(90), freq.tipo);
    assert.deepEqual(e.historico.slice(1), depois);
    assert.deepEqual(t.ultima.data, depois.at(-1).data);
    A.concluir(e, t.id, { ...op(90), por: ['p1'] });
    assert.equal(e.historico.length, n);
    assert.ok(t.proxima.vence > dia(90), freq.tipo);
    semRepetir(e);
    inteiro(e, 90);
  }
});
test('adiantada no mesmo dia: reabrir a primeira e refazer não repete a segunda', () => {
  const [e, t] = uma();
  const h = feito(e, t, 0);
  A.concluir(e, t.id, { ...op(), por: ['p1'] }); // a de terça, já na segunda
  assert.equal(t.proxima.vence, dia(2));
  A.reabrir(e, h.id, op());
  feito(e, t, 0);
  assert.equal(t.proxima.vence, dia(2));
  semRepetir(e);
});
test('de uma vez só volta sem recriar, e some de novo ao concluir', () => {
  const [e, t] = uma({ freq: { tipo: 'unica', data: SEGUNDA } });
  const h = feito(e, t, 0);
  assert.equal(t.proxima, null);
  A.reabrir(e, h.id, op(3));
  assert.equal(t.proxima.data, dia(3));
  assert.equal(e.tarefas.length, 1);
  feito(e, t, 3);
  assert.equal(t.proxima, null);
});
test('manutenção volta vencida, e a última vez sai do histórico que restou', () => {
  const [e, t] = uma({ freq: { tipo: 'meses', n: 1 }, manutencao: true });
  const vence = t.proxima.data;
  A.concluir(e, t.id, { hoje: vence, agora: 600, por: ['p1'] });
  const segunda = t.proxima.data;
  A.concluir(e, t.id, { hoje: D.somar(segunda, 2), agora: 600, por: ['p2'] });
  const hoje = D.somar(segunda, 5);
  A.reabrir(e, e.historico[1].id, { hoje, agora: 600, eu: 'p1' });
  assert.equal(t.proxima.data, segunda);
  assert.deepEqual(t.ultima, { data: vence, por: ['p1'] });
  A.concluir(e, t.id, { hoje, agora: 600, por: ['p1'] });
  assert.equal(t.proxima.vence, D.somarMeses(hoje, 1));
});
test('pulada, extra do mutirão e tarefa excluída também voltam', () => {
  const [e, t] = uma();
  A.pular(e, t.id, op());
  A.reabrir(e, e.historico[0].id, op());
  assert.equal(t.proxima.data, dia(0));
  assert.match(CD.resumos.notas(e, e.historico[0], dia(0))[0], /^pulada, reaberta/);
  A.registrarExtra(e, { nome: 'Vidros', comodo: 'sala', minutos: 20, esforco: 'medio', por: 'p2' }, op());
  const x = e.historico.find((h) => h.nome === 'Vidros');
  const nova = A.reabrir(e, x.id, op());
  assert.deepEqual([nova.freq.tipo, nova.esforco, nova.minutos, nova.proxima.data], ['unica', 'medio', 20, dia(0)]);
  const h = feito(e, t, 0);
  A.excluir(e, t.id);
  assert.equal(A.reabrir(e, h.id, op()).nome, 'Louça');
  assert.equal(e.tarefas.length, 2);
  inteiro(e);
});
test('registro antigo, de nome sorteado, reabre e refaz sem repetir', () => {
  const [e, t] = uma();
  const h = feito(e, t, 0);
  h.id = 'sorteado123';
  delete h.quando;
  A.reabrir(e, h.id, op());
  feito(e, t, 0);
  assert.deepEqual(e.historico.map((x) => x.tipo).sort(), ['feito', 'reaberta']);
  assert.equal(t.proxima.vence, dia(1));
  assert.ok(e.historico.every((x) => !x.pendente));
  semRepetir(e);
});
test('pausada volta ao quadro; ninguém pode hoje, vai para o primeiro dia que cabe e diz por quê', () => {
  const [e, t] = uma();
  const h = feito(e, t, 0);
  A.pausar(e, t.id, true, op());
  e.excecoes.push(...['p1', 'p2'].map((p) => ({ id: `x${p}`, pessoa: p, tipo: 'viagem', de: dia(1), ate: dia(2), janelas: null, chega: '' })));
  A.reabrir(e, h.id, op(1));
  assert.equal(t.pausada, false);
  assert.equal(t.proxima.data, dia(3));
  assert.match(CD.resumos.textoMotivo(e, t.proxima, dia(1)), /Era hoje/);
});

test('favor: reabrir desfaz o que a conclusão gerou e devolve o que ela abateu', () => {
  const e = casa([tarefa('Louça'), tarefa('Lixo', { minutos: 10 })]);
  const [t, l] = e.tarefas;
  t.proxima.resp = ['p2'];
  A.creditar(e, t, 'p2', 'p1', dia(0)); // o Patrick assumiu a vez da Lara
  const h = feito(e, t, 0);
  assert.equal(e.creditos[0].saldo, 2);
  const h2 = feito(e, l, 0, ['p2']); // e ela já compensou um ponto
  assert.equal(e.creditos[0].saldo, 1);
  A.reabrir(e, h2.id, op());
  assert.equal(e.creditos[0].saldo, 2, 'o abatimento volta');
  A.reabrir(e, h.id, op());
  assert.deepEqual(e.creditos, [], 'o favor não aconteceu');
  inteiro(e);
});
test('favor: corrigir quem fez tira e devolve o crédito certo', () => {
  const [e, t] = uma();
  A.creditar(e, t, 'p2', 'p1', dia(0));
  const h = feito(e, t, 0, ['p2']); // marcada na Lara por engano
  assert.equal(e.creditos.length, 0);
  A.corrigir(e, h.id, { por: ['p1'], data: h.data, hora: h.hora }, op());
  assert.equal(e.creditos[0].saldo, 2);
  inteiro(e);
  A.corrigir(e, h.id, { por: ['p2'], data: h.data, hora: h.hora }, op());
  assert.equal(e.creditos.length, 0);
});

test('corrigir quem fez: os pontos mudam de pessoa, o total da casa não', () => {
  const e = casa(modelo());
  viver(e, 28);
  const antes = pontos(e, 27);
  const h = e.historico.findLast((x) => x.por.length === 1 && x.por[0] === 'p1');
  const n = e.historico.length;
  A.corrigir(e, h.id, { por: ['p2'], data: h.data, hora: h.hora }, op(27));
  const depois = pontos(e, 27);
  assert.equal(depois.total, antes.total);
  assert.equal(depois.pessoas.p1.feito, antes.pessoas.p1.feito - h.pontos);
  assert.equal(depois.pessoas.p2.feito, antes.pessoas.p2.feito + h.pontos);
  assert.equal(depois.pessoas.p1.alvo, antes.pessoas.p1.alvo);
  assert.equal(e.historico.length, n);
  assert.match(CD.resumos.notas(e, h, dia(27))[0], /^corrigida por Patrick hoje \(antes: Patrick, /);
  semRepetir(e);
  inteiro(e, 27);
});
test('corrigir a data: a última vez e a próxima acompanham, sem duplicar', () => {
  const [e, t] = uma({ freq: { tipo: 'intervalo', n: 3 } });
  const h = feito(e, t, 2);
  assert.equal(t.proxima.vence, dia(5));
  A.corrigir(e, h.id, { por: h.por, data: dia(1), hora: '20:15' }, op(2));
  assert.deepEqual([h.data, h.hora, h.janela, t.ultima.data, t.proxima.vence], [dia(1), '20:15', 'noite', dia(1), dia(4)]);
  semRepetir(e);
  assert.equal(A.corrigir(e, h.id, { por: h.por, data: dia(1), hora: '20:15' }, op(2)), null, 'nada mudou');
  assert.equal(A.corrigir(e, h.id, { por: h.por, data: dia(3), hora: '' }, op(2)), null, 'nem no futuro');
  assert.equal(A.corrigir(e, h.id, { por: [], data: dia(1), hora: '' }, op(2)), null, 'nem sem ninguém');
  // Diária atrasada, feita ontem e marcada só hoje: a de hoje volta a existir.
  const [f, d] = uma();
  const g = feito(f, d, 1);
  assert.equal(d.proxima.vence, dia(2));
  A.corrigir(f, g.id, { por: g.por, data: dia(0), hora: '' }, op(1));
  assert.equal(d.proxima.vence, dia(1));
});
test('corrigir uma antiga não mexe na próxima nem na última vez', () => {
  const e = casa([tarefa('Louça')]);
  viver(e, 10);
  const [t] = e.tarefas;
  const antes = JSON.stringify([t.proxima, t.ultima]);
  const h = e.historico[2];
  A.corrigir(e, h.id, { por: ['p1', 'p2'], data: dia(1), hora: '09:00' }, op(9));
  assert.equal(JSON.stringify([t.proxima, t.ultima]), antes);
  semRepetir(e);
});
test('corrigir com outra vez reaberta no quadro não tira a reaberta do lugar', () => {
  const [e, t] = uma();
  const [h0, h1] = [feito(e, t, 0), feito(e, t, 1)];
  A.reabrir(e, h0.id, op(1));
  A.corrigir(e, h1.id, { por: ['p2'], data: dia(0), hora: '' }, op(1));
  assert.equal(t.proxima.vence, dia(0));
  assert.equal(h0.pendente, 'hoje');
  semRepetir(e);
});

test('conquista ganha não se perde, mas a sequência reflete a realidade', () => {
  const [e] = uma();
  viver(e, 28);
  const hoje = dia(28);
  const antes = CD.enfeites.ver(e, hoje);
  assert.equal(antes.semanas, 4);
  const seq = CD.resumos.sequencia(e, hoje);
  A.reabrir(e, e.historico[8].id, { ...op(28), original: true });
  assert.ok(CD.enfeites.semanas(e, hoje) < 4);
  assert.deepEqual(CD.enfeites.ver(e, hoje), antes);
  assert.ok(CD.resumos.sequencia(e, hoje) < seq);
  const { dados } = CD.modelo.lerBackup(CD.modelo.criarBackup(e, ''), hoje);
  assert.equal(dados.conquistas, 4);
});
test('reaberta não vira sugestão, nem atraso, nem número do mês', () => {
  const e = casa([tarefa('Quintal', { freq: { tipo: 'semanal', dia: 1 }, quem: 'p1' })]);
  const [t] = e.tarefas;
  for (let k = 0; k < 4; k++) A.concluir(e, t.id, { hoje: D.somar(t.proxima.vence, 1), agora: 600, por: ['p1'] });
  assert.ok(CD.insights.deHoje(e, dia(27)));
  for (const h of e.historico.slice(0, 2)) A.reabrir(e, h.id, op(27));
  assert.equal(CD.insights.deHoje(e, dia(27)), null);
  assert.equal(CD.resumos.maisAtrasadas(e)[0].vezes, 2);
  assert.equal(CD.resumos.doMes(e, '2027-01').tarefas, 2);
  assert.equal(CD.perfis.recorte(e, 'p1').historico.length, 4, 'continua no Histórico');
});
