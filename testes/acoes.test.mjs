import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, SEGUNDA, casa, tarefa, modelo, excecao, viver } from './base.mjs';
const D = CD.datas;
const A = CD.acoes;
const op = { hoje: SEGUNDA, agora: 0 };
const outro = (id) => (id === 'p1' ? 'p2' : 'p1');
const ocorrencias = (e) => e.historico.map((h) => `${h.tarefa} ${h.vence}`);

test('concluir registra quem fez e cria só uma próxima ocorrência', () => {
  const e = casa([tarefa('Louça')]);
  const [t] = e.tarefas;
  A.concluir(e, t.id, { ...op, por: ['p2'], agora: 1200 });
  assert.equal(e.historico.length, 1);
  assert.deepEqual([e.historico[0].por, e.historico[0].hora, t.ultima], [['p2'], '20:00', { data: SEGUNDA, por: ['p2'] }]);
  assert.equal(t.proxima.data, D.somar(SEGUNDA, 1));
  assert.equal(e.tarefas.length, 1);
});
test('atraso não vira bola de neve: dez dias parados continuam sendo uma tarefa', () => {
  const e = casa([tarefa('Louça')]);
  const hoje = D.somar(SEGUNDA, 10);
  CD.rodizio.revisar(e, { hoje, agora: 0 });
  assert.equal(D.diferenca(e.tarefas[0].proxima.data, hoje), 10, 'continua à mostra com os dias de atraso');
  A.concluir(e, e.tarefas[0].id, { hoje, agora: 0, por: ['p1'] });
  assert.equal(e.historico.length, 1);
  assert.equal(e.tarefas[0].proxima.vence, D.somar(hoje, 1));
});
test('"Hoje não consigo" passa a vez, registra crédito e a compensação aparece', () => {
  const e = casa([tarefa('Louça', { janela: 'noite' }), tarefa('Lixo', { janela: 'noite', minutos: 10 }), tarefa('Roupa', { janela: 'noite', minutos: 15 })]);
  viver(e, 7);
  const hoje = D.somar(SEGUNDA, 7);
  const t = e.tarefas[0];
  const quem = t.proxima.resp[0];
  const antes = CD.equilibrio.espaco(e, hoje)[quem];
  const r = A.naoConsigo(e, t.id, 'passar', { hoje, agora: 0 });
  assert.equal(r.passou, true);
  assert.deepEqual(t.proxima.resp, [outro(quem)]);
  assert.deepEqual(e.creditos.map((c) => [c.de, c.para, c.saldo]), [[quem, outro(quem), 2]]);
  assert.ok(CD.equilibrio.espaco(e, hoje)[quem] > antes, 'quem passou agora tem mais espaço na conta');
  const depois = viver(e, 7, { inicio: hoje });
  const pts = (id) => depois.filter((f) => f.resp[0] === id && f.id !== t.id).reduce((s, f) => s + f.pontos, 0);
  assert.equal(e.creditos[0].saldo, 0, 'o crédito é quitado');
  assert.ok(pts(quem) > 0);
  const m = CD.equilibrio.medir(e, SEGUNDA, D.somar(hoje, 6));
  assert.ok(Math.abs(m.pessoas.p1.feito - m.pessoas.p1.alvo) <= 4, 'e a divisão volta ao combinado');
});
test('o próximo que os dois podem fazer vai para quem deve o favor, com o motivo', () => {
  const e = casa([tarefa('Louça', { janela: 'noite' })]);
  const quem = e.tarefas[0].proxima.resp[0];
  A.naoConsigo(e, e.tarefas[0].id, 'passar', op);
  const nova = A.salvar(e, tarefa('Lixo', { janela: 'noite', minutos: 10 }), op);
  assert.deepEqual(nova.proxima.resp, [quem]);
  assert.equal(nova.proxima.motivo.cod, 'credito');
});
test('se o outro não pode hoje, a tarefa é reagendada em vez de despejada nele', () => {
  const e = casa([tarefa('Faxina', { esforco: 'pesado', minutos: 40, janela: 'noite', freq: { tipo: 'semanal', dia: 1 } })]);
  const [t] = e.tarefas;
  assert.deepEqual(t.proxima.resp, ['p1'], 'pesada à noite não vai para quem chega às 20h');
  assert.equal(A.alternativas(e, t.id, op).passar, null);
  const r = A.naoConsigo(e, t.id, 'passar', op);
  assert.equal(r.passou, false);
  assert.ok(t.proxima.data > SEGUNDA);
  assert.equal(e.creditos.length, 0, 'ficou com a mesma pessoa: ninguém deve nada');
});
test('trocar duas vezes volta ao começo, sem crédito sobrando', () => {
  const e = casa([tarefa('Louça', { janela: 'noite' })]);
  const [t] = e.tarefas;
  const [quem] = t.proxima.resp;
  A.trocar(e, t.id, op);
  assert.deepEqual([t.proxima.resp[0], e.creditos.length], [outro(quem), 1]);
  A.trocar(e, t.id, op);
  assert.deepEqual([t.proxima.resp[0], e.creditos.length], [quem, 0]);
});
test('quem passou a vez e acabou fazendo não fica devendo', () => {
  const e = casa([tarefa('Louça', { janela: 'noite' })]);
  const [quem] = e.tarefas[0].proxima.resp;
  A.trocar(e, e.tarefas[0].id, op);
  A.concluir(e, e.tarefas[0].id, { ...op, por: [quem] });
  assert.equal(e.creditos.length, 0);
});
test('trocas, passes, adiamentos e pulos não duplicam nem perdem ocorrência', () => {
  const e = casa(modelo());
  const total = e.tarefas.length;
  let semente = 7;
  const sorte = (n) => (semente = (semente * 1103515245 + 12345) % 2147483648) % n;
  for (let k = 0; k < 90; k++) {
    const hoje = D.somar(SEGUNDA, k);
    const o = { hoje, agora: 0 };
    CD.rodizio.revisar(e, o);
    for (const t of CD.equilibrio.abertas(e).filter((x) => x.proxima.data <= hoje)) {
      const vence = t.proxima.vence;
      const feitas = e.historico.length;
      const acao = sorte(10);
      if (acao === 0) A.trocar(e, t.id, o);
      if (acao === 1) A.naoConsigo(e, t.id, 'passar', o);
      if (acao === 2) A.naoConsigo(e, t.id, 'reagendar', o);
      if (acao === 3) A.adiar(e, t.id, D.somar(hoje, 1 + sorte(4)), o);
      if (acao <= 3) { assert.equal(t.proxima.vence, vence, 'a mesma ocorrência, em outra data ou outras mãos'); assert.equal(e.historico.length, feitas); continue; }
      if (acao === 4) A.pular(e, t.id, o);
      else A.concluir(e, t.id, { ...o, por: t.proxima.resp.length ? t.proxima.resp : ['p1'] });
      assert.equal(e.historico.length, feitas + 1);
      assert.ok(t.proxima.vence > vence || ['intervalo', 'meses'].includes(t.freq.tipo));
    }
  }
  assert.equal(e.tarefas.length, total);
  assert.ok(e.tarefas.every((t) => t.proxima), 'toda tarefa continua com uma próxima vez');
  assert.equal(new Set(ocorrencias(e)).size, e.historico.length, 'cada ocorrência aparece uma vez no histórico');
  const m = CD.equilibrio.medir(e, D.somar(SEGUNDA, 62), D.somar(SEGUNDA, 89));
  assert.ok(Math.abs(m.pessoas.p1.feito - m.pessoas.p1.alvo) / m.total < 0.06, 'e a divisão continua perto do combinado');
});
test('pular não pune: sem esforço, sem crédito e com a próxima na data normal', () => {
  const e = casa([tarefa('Banheiro', { freq: { tipo: 'semanal', dia: 1 } })]);
  A.trocar(e, e.tarefas[0].id, op);
  A.pular(e, e.tarefas[0].id, op);
  assert.equal(CD.equilibrio.medir(e, SEGUNDA, SEGUNDA).total, 0);
  assert.equal(e.creditos.length, 0);
  assert.equal(e.tarefas[0].proxima.vence, D.somar(SEGUNDA, 7));
});
test('adiar respeita a data escolhida e avisa quando ela está cheia', () => {
  const e = casa([tarefa('A', { minutos: 80 }), tarefa('B', { minutos: 80, freq: { tipo: 'unica', data: SEGUNDA }, quem: 'p2' })], (x) => { x.excecoes.push(excecao('p2', 'viagem', '2027-01-06')); });
  const b = e.tarefas[1];
  A.adiar(e, b.id, '2027-01-06', op);
  assert.deepEqual([b.proxima.data, b.proxima.aviso], ['2027-01-06', 'apertado']);
  A.adiar(e, b.id, '2027-01-09', op);
  assert.deepEqual([b.proxima.data, b.proxima.aviso, b.proxima.resp], ['2027-01-09', '', ['p2']]);
});
test('empurrar o que atrasou para sábado respeita o teto e transborda para os dias seguintes', () => {
  const e = casa(Array.from({ length: 10 }, (_, k) => tarefa(`T${k}`, { minutos: 40, freq: { tipo: 'semanal', dia: 1 } })));
  const hoje = '2027-01-14';
  assert.equal(A.atrasadas(e, hoje).length, 10);
  assert.equal(A.aliviar(e, hoje).total, 10, 'com tanta coisa acumulada, o app sugere aliviar');
  const r = A.empurrar(e, '2027-01-16', { hoje, agora: 0 });
  assert.equal(r.total, 10);
  assert.equal(A.atrasadas(e, hoje).length, 0);
  assert.ok(Object.keys(r.destino).length > 1 && r.destino['2027-01-16'] > 0, JSON.stringify(r.destino));
  for (const p of e.pessoas) for (const d of Object.keys(r.destino)) {
    const pts = e.tarefas.filter((t) => t.proxima.data === d && t.proxima.resp.includes(p.id)).reduce((s, t) => s + CD.equilibrio.pontos(t), 0);
    assert.ok(pts <= CD.equilibrio.teto(e, p, d), `${p.nome} ${d} ${pts}`);
  }
});
test('pausar tira do quadro; retomar volta sem atraso acumulado', () => {
  const e = casa([tarefa('Louça')]);
  A.pausar(e, e.tarefas[0].id, true, op);
  assert.equal(CD.equilibrio.abertas(e).length, 0);
  const hoje = D.somar(SEGUNDA, 30);
  A.pausar(e, e.tarefas[0].id, false, { hoje, agora: 0 });
  assert.equal(e.tarefas[0].proxima.data, hoje);
});
test('editar o nome não mexe na agenda; editar a frequência refaz', () => {
  const e = casa([tarefa('Louça'), tarefa('Vidros', { freq: { tipo: 'semanal', dia: 6 } })]);
  const t = e.tarefas[1];
  const antes = JSON.stringify(t.proxima);
  A.salvar(e, { id: t.id, nome: 'Limpar os vidros' }, op);
  assert.equal(JSON.stringify(t.proxima), antes);
  A.salvar(e, { id: t.id, freq: { tipo: 'semanal', dia: 0 } }, op);
  assert.equal(t.proxima.vence, D.somar(SEGUNDA, 6));
  assert.equal(e.tarefas.length, 2);
});

