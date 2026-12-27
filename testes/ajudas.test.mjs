/* Energia do dia, mercado, saída de casa e o dia em JSON. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, modelo, viver, SEGUNDA } from './base.mjs';
const D = CD.datas;
const op = (hoje = SEGUNDA) => ({ hoje, agora: 0 });
const carga = (e, p, dia) => CD.equilibrio.abertas(e).filter((t) => t.proxima.data === dia && t.proxima.resp.includes(p)).reduce((s, t) => s + CD.equilibrio.pontos(t), 0);
const P1 = (e) => e.pessoas.find((p) => p.id === 'p1');

test('cansado: teto menor, nada pesado hoje; voltar ao normal traz de volta o que foi adiado', () => {
  const e = casa([tarefa('Faxina', { esforco: 'pesado', minutos: 30, quem: 'p1' }), tarefa('Louça', { quem: 'p1' }), tarefa('Pia', { quem: 'p1', minutos: 10 })], (x) => { P1(x).rotina = CD.disponibilidade.rotinaModelo('livre'); P1(x).teto.uteis = 10; });
  assert.equal(carga(e, 'p1', SEGUNDA), 9);
  const n = CD.modos.energia(e, 'p1', 'cansado', op());
  assert.ok(n >= 1);
  assert.ok(carga(e, 'p1', SEGUNDA) <= 6);
  assert.notEqual(e.tarefas[0].proxima.data, SEGUNDA);
  assert.equal(CD.disponibilidade.energiaDe(e, 'p1', SEGUNDA), 'cansado');
  assert.equal(CD.disponibilidade.energiaDe(e, 'p1', D.somar(SEGUNDA, 1)), 'normal', 'vale só hoje');
  CD.modos.energia(e, 'p1', 'normal', op());
  assert.equal(e.excecoes.length, 0);
  assert.equal(carga(e, 'p1', SEGUNDA), 9);
});
test('disposto: adianta no máximo duas, só dela e sem passar do teto', () => {
  const e = casa([1, 2, 3, 4].map((k) => tarefa(`Semanal ${k}`, { freq: { tipo: 'semanal', dia: 2 }, quem: 'p1', minutos: 20 })), (x) => { P1(x).rotina = CD.disponibilidade.rotinaModelo('livre'); });
  assert.equal(CD.modos.energia(e, 'p1', 'disposto', op()), 2);
  assert.equal(carga(e, 'p1', SEGUNDA), 4);
  assert.match(CD.resumos.textoMotivo(e, e.tarefas.find((t) => t.proxima.data === SEGUNDA).proxima, SEGUNDA), /energia de sobra/);
  assert.ok(CD.equilibrio.teto(e, P1(e), SEGUNDA) > P1(e).teto.uteis);
});
test('mudar a energia todo dia por dois meses não perde tarefa nem quebra o teto', () => {
  const e = casa(modelo());
  viver(e, 60, { cada: (x, hoje, k) => { for (const p of ['p1', 'p2']) CD.modos.energia(x, p, ['cansado', 'normal', 'disposto'][(k + (p === 'p2')) % 3], op(hoje)); } });
  assert.equal(CD.equilibrio.abertas(e).length, 16);
  assert.ok(e.excecoes.length <= 60 * 2);
});

test('mercado: vários de uma vez, sem repetir, e o comprado vira sugestão', () => {
  const e = casa();
  const C = CD.compras;
  assert.deepEqual(C.acabou(e, 'café, Esponja;\n arroz ,, !', SEGUNDA), ['café', 'Esponja', 'arroz']);
  assert.deepEqual(C.acabou(e, 'CAFE', SEGUNDA), [], 'acento e maiúscula não duplicam');
  C.marcar(e, C.idDe('esponja'), SEGUNDA);
  const l = C.lista(e, SEGUNDA);
  assert.deepEqual([l.faltam.map((c) => c.nome), l.comprados.map((c) => c.nome)], [['arroz', 'café'], ['Esponja']]);
  assert.equal(C.sugestoes(e, D.somar(SEGUNDA, 3))[0], 'Esponja');
  assert.ok(!C.sugestoes(e, SEGUNDA).some((x) => /arroz|café/i.test(x)));
  e.projetos.push(CD.modelo.limparProjeto({ nome: 'Prateleira', itens: [{ nome: 'Bucha' }, { nome: 'Nível', ok: true }] }));
  assert.equal(C.quantos(e), 3);
  assert.match(C.texto(e, SEGUNDA), /• café[\s\S]*Para Prateleira\*\n• Bucha$/);
  C.acabou(e, Array.from({ length: 400 }, (_, k) => `x${k}`).join(','), SEGUNDA);
  assert.ok(!e.compras.some((c) => c.nome === 'Esponja'), 'passou do limite: sai a sugestão, não o que falta');
});
test('viagem dos dois: ninguém recebe tarefa, e a volta não tem dívida nem atraso', () => {
  const e = casa(modelo());
  viver(e, 14);
  const ida = D.somar(SEGUNDA, 14);
  const volta = D.somar(ida, 4);
  for (const pessoa of ['p1', 'p2']) e.excecoes.push({ id: `v${pessoa}`, pessoa, tipo: 'viagem', de: ida, ate: volta, janelas: null, chega: '' });
  CD.rodizio.revisar(e, op(ida));
  assert.ok(CD.equilibrio.abertas(e).filter((t) => t.proxima.resp.length).every((t) => t.proxima.data > volta || t.proxima.data < ida));
  const depois = D.somar(volta, 1);
  CD.rodizio.revisar(e, op(depois));
  assert.equal(CD.acoes.atrasadas(e, depois).filter((t) => t.proxima.data >= ida).length, 0);
  assert.equal(e.creditos.length, 0);
});
test('conferência de saída divide entre quem vai', () => {
  const l = CD.modos.montarSaida('saida', ['a', 'b', 'c'], ['p1', 'p2']);
  assert.deepEqual(l.map((i) => i.por), ['p1', 'p2', 'p1']);
});
test('o que é novo sobrevive à limpeza e ao backup, e lixo não entra', () => {
  const e = casa([tarefa('Louça')]);
  CD.compras.acabou(e, 'Café', SEGUNDA);
  e.saida = { criadoEm: SEGUNDA, tipo: 'viagem', volta: D.somar(SEGUNDA, 2), itens: CD.modos.montarSaida('viagem', ['Gás'], ['p1']) };
  const { dados } = CD.modelo.lerBackup(CD.modelo.criarBackup(e, ''), SEGUNDA);
  assert.deepEqual([dados.compras, dados.saida], [e.compras, e.saida]);
  assert.deepEqual(CD.sinc.montar(CD.sinc.quebrar(e), CD.modelo.estadoInicial(SEGUNDA), SEGUNDA).saida, e.saida);
  const ruim = CD.modelo.limparEstado({ ...e, compras: [{ id: '<b>', nome: 'x' }, 3, { id: 'a' }], saida: { itens: [{}] } }, SEGUNDA);
  assert.deepEqual([ruim.compras, ruim.saida], [[], null]);
});
test('o dia em JSON: tarefas, responsáveis e atrasos', () => {
  const e = casa([tarefa('Louça', { quem: 'p1' }), tarefa('Lixo', { quem: 'p2' }), tarefa('Pano', { quem: 'p1' })]);
  e.tarefas[2].proxima.data = D.somar(SEGUNDA, -2);
  CD.acoes.concluir(e, e.tarefas[1].id, { ...op(), por: ['p2'] });
  const r = JSON.parse(JSON.stringify(CD.resumos.diaEmDados(e, SEGUNDA)));
  assert.deepEqual(r.resumo, { pendentes: 1, atrasadas: 1, feitas: 1 });
  assert.deepEqual(r.tarefas.map((t) => [t.nome, t.situacao, t.diasDeAtraso, t.responsaveis[0]]), [['Pano', 'atrasada', 2, 'Patrick'], ['Louça', 'pendente', 0, 'Patrick'], ['Lixo', 'feita', 0, 'Lara']]);
  assert.equal(r.formato, 1);
});
