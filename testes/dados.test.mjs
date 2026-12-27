import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, SEGUNDA, casa, tarefa, modelo, excecao, viver } from './base.mjs';
const D = CD.datas;
const M = CD.modelo;
const op = { hoje: SEGUNDA, agora: 0 };
const vivida = () => {
  const e = casa([...modelo(), tarefa('Uma vez', { freq: { tipo: 'unica', data: SEGUNDA } })]);
  e.excecoes.push(excecao('p2', 'viagem', D.somar(SEGUNDA, 5), D.somar(SEGUNDA, 6), { janelas: ['noite'] }), excecao('p1', 'presencial', SEGUNDA, SEGUNDA, { chega: '18:30' }));
  viver(e, 20);
  const hoje = D.somar(SEGUNDA, 20);
  const [a, b, c, d] = e.tarefas;
  CD.acoes.trocar(e, a.id, { hoje, agora: 0 });
  CD.acoes.adiar(e, b.id, D.somar(hoje, 3), { hoje, agora: 0 });
  CD.acoes.pausar(e, c.id, true, { hoje, agora: 0 });
  CD.acoes.pular(e, d.id, { hoje, agora: 0 });
  CD.acoes.empurrar(e, D.somar(hoje, 6), { hoje: D.somar(hoje, 4), agora: 0 });
  e.projetos.push(M.limparProjeto({ nome: 'Prateleira', custo: 120.5, itens: [{ nome: 'Bucha', ok: true }], criadoEm: hoje }));
  e.mutirao = { criadoEm: hoje, ...{ itens: CD.modos.montarMutirao(e, { p1: 40, p2: 40 }, { hoje, agora: 0 }).itens } };
  return e;
};

test('salvar e abrir de novo devolve o estado idêntico', () => {
  const e = vivida();
  const salvo = JSON.parse(JSON.stringify(e));
  assert.deepEqual(M.limparEstado(salvo, SEGUNDA), salvo);
});
test('backup em JSON restaura o estado idêntico', () => {
  const e = JSON.parse(JSON.stringify(vivida()));
  const r = M.lerBackup(M.criarBackup(e, '2027-01-24T10:00:00.000Z'), SEGUNDA);
  assert.deepEqual(r.dados, e);
  assert.equal(r.exportadoEm, '2027-01-24T10:00:00.000Z');
});
test('arquivo estranho é recusado com uma explicação', () => {
  for (const ruim of ['', '{', '[]', 'null', '{"app":"outro"}', '{"app":"casa-em-dia"}']) assert.ok(M.lerBackup(ruim, SEGUNDA).erro);
  assert.match(M.lerBackup(JSON.stringify({ app: 'casa-em-dia', dados: { versao: 99, tarefas: [] } }), SEGUNDA).erro, /mais nova/);
});
test('dados estragados viram um estado válido, sem código escondido', () => {
  const e = M.limparEstado({
    pessoas: [{ id: '"><img>', nome: { x: 1 }, cor: 'url(x)', rotina: 'nada' }, null], tarefas: [{ nome: 'Ok', freq: { tipo: 'dias', dias: ['x', 9] }, minutos: 'abc', quem: 'ninguém', proxima: { data: 'ontem' } }, { sem: 'nome' }],
    historico: [{ data: '2027-02-30' }, 5], meta: { uteis: { x: 'a' } }, config: { tema: 'neon' }, mutirao: { itens: 3 }, excecoes: [{ pessoa: 'x', tipo: '__proto__' }]
  }, SEGUNDA);
  assert.match(e.pessoas[0].id, /^\w+$/);
  assert.deepEqual([e.pessoas.length, e.tarefas.length, e.historico.length, e.config.tema, e.mutirao], [1, 1, 0, 'escuro', null]);
  assert.deepEqual(e.tarefas[0].freq, { tipo: 'diaria' });
  assert.deepEqual(M.limparEstado(JSON.parse(JSON.stringify(e)), SEGUNDA), e);
  for (const v of [null, 3, 'x', []]) assert.equal(M.limparEstado(v, SEGUNDA).pessoas.length, 2);
});
test('juntar um backup antigo só acrescenta: nada do aparelho some', () => {
  const antigo = casa(modelo());
  const novo = structuredClone(antigo);
  viver(novo, 5);
  CD.acoes.salvar(novo, tarefa('Só no novo'), op);
  novo.tarefas[0].nome = 'Louça renomeada';
  CD.acoes.salvar(antigo, tarefa('Só no antigo'), op);
  const { dados, conta } = M.juntar(novo, antigo);
  assert.equal(conta.tarefas, 1);
  assert.equal(dados.historico.length, novo.historico.length);
  assert.ok(['Só no novo', 'Só no antigo', 'Louça renomeada'].every((n) => dados.tarefas.some((t) => t.nome === n)));
});
test('colar uma lista reconhece o que se parece com o modelo', () => {
  const l = M.lerLista('- Louça do almoço\n2) Limpar banheiro social\n\n[ ] Regar as plantas\nLavar o carro\nlavar o CARRO\nJá existe', [{ nome: 'já existe' }]);
  assert.deepEqual(l.map((t) => [t.nome, t.comodo, t.reconhecida]), [['Louça do almoço', 'cozinha', true], ['Limpar banheiro social', 'banheiro', true], ['Regar as plantas', 'sala', true], ['Lavar o carro', 'geral', false]]);
});

