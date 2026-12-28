/* A casa de exemplo, a leitura do que está guardado e a volta de uma cópia numa casa sincronizada. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CD, casa, tarefa, viver, SEGUNDA } from './base.mjs';
const D = CD.datas;

test('a casa de exemplo tem o que mostrar em qualquer dia da semana, e é um quadro válido', () => {
  for (let k = 0; k < 7; k++) {
    const hoje = D.somar(SEGUNDA, k);
    const e = CD.exemplo.montar({ hoje, agora: 1150 }, { tema: 'claro' });
    assert.deepEqual(CD.modelo.limparEstado(JSON.parse(JSON.stringify(e)), hoje), JSON.parse(JSON.stringify(e)));
    assert.ok(CD.resumos.deHoje(e, hoje).length >= 2, `${hoje}: há o que concluir`);
    assert.ok(e.historico.some((h) => h.data === hoje), 'há o que ver feito hoje');
    assert.equal(CD.acoes.atrasadas(e, hoje).length, 0);
    assert.ok(CD.enfeites.ver(e, hoje).ganhos.length >= 3);
    assert.ok(e.excecoes.some((x) => x.rotina && x.de > hoje && D.diferenca(hoje, x.de) < 5 && !D.fimDeSemana(x.de)));
    assert.equal(CD.resumos.tempo(e.tarefas.find((t) => t.nome === 'Lavar a louça')), '~30 min');
    assert.deepEqual(e.pessoas.map((p) => p.nome), ['Bia', 'Caio']);
    assert.equal(e.pessoas[0].prefs.tema, 'claro');
  }
  assert.ok(CD.exemplo.montar({ hoje: SEGUNDA, agora: 5 }).historico.every((h) => /^\d\d:\d\d$/.test(h.hora)), 'nem de madrugada inventa hora');
});
test('começar com as tarefas do exemplo não leva histórico', () => {
  const l = CD.exemplo.tarefas();
  assert.ok(l.length >= 12);
  assert.ok(l.every((t) => !t.id && !t.ultima && !t.proxima && CD.modelo.limparTarefa(t, [])));
  assert.equal(new Set(l.map((t) => t.nome)).size, l.length);
});

test('quadro danificado é reconhecido, e nunca vira um quadro vazio em silêncio', () => {
  const bom = JSON.stringify(casa([tarefa('Louça')]));
  assert.equal(CD.modelo.ler(bom, SEGUNDA).tarefas.length, 1);
  for (const ruim of ['', '{', bom.slice(0, -40), bom.slice(20), 'null', '[]', '{}', '"x"', '0', JSON.stringify({ pessoas: [], tarefas: [], historico: [] }), JSON.stringify({ ...JSON.parse(bom), historico: 'x' })]) assert.equal(CD.modelo.ler(ruim, SEGUNDA), null, ruim.slice(0, 30));
});
test('de volta de uma cópia, tudo entra na fila com a hora mais antiga: a casa vale mais', () => {
  const e = casa([tarefa('Louça')]);
  viver(e, 3);
  const s = CD.sinc.recomecar(CD.sinc.novoCodigo(), e);
  assert.equal(s.seq, 0);
  assert.equal(CD.sinc.fila(s).length, CD.sinc.quebrar(e).size);
  CD.sinc.notar(s, e);
  assert.ok(Object.values(s.vivos).every((v) => v[1] === 1));
});

test('os atalhos do ícone apontam para ações que existem e ícones que estão no repositório', () => {
  const m = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));
  const app = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
  assert.deepEqual(m.shortcuts.map((x) => x.url), ['./#hoje', './#rapido', './#acabou']);
  for (const x of m.shortcuts) {
    assert.ok(readFileSync(new URL(`../${x.icons[0].src}`, import.meta.url)).length > 500);
    const id = x.url.slice(3);
    if (id !== 'hoje') assert.match(app, new RegExp(`const ATALHOS = \\{.*\\b${id}: \\[`));
  }
});
