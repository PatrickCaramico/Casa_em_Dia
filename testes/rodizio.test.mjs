import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, SEGUNDA, casa, tarefa, modelo, excecao, viver } from './base.mjs';
const D = CD.datas;
const op = { hoje: SEGUNDA, agora: 0 };
const { doDia } = CD.disponibilidade;
const dia = (e, id, data) => doDia(e, e.pessoas.find((p) => p.id === id), data);

/* ---------- Disponibilidade ---------- */
test('quem chega às 20h não recebe tarefa de manhã nem à tarde em dia útil', () => {
  const feitas = viver(casa(modelo()), 56);
  const daLara = feitas.filter((f) => f.resp.includes('p2') && !D.fimDeSemana(f.hoje));
  assert.ok(daLara.length > 20, 'a Lara participa durante a semana');
  assert.ok(daLara.every((f) => f.janela === 'noite'));
});
test('quem chega tarde não encontra uma pilha: no máximo 45 min e nada pesado', () => {
  const feitas = viver(casa([...modelo(), tarefa('Faxina pesada', { esforco: 'pesado', minutos: 40, janela: 'noite', freq: { tipo: 'dias', dias: [2, 4] } })]), 28);
  const noites = {};
  for (const f of feitas.filter((x) => x.resp.includes('p2') && !D.fimDeSemana(x.hoje))) {
    assert.notEqual(f.esforco, 'pesado');
    noites[f.hoje] = (noites[f.hoje] || 0) + f.minutos;
  }
  assert.ok(Object.values(noites).every((m) => m <= 45), JSON.stringify(noites));
});
test('home office é horário protegido: só tarefa rápida, dentro do intervalo', () => {
  const e = casa([tarefa('Lixo', { janela: 'tarde', minutos: 5 }), tarefa('Aspirar', { janela: 'tarde', minutos: 30 })]);
  const [lixo, aspirar] = e.tarefas;
  assert.equal(aspirar.proxima.janela, 'noite', 'a longa sai do expediente');
  assert.equal(lixo.proxima.janela, 'tarde');
  assert.deepEqual(lixo.proxima.resp, ['p1']);
  const feitas = viver(casa([...modelo(), ...Array.from({ length: 6 }, (_, k) => tarefa(`Rápida ${k}`, { janela: 'tarde', minutos: 6 }))]), 28);
  const somas = {};
  for (const f of feitas.filter((x) => x.resp.includes('p1') && !D.fimDeSemana(x.hoje) && x.janela !== 'noite')) {
    assert.ok(f.minutos <= 15, f.nome);
    somas[f.hoje + f.janela] = (somas[f.hoje + f.janela] || 0) + f.minutos;
  }
  assert.ok(Object.values(somas).every((m) => m <= 15), 'as rápidas somadas também cabem no intervalo');
});
test('estar em casa não vira obrigação: as tarefas da tarde são compensadas', () => {
  const e = casa([tarefa('Louça do almoço', { janela: 'almoco', minutos: 15 }), tarefa('Louça da janta', { janela: 'noite', minutos: 15 })], (x) => { x.meta.uteis = { p1: 50, p2: 50 }; });
  viver(e, 28);
  const m = CD.equilibrio.medir(e, SEGUNDA, D.somar(SEGUNDA, 27)).pessoas;
  assert.ok(Math.abs(m.p1.feito - m.p2.feito) <= 4, JSON.stringify(m));
});
for (const tipo of ['viagem', 'doente']) {
  test(`${tipo}: não recebe nada no período e o que já era dela muda de mãos`, () => {
    const e = casa(modelo());
    const [de, ate] = [D.somar(SEGUNDA, 3), D.somar(SEGUNDA, 9)];
    e.excecoes.push(excecao('p2', tipo, de, ate));
    const feitas = viver(e, 28);
    const dentro = feitas.filter((f) => f.hoje >= de && f.hoje <= ate);
    assert.ok(dentro.length > 10);
    assert.ok(dentro.every((f) => !f.resp.includes('p2')));
    assert.ok(feitas.some((f) => f.hoje > ate && f.resp.includes('p2')), 'depois volta ao rodízio');
  });
}
test('a exceção não vira dívida: depois da viagem a divisão retoma, sem despejar tudo', () => {
  const e = casa(modelo());
  e.excecoes.push(excecao('p2', 'viagem', D.somar(SEGUNDA, 7), D.somar(SEGUNDA, 13)));
  const rotina = JSON.stringify(e.pessoas);
  viver(e, 21);
  assert.equal(JSON.stringify(e.pessoas), rotina, 'a rotina normal fica intacta');
  const m = CD.equilibrio.medir(e, D.somar(SEGUNDA, 14), D.somar(SEGUNDA, 20));
  const parte = m.pessoas.p2.feito / m.total;
  assert.ok(parte > 0.3 && parte < 0.6, `Lara fez ${parte}`);
});
test('exceções de um toque mudam só o que devem', () => {
  const ter = D.somar(SEGUNDA, 1);
  const e = casa([], (x) => { x.excecoes.push(excecao('p2', 'home', ter), excecao('p1', 'presencial', ter), excecao('p2', 'puxado', D.somar(SEGUNDA, 2)), excecao('p1', 'viagem', D.somar(SEGUNDA, 3), undefined, { janelas: ['noite'] })); });
  assert.equal(dia(e, 'p2', ter).janelas.manha.situacao, 'home');
  assert.equal(dia(e, 'p2', ter).janelas.noite.tempo, 90, 'em casa, a noite dela não é a de quem acabou de chegar');
  assert.equal(dia(e, 'p1', ter).janelas.tarde.situacao, 'fora');
  assert.equal(dia(e, 'p1', ter).janelas.noite.tempo, 45);
  assert.equal(CD.equilibrio.teto(e, e.pessoas[1], D.somar(SEGUNDA, 2)), 4);
  const qui = dia(e, 'p1', D.somar(SEGUNDA, 3));
  assert.deepEqual([qui.janelas.noite.situacao, qui.janelas.tarde.situacao], ['fora', 'home'], 'exceção só à noite');
  assert.equal(dia(e, 'p2', SEGUNDA).janelas.manha.situacao, 'fora', 'nos outros dias vale a rotina');
});
test('todo mundo fora: a tarefa espera sem sumir', () => {
  const e = casa([tarefa('Plantas')], (x) => { for (const p of ['p1', 'p2']) x.excecoes.push(excecao(p, 'viagem', SEGUNDA, D.somar(SEGUNDA, 4))); });
  assert.equal(e.tarefas[0].proxima.data, D.somar(SEGUNDA, 5));
  assert.equal(e.tarefas[0].proxima.motivo.porque, 'tempo');
});
test('hoje, período que já passou não recebe tarefa', () => {
  const e = casa();
  CD.acoes.salvar(e, tarefa('Lixo', { janela: 'manha', minutos: 5 }), { hoje: SEGUNDA, agora: 15 * 60 });
  assert.notEqual(e.tarefas[0].proxima.janela, 'manha');
});

