/* O detalhe do dia: o que aparece, o que dá para mover, a frase da semana e os feriados. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, excecao, viver, SEGUNDA } from './base.mjs';
const D = CD.datas;
const X = CD.dias;
const op = { hoje: SEGUNDA, agora: 0 };
const dia = (k) => D.somar(SEGUNDA, k);
const umaVez = (nome, k, extra = {}) => tarefa(nome, { freq: { tipo: 'unica', data: dia(k) }, ...extra });
const achar = (e, nome) => e.tarefas.find((t) => t.nome === nome);
const ver = (e, k, o = op) => X.itens(e, dia(k), o, CD.rodizio.projetar(e, 14, o));
const livres = (e) => { for (const p of e.pessoas) p.rotina = CD.disponibilidade.rotinaModelo('livre'); };
const por = (e, nome, resp, janela = 'tarde') => Object.assign(achar(e, nome).proxima, { resp: [resp], janela });

test('o dia junta pendentes, feitas, puladas e adiadas, cada uma uma vez', () => {
  const e = casa([umaVez('A', 0), umaVez('B', 0), umaVez('C', 0), umaVez('D', 0)], livres);
  CD.acoes.concluir(e, achar(e, 'A').id, { ...op, por: ['p1'] });
  CD.acoes.pular(e, achar(e, 'B').id, op);
  CD.acoes.adiar(e, achar(e, 'C').id, dia(2), op);
  assert.deepEqual(ver(e, 0).map((x) => `${x.nome} ${x.tipo}`).sort(), ['A feita', 'B pulada', 'C adiada', 'D pendente']);
  assert.deepEqual(ver(e, 2).map((x) => `${x.nome} ${x.tipo}`), ['C pendente']);
  assert.match(CD.resumos.textoMotivo(e, achar(e, 'C').proxima, SEGUNDA), /Era hoje; vocês adiaram\./);
});
test('pular ou adiantar uma de outro dia aparece no dia dela, sem repetir', () => {
  const e = casa([umaVez('Vidros', 3), umaVez('Forno', 3)], livres);
  CD.acoes.pular(e, achar(e, 'Vidros').id, op);
  CD.acoes.levar(e, achar(e, 'Forno').id, X.encaixe(e, achar(e, 'Forno').id, SEGUNDA, op).lugar, op);
  assert.deepEqual(ver(e, 0).map((x) => `${x.nome} ${x.tipo}`), ['Forno pendente']);
  assert.deepEqual(ver(e, 3).map((x) => `${x.nome} ${x.tipo}`), ['Vidros pulada']);
});
test('só a vez que está no quadro aceita ações; as repetições previstas, não', () => {
  const e = casa([tarefa('Louça')], livres);
  assert.deepEqual([0, 1, 2].map((k) => ver(e, k)[0].aberta), [true, false, false]);
  CD.acoes.concluir(e, achar(e, 'Louça').id, { ...op, por: ['p1'] });
  assert.deepEqual([0, 1, 2].map((k) => ver(e, k).at(-1).aberta), [undefined, true, false]);
});
test('dia passado: o que foi feito, e o que ficou aberto', () => {
  const e = casa([umaVez('A', 0), umaVez('B', 0)], livres);
  CD.acoes.concluir(e, achar(e, 'A').id, { ...op, por: ['p1'] });
  const amanha = { hoje: dia(1), agora: 0 };
  assert.deepEqual(ver(e, 0, amanha).map((x) => `${x.nome} ${x.tipo}`), ['B atrasada', 'A feita']);
  assert.deepEqual(X.itens(e, dia(1), amanha, CD.rodizio.projetar(e, 7, amanha)).map((x) => x.tipo), ['atrasada']);
});
test('o detalhe mostra tudo o que a previsão tem', () => {
  const e = casa(Array.from({ length: 12 }, (_, k) => umaVez(`T${k}`, 5, { minutos: 5 })), livres);
  assert.equal(ver(e, 5).length, 12);
});

test('levar para um dia que cabe mantém a pessoa e fica valendo como escolha', () => {
  const e = casa([umaVez('Pano', 1)], livres);
  por(e, 'Pano', 'p1');
  const t = achar(e, 'Pano');
  const { lugar } = X.encaixe(e, t.id, dia(3), op);
  CD.acoes.levar(e, t.id, lugar, op);
  assert.deepEqual([t.proxima.data, t.proxima.resp, t.proxima.fixo, t.proxima.motivo.cod], [dia(3), ['p1'], true, 'escolhida']);
  CD.rodizio.revisar(e, op);
  assert.equal(t.proxima.data, dia(3));
  assert.equal(e.creditos.length, 0);
});
test('em dia de viagem: avisa, sugere quem pode e o próximo dia, e não deixa forçar', () => {
  const e = casa([umaVez('Pano', 1)], (x) => { livres(x); x.excecoes = [excecao('p1', 'viagem', dia(3), dia(4))]; });
  por(e, 'Pano', 'p1');
  const t = achar(e, 'Pano');
  const r = X.encaixe(e, t.id, dia(3), op);
  assert.deepEqual([r.lugar, r.por, r.outro.resp, r.outro.data, r.depois.resp, r.depois.data, r.forcar], [undefined, 'fora', ['p2'], dia(3), ['p1'], dia(5), false]);
  CD.acoes.levar(e, t.id, r.outro, op);
  assert.deepEqual([t.proxima.resp, t.proxima.motivo.cod, e.creditos.length], [['p2'], 'trocada', 1]);
});
test('em dia no teto: diz o motivo, e mover mesmo assim fica', () => {
  const e = casa([umaVez('Cheia', 3, { quem: 'p1', minutos: 80 }), umaVez('Pano', 1, { quem: 'p1' })], livres);
  const t = achar(e, 'Pano');
  const r = X.encaixe(e, t.id, dia(3), op);
  assert.deepEqual([r.por, r.outro, r.forcar], ['teto', null, true]);
  assert.ok(r.depois.data > dia(3));
  CD.acoes.levar(e, t.id, { data: dia(3), janela: 'tarde', resp: ['p1'], aviso: 'apertado' }, op);
  CD.rodizio.revisar(e, op);
  assert.deepEqual([t.proxima.data, t.proxima.resp], [dia(3), ['p1']]);
});
test('mover não cria outra vez: segue uma só, com o mesmo nome no histórico', () => {
  const e = casa([tarefa('Louça', { freq: { tipo: 'semanal', dia: 2 } })], livres);
  const t = achar(e, 'Louça');
  const nome = CD.acoes.idDaVez(t, t.proxima);
  CD.acoes.levar(e, t.id, X.encaixe(e, t.id, dia(3), op).lugar, op);
  assert.equal(CD.acoes.idDaVez(t, t.proxima), nome);
  assert.equal([0, 1, 2, 3, 4, 5, 6].flatMap((k) => X.pendentes(ver(e, k))).length, 1);
});

test('a sugestão alivia quem está pesado, e aplicar resolve sem inverter', () => {
  const e = casa([umaVez('Pano', 2, { minutos: 40 }), umaVez('Forno', 2, { minutos: 40 })], livres);
  por(e, 'Pano', 'p1'); por(e, 'Forno', 'p1', 'noite');
  const s = X.sugestao(e, op, CD.rodizio.projetar(e, 7, op));
  assert.deepEqual([s.data, s.de, s.para], [dia(2), 'p1', 'p2']);
  assert.ok(CD.acoes.passarPara(e, s.tarefa, s.para, op));
  assert.deepEqual(e.tarefas.map((t) => t.proxima.resp[0]).sort(), ['p1', 'p2']);
  assert.equal(X.sugestao(e, op, CD.rodizio.projetar(e, 7, op)), null);
});
test('a sugestão não mexe no que alguém escolheu à mão', () => {
  const e = casa([umaVez('Pano', 2, { minutos: 90 })], livres);
  por(e, 'Pano', 'p1');
  achar(e, 'Pano').proxima.fixo = true;
  assert.equal(X.sugestao(e, op, CD.rodizio.projetar(e, 7, op)), null);
});
test('a semana em uma frase', () => {
  const e = casa([umaVez('A', 5, { minutos: 60 }), umaVez('B', 1), umaVez('C', 2)], livres);
  const dias = Array.from({ length: 7 }, (_, k) => ({ data: dia(k), l: X.pendentes(ver(e, k)) }));
  assert.equal(X.frase(e, dias, SEGUNDA), 'Semana leve: 3 tarefas, sábado é o dia cheio.');
  assert.equal(X.frase(e, dias.map((d) => ({ ...d, l: [] })), SEGUNDA), 'Semana livre: nada marcado.');
});

test('casa nova não afirma equilíbrio: só com os dois lados ou duas semanas completas', () => {
  const e = casa([tarefa('Louça', { minutos: 60, quem: 'p1' })], livres);
  const tom = (hoje) => CD.resumos.fraseEquilibrio(e, hoje).tom;
  assert.equal(tom(SEGUNDA), 'comeco');
  viver(e, 13);
  assert.equal(tom(dia(12)), 'comeco', 'só um lado, e a segunda semana ainda não acabou');
  assert.notEqual(tom(dia(14)), 'comeco', 'duas semanas completas já comparam');
  const f = casa([tarefa('Louça', { minutos: 60, quem: 'p1' }), tarefa('Pano', { minutos: 60, quem: 'p2' })], livres);
  viver(f, 2);
  assert.notEqual(CD.resumos.fraseEquilibrio(f, dia(1)).tom, 'comeco', 'os dois lados já registraram');
});

test('feriados nacionais, com a Sexta-feira Santa calculada', () => {
  assert.deepEqual([2024, 2025, 2026, 2027, 2038].map(CD.feriados.pascoa), ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']);
  assert.deepEqual(['2027-03-26', '2026-12-25', '2027-09-07', '2027-09-08'].map(CD.feriados.feriado), ['Sexta-feira Santa', 'Natal', 'Independência', '']);
});
test('aniversário: vai no backup, ignora o que não é data, e não muda a distribuição', () => {
  const e = casa([tarefa('Louça')]);
  const antes = JSON.stringify(CD.rodizio.projetar(e, 14, op));
  e.pessoas[0].aniversario = '01-06';
  e.pessoas[1].aniversario = '02-29';
  assert.equal(JSON.stringify(CD.rodizio.projetar(e, 14, op)), antes);
  const volta = CD.modelo.lerBackup(CD.modelo.criarBackup(e, ''), SEGUNDA).dados;
  assert.deepEqual(volta.pessoas.map((p) => p.aniversario), ['01-06', '02-29']);
  assert.deepEqual(CD.feriados.aniversarios(volta, '2027-01-06').map((p) => p.id), ['p1']);
  assert.deepEqual(['2027-02-28', '2028-02-28', '2028-02-29'].map((d) => CD.feriados.aniversarios(volta, d).length), [1, 0, 1]);
  assert.equal(CD.modelo.limparPessoa({ aniversario: '13-45' }, 0).aniversario, '');
});
test('o texto do dia traz a rotina, os períodos e só o que foi pedido', () => {
  const e = casa([umaVez('Pano', 0, { minutos: 30 })], livres);
  por(e, 'Pano', 'p1');
  CD.rotina.definir(e, { pessoa: 'p2', data: SEGUNDA, tipo: 'presencial', sai: '08:00', chega: '20:00' }, op);
  const l = ver(e, 0);
  assert.equal(X.texto(e, SEGUNDA, l, { nomes: true, tempo: true }), '*Casa em Dia: seg, 4/01*\nLara fora de casa, das 08:00 às 20:00\n\n*Tarde*\n• Pano (Patrick), 30 min');
  assert.doesNotMatch(X.texto(e, SEGUNDA, l, { nomes: false, tempo: false }), /\(Patrick\)|30 min/);
});
