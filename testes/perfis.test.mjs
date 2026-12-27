import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, viver, SEGUNDA } from './base.mjs';
const P = CD.perfis;
const D = CD.datas;

test('perfil não mistura tarefas: cada uma está em Minhas de quem faz, e juntas elas dão a Casa toda', () => {
  const e = casa([tarefa('Louça', { quem: 'p1' }), tarefa('Lixo', { quem: 'p2', minutos: 5, janela: 'noite' }), tarefa('Faxina', { quem: 'juntos', minutos: 15, janela: 'noite' }), tarefa('Varrer'), tarefa('Pia', { minutos: 10 })]);
  const nomes = (eu) => e.tarefas.filter((t) => P.minha(t.proxima.resp, eu)).map((t) => t.nome);
  const [a, b, todas] = [nomes('p1'), nomes('p2'), nomes('')];
  assert.ok(a.includes('Louça') && !b.includes('Louça'));
  assert.ok(b.includes('Lixo') && !a.includes('Lixo'));
  assert.ok(a.includes('Faxina') && b.includes('Faxina'), 'juntos aparece para os dois');
  assert.deepEqual([...new Set([...a, ...b])].sort(), [...todas].sort());
  assert.deepEqual(a.filter((n) => b.includes(n)), ['Faxina']);
  assert.ok(P.minha([], 'p1') && P.minha([], 'p2'), 'sem responsável aparece para todos');
});
test('recorte das estatísticas: só o que a pessoa fez, e a parte dela no que foi junto', () => {
  const e = casa([tarefa('Louça'), tarefa('Cama', { quem: 'juntos', minutos: 10, janela: 'noite' }), tarefa('Lixo', { minutos: 5 })]);
  viver(e, 21);
  const antes = structuredClone(e);
  const mes = SEGUNDA.slice(0, 7);
  const [eu, ela] = ['p1', 'p2'].map((id) => CD.resumos.doMes(P.recorte(e, id), mes));
  const tudo = CD.resumos.doMes(e, mes);
  assert.equal(eu.minutos + ela.minutos, tudo.minutos);
  assert.equal(eu.pessoas.p2.feito, 0);
  assert.equal(eu.pessoas.p1.feito, tudo.pessoas.p1.feito);
  assert.equal(P.recorte(e, ''), e);
  assert.deepEqual(e, antes, 'recortar não muda o quadro');
});
test('tema, letra e contraste são de cada perfil, e o tema da casa vale até alguém escolher', () => {
  const e = casa();
  e.pessoas[0].prefs.tema = 'claro';
  assert.equal(P.prefsDe(e, 'p1').tema, 'claro');
  assert.equal(P.prefsDe(e, 'p2').tema, 'escuro');
  e.pessoas[1].prefs.fonte = 'enorme';
  assert.equal(P.prefsDe(e, 'p1').fonte, 'normal');
  e.config.tema = 'auto';
  assert.deepEqual([P.prefsDe(e, 'p1').tema, P.prefsDe(e, 'p2').tema, P.prefsDe(e, P.TODOS).tema], ['claro', 'auto', 'auto']);
  assert.equal(P.prefsDe(null, 'p1').tema, 'escuro');
  const de = CD.modelo.limparEstado(JSON.parse(JSON.stringify(e)), SEGUNDA);
  assert.deepEqual(de.pessoas, e.pessoas);
});
test('tema por horário: vira nos horários escolhidos, inclusive passando da meia-noite', () => {
  const p = { tema: 'hora', claroDe: '07:00', claroAte: '18:00' };
  assert.deepEqual([419, 420, 1079, 1080].map((m) => P.claro(p, m, true)), [false, true, true, false]);
  const noite = { tema: 'hora', claroDe: '20:00', claroAte: '04:00' };
  assert.deepEqual([1199, 1200, 10, 240].map((m) => P.claro(noite, m, false)), [false, true, true, false]);
  assert.equal(P.claro({ tema: 'auto' }, 0, true), true);
});
test('o aparelho lembra o perfil, e pergunta de novo se a pessoa saiu do quadro', () => {
  const e = casa();
  assert.equal(P.perfilValido(e, ''), '');
  assert.equal(P.perfilValido(e, 'p2'), 'p2');
  assert.equal(P.perfilValido(e, 'casa'), 'casa');
  e.pessoas.push(CD.modelo.criarPessoa({ id: 'p3', nome: 'Bia' }));
  e.pessoas[1].ativa = false;
  assert.equal(P.perfilValido(e, 'p2'), '');
  e.pessoas[2].ativa = false;
  assert.equal(P.perfilValido(e, ''), 'p1', 'com uma pessoa só não pergunta');
});
test('foto e PIN: só entra JPEG pequeno e o PIN não aparece escrito', () => {
  const limpa = (x) => CD.modelo.limparPessoa({ ...CD.modelo.criarPessoa({ id: 'p1', nome: 'Bia' }), ...x }, 0);
  assert.equal(limpa({ foto: 'data:image/jpeg;base64,/9j/4AAQ' }).foto, 'data:image/jpeg;base64,/9j/4AAQ');
  for (const f of ['https://exemplo.com/a.jpg', 'data:image/svg+xml;base64,AAAA', 'data:image/jpeg;base64,AA");x{', `data:image/jpeg;base64,${'A'.repeat(70000)}`, 3]) assert.equal(limpa({ foto: f }).foto, '');
  assert.equal(limpa({ avatar: 'gato' }).avatar, 'gato');
  for (const a of ['toString', '<svg>', 7]) assert.equal(limpa({ avatar: a }).avatar, '');
  const pin = P.embaralharPin('p1', '1234');
  assert.ok(!pin.includes('1234') && limpa({ pin }).pin === pin);
  assert.notEqual(pin, P.embaralharPin('p2', '1234'));
  assert.ok(P.pinValido('0000') && !P.pinValido('12a4') && !P.pinValido('123'));
});
test('na visão pessoal, empurrar as atrasadas não mexe nas da outra pessoa', () => {
  const e = casa([tarefa('Minha', { quem: 'p1' }), tarefa('Dela', { quem: 'p2', minutos: 10, janela: 'noite' })]);
  const hoje = D.somar(SEGUNDA, 3);
  const dela = structuredClone(e.tarefas[1].proxima);
  const r = CD.acoes.empurrar(e, D.somar(hoje, 2), { hoje, agora: 0, eu: 'p1' });
  assert.equal(r.total, 1);
  assert.deepEqual(e.tarefas[1].proxima, dela);
  assert.equal(CD.acoes.atrasadas(e, hoje, 'p1').length, 0);
});