/* ---------- Frases e números ---------- */
test('a frase do dia resume quem tem o quê', () => {
  const e = casa([tarefa('A', { quem: 'p1', janela: 'noite' }), tarefa('B', { quem: 'p1', minutos: 10 }), tarefa('C', { quem: 'p1', minutos: 5 }), tarefa('D', { quem: 'p2', minutos: 10 })]);
  assert.equal(CD.resumos.fraseDoDia(e, SEGUNDA), 'Hoje são 4 tarefas leves; a Lara só tem uma, à noite.');
  for (const t of e.tarefas) CD.acoes.concluir(e, t.id, { ...op, por: ['p1'] });
  assert.match(CD.resumos.fraseDoDia(e, SEGUNDA), /Casa em dia/);
});
test('quando um lado pesa, a frase é leve e diz quando compensa', () => {
  const e = casa(modelo());
  for (let k = 0; k < 6; k++) viver(e, 1, { inicio: D.somar(SEGUNDA, k), cada: (x) => x.tarefas.forEach((t) => { if (t.proxima.data <= D.somar(SEGUNDA, k)) t.proxima.resp = ['p1']; }) });
  const hoje = D.somar(SEGUNDA, 6);
  const f = CD.resumos.fraseEquilibrio(e, hoje, CD.rodizio.projetar(e, 7, { hoje, agora: 0 }));
  assert.equal(f.tom, 'puxado');
  assert.match(f.texto, /^Semanas mais puxadas para o Patrick, compensando (no|na|amanhã)/);
});
test('sequência de semanas em dia quebra quando algo passa do domingo', () => {
  const e = casa(modelo());
  viver(e, 21);
  assert.equal(CD.resumos.sequencia(e, D.somar(SEGUNDA, 20)), 3);
  assert.equal(CD.resumos.sequencia(e, D.somar(SEGUNDA, 30)), 0);
});
test('resumo do mês e textos só trazem o que foi marcado', () => {
  const e = casa(modelo());
  viver(e, 27);
  const m = CD.resumos.doMes(e, '2027-01');
  assert.equal(m.titulo, 'Janeiro de 2027');
  assert.equal(m.tarefas, e.historico.length);
  const sem = CD.resumos.textoMes(e, '2027-01', {});
  const com = CD.resumos.textoMes(e, '2027-01', { nomes: true });
  assert.ok(!/Lara|Patrick/.test(sem) && /Lara/.test(com));
  assert.ok(!/Lara|Patrick/.test(CD.resumos.textoDia(e, D.somar(SEGUNDA, 27), {})));
});

/* ---------- Calendário ---------- */
test('o .ics tem linhas válidas, um evento por ocorrência e respeita a hora de chegada', () => {
  const e = casa([...modelo(), tarefa('Nome, com; vírgula e um texto bem comprido para passar do limite de setenta e cinco bytes', { quem: 'p2', obs: 'linha 1\nlinha 2' })]);
  const ics = CD.agenda.gerar(e, { ...op, dias: 14, pessoa: '', tipo: 'tudo', aviso: 0 });
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'));
  for (const l of ics.split('\r\n')) assert.ok(Buffer.byteLength(l) <= 75, l);
  const uids = ics.match(/^UID:.*$/gm);
  assert.equal(new Set(uids).size, uids.length);
  assert.ok(ics.replace(/\r\n /g, '').includes('SUMMARY:Nome\\, com\\; vírgula'));
  assert.match(ics, /DTSTART:20270104T203000/, 'meia hora depois de a Lara chegar às 20h');
  const soManutencao = CD.agenda.eventos(e, { ...op, dias: 7, pessoa: '', tipo: 'manutencao' });
  assert.deepEqual(new Set(soManutencao.map((x) => x.nome)).size, 4, 'a manutenção entra mesmo vencendo depois do período');
});