/* ---------- Modos ---------- */
test('só 10 minutos: nunca passa do tempo e começa pelo que atrasou', () => {
  const e = casa(modelo());
  const hoje = D.somar(SEGUNDA, 2);
  for (const min of [5, 10, 20, 30]) for (const agora of [480, 780, 900, 1230]) for (const p of ['p1', 'p2']) {
    const r = CD.modos.montarRapido(e, p, min, { hoje, agora });
    assert.ok(r.total <= min && r.itens.every((i) => i.minutos <= min));
    assert.equal(r.total, r.itens.reduce((s, i) => s + i.minutos, 0));
  }
  assert.equal(CD.modos.montarRapido(e, 'p1', 30, { hoje, agora: 1230 }).itens[0].porque, 'atrasada');
});
test('mutirão cabe no tempo de cada um e deixa de fora quem viajou', () => {
  const e = casa(modelo());
  const { itens } = CD.modos.montarMutirao(e, { p1: 60, p2: 30 }, op);
  const soma = (id) => itens.filter((i) => i.por === id).reduce((s, i) => s + i.minutos, 0);
  assert.ok(soma('p1') <= 60 && soma('p2') <= 30 && soma('p1') > soma('p2') && soma('p2') > 0);
  e.excecoes.push(excecao('p2', 'viagem', SEGUNDA));
  assert.ok(CD.modos.montarMutirao(e, { p1: 60, p2: 30 }, op).itens.every((i) => i.por === 'p1'));
});