/* ---------- Equilíbrio ---------- */
const parteDe = (e, id, ate, dias = 28) => { const m = CD.equilibrio.medir(e, D.somar(ate, 1 - dias), ate); return { feito: m.pessoas[id].feito / m.total, alvo: m.pessoas[id].alvo / m.total }; };
for (const [nome, uteis, fds] of [['60/40 e 50/50', 60, 50], ['50/50 sempre', 50, 50], ['70/30 e 40/60', 70, 40]]) {
  test(`meta ${nome}: o esforço fica a menos de 5 pontos percentuais do combinado`, () => {
    const e = casa(modelo(), (x) => { x.meta = { uteis: { p1: uteis, p2: 100 - uteis }, fds: { p1: fds, p2: 100 - fds } }; });
    viver(e, 84);
    for (const semana of [4, 8, 12]) {
      const p = parteDe(e, 'p1', D.somar(SEGUNDA, semana * 7 - 1));
      assert.ok(Math.abs(p.feito - p.alvo) < 0.05, `semana ${semana}: ${JSON.stringify(p)}`);
    }
  });
}
test('três pessoas também dividem conforme a meta', () => {
  const e = casa([], (x) => {
    x.pessoas.push(CD.modelo.criarPessoa({ id: 'p3', nome: 'Bia' }, 2));
    x.meta = { uteis: { p1: 50, p2: 25, p3: 25 }, fds: { p1: 34, p2: 33, p3: 33 } };
  });
  for (const t of modelo()) CD.acoes.salvar(e, t, op);
  viver(e, 56);
  for (const id of ['p1', 'p2', 'p3']) { const p = parteDe(e, id, D.somar(SEGUNDA, 55)); assert.ok(Math.abs(p.feito - p.alvo) < 0.06, `${id} ${JSON.stringify(p)}`); }
});
test('ninguém passa do teto do dia, e o que não coube é reagendado com aviso', () => {
  const muitas = Array.from({ length: 12 }, (_, k) => tarefa(`Tarefa ${k}`, { freq: { tipo: 'semanal', dia: 3 }, minutos: 30 }));
  const e = casa([...modelo(), ...muitas]);
  assert.ok(e.tarefas.some((t) => t.proxima.motivo.saiuDe && t.proxima.motivo.porque === 'teto'), 'explica que mudou por causa do teto');
  const soma = {};
  for (const f of viver(e, 28)) {
    assert.ok(f.resp.length, `${f.nome} ficou sem ninguém`);
    for (const id of f.resp) { const x = (soma[id + f.hoje] ||= { pontos: 0, teto: CD.equilibrio.teto(e, e.pessoas.find((p) => p.id === id), f.hoje) }); x.pontos += f.pontos; }
  }
  for (const [chave, x] of Object.entries(soma)) assert.ok(x.pontos <= x.teto, `${chave}: ${x.pontos} de ${x.teto}`);
});
test('tarefa que sozinha passa do teto entra em dia vazio e avisa', () => {
  const e = casa([tarefa('Lavar a garagem', { freq: { tipo: 'semanal', dia: 6 }, minutos: 90, esforco: 'pesado' })]);
  assert.equal(e.tarefas[0].proxima.aviso, 'grande');
  assert.match(CD.resumos.textoMotivo(e, e.tarefas[0].proxima, SEGUNDA), /passa do teto/);
});
test('tarefa fixa e para fazer juntos', () => {
  const e = casa([tarefa('Fixa', { quem: 'p2' }), tarefa('Juntos', { quem: 'juntos', minutos: 30, freq: { tipo: 'semanal', dia: 3 } })]);
  for (const f of viver(e, 21)) assert.deepEqual(f.resp, f.nome === 'Fixa' ? ['p2'] : ['p1', 'p2']);
});
test('toda tarefa distribuída explica o motivo em uma frase', () => {
  const e = casa([...modelo(), tarefa('Juntos', { quem: 'juntos' })]);
  for (let k = 0; k < 10; k++) {
    viver(e, 1, { inicio: D.somar(SEGUNDA, k) });
    for (const t of e.tarefas) {
      const frase = CD.resumos.textoMotivo(e, t.proxima, D.somar(SEGUNDA, k));
      assert.ok(frase.length > 15 && !/undefined|null|NaN/.test(frase), frase);
    }
  }
});
test('revisar não mexe no que continua cabendo', () => {
  const e = casa(modelo());
  const antes = JSON.stringify(e);
  assert.deepEqual(CD.rodizio.revisar(e, op), []);
  assert.equal(JSON.stringify(e), antes);
});
test('a previsão da semana bate com o que acontece', () => {
  const e = casa(modelo());
  const previsao = CD.rodizio.projetar(e, 14, op).map((x) => [x.data, x.nome, ...x.resp].join());
  assert.deepEqual(previsao, viver(e, 14).map((x) => [x.hoje, x.nome, ...x.resp].join()));
});