test('editar uma tarefa de uma vez só, já feita, não a traz de volta; data nova traz', () => {
  const e = casa([tarefa('Montar a estante', { freq: { tipo: 'unica', data: SEGUNDA }, quem: 'p1' })]);
  const [t] = e.tarefas;
  const op = { hoje: SEGUNDA, agora: 0 };
  CD.acoes.concluir(e, t.id, op);
  assert.equal(t.proxima, null);
  CD.acoes.salvar(e, { id: t.id, nome: 'Montar a estante da sala', minutos: 40 }, op);
  assert.deepEqual([t.nome, t.minutos, t.proxima], ['Montar a estante da sala', 40, null]);
  CD.acoes.salvar(e, { id: t.id, freq: { tipo: 'unica', data: CD.datas.somar(SEGUNDA, 3) } }, op);
  assert.equal(t.proxima.vence, CD.datas.somar(SEGUNDA, 3));
});
test('mudar a frequência no dia em que foi feita não marca de novo para hoje', () => {
  const e = casa([tarefa('Pia', { freq: { tipo: 'semanal', dia: 1 }, quem: 'p1' })]);
  const [t] = e.tarefas;
  const op = { hoje: SEGUNDA, agora: 0 };
  assert.equal(t.proxima.data, SEGUNDA);
  CD.acoes.concluir(e, t.id, op);
  CD.acoes.salvar(e, { id: t.id, freq: { tipo: 'diaria' } }, op);
  assert.equal(t.proxima.vence, CD.datas.somar(SEGUNDA, 1));
});
