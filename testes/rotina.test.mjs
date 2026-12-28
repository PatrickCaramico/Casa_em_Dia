/* Rotina de um dia: quem saiu, quem ficou, a noite de quem chega tarde, a prévia e a volta ao que era. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, viver, excecao, SEGUNDA } from './base.mjs';
const R = CD.rotina;
const D = CD.datas;
const TERCA = D.somar(SEGUNDA, 1);
const QUARTA = D.somar(SEGUNDA, 2);
const op = { hoje: SEGUNDA, agora: 600 };
/** Os dois livres em casa, para o efeito da rotina aparecer sozinho. */
const livres = (e) => { for (const p of e.pessoas) p.rotina = CD.disponibilidade.rotinaModelo('livre'); };
const achar = (e, nome) => e.tarefas.find((t) => t.nome === nome);
const vez = (e, nome) => achar(e, nome).proxima;
/** Marca a tarefa para uma data com uma pessoa, como se o rodízio tivesse escolhido. */
const por = (e, nome, resp, janela, data = TERCA) => { achar(e, nome).proxima = { vence: data, fixo: false, data, janela, resp: [resp], motivo: { cod: 'livre' }, aviso: '' }; };
const fora = (extra = {}) => ({ pessoa: 'p1', data: TERCA, tipo: 'presencial', sai: '08:00', chega: '18:00', ...extra });
const lugares = (e) => Object.fromEntries(e.tarefas.map((t) => [t.nome, structuredClone(t.proxima)]));
const umaVez = (nome, extra) => tarefa(nome, { freq: { tipo: 'semanal', dia: 2 }, ...extra });

test('um fora o dia todo: a de hora marcada fica com quem está em casa, a flexível espera a chegada', () => {
  const e = casa([umaVez('Receber o gás', { janela: 'tarde' }), umaVez('Passar roupa'), umaVez('Regar', { janela: 'manha' })], livres);
  por(e, 'Receber o gás', 'p1', 'tarde'); por(e, 'Passar roupa', 'p1', 'manha'); por(e, 'Regar', 'p2', 'manha');
  R.definir(e, fora(), op);
  assert.deepEqual([vez(e, 'Receber o gás').resp, vez(e, 'Receber o gás').janela, vez(e, 'Receber o gás').data], [['p2'], 'tarde', TERCA]);
  assert.match(CD.resumos.textoMotivo(e, vez(e, 'Receber o gás'), SEGUNDA), /Vez da Lara: o Patrick está fora/);
  const flex = vez(e, 'Passar roupa');
  assert.deepEqual([flex.resp, flex.janela, flex.data, flex.motivo], [['p1'], 'noite', TERCA, { cod: 'chegada', hora: '18:30' }]);
  assert.deepEqual([vez(e, 'Regar').resp, vez(e, 'Regar').janela, vez(e, 'Regar').rotina], [['p2'], 'manha', undefined], 'a que já era dela não muda');
});

test('a folga de 30 minutos vale na chegada e no lembrete do calendário', () => {
  const e = casa([umaVez('Passar roupa')], livres);
  por(e, 'Passar roupa', 'p1', 'manha');
  R.definir(e, fora({ chega: '15:00' }), op);
  assert.deepEqual([vez(e, 'Passar roupa').janela, vez(e, 'Passar roupa').motivo.hora], ['tarde', '15:30']);
  const [x] = CD.agenda.eventos(e, { ...op, dias: 3, pessoa: '', tipo: 'tudo', aviso: -1 }).filter((y) => y.data === TERCA);
  assert.equal(D.hora(x.inicio), '15:30');
});

test('quem sai mais tarde ainda pode fazer algo antes de sair', () => {
  const e = casa([], livres);
  R.definir(e, fora({ sai: '13:00', chega: '20:00' }), op);
  const { janelas } = CD.disponibilidade.doDia(e, e.pessoas[0], TERCA);
  assert.deepEqual(Object.values(janelas).map((j) => [j.situacao, j.tempo]), [['livre', 120], ['livre', 30], ['fora', 0], ['livre', 45]]);
});

test('os dois fora: urgente para quem chega primeiro, flexível adiada sem contar atraso', () => {
  const e = casa([umaVez('Dar o remédio do cachorro', { janela: 'tarde', minutos: 5 }), umaVez('Arrumar a estante')], livres);
  por(e, 'Dar o remédio do cachorro', 'p2', 'tarde'); por(e, 'Arrumar a estante', 'p1', 'tarde');
  R.definir(e, fora({ pessoa: 'p2', chega: '20:30' }), op);
  R.definir(e, fora({ chega: '18:30' }), op);
  const urgente = vez(e, 'Dar o remédio do cachorro');
  assert.deepEqual([urgente.resp, urgente.data, urgente.janela, urgente.aviso, urgente.motivo], [['p1'], TERCA, 'noite', 'urgente', { cod: 'primeiro', hora: '19:00' }]);
  const flex = vez(e, 'Arrumar a estante');
  assert.ok(flex.data > TERCA);
  assert.equal(flex.motivo.porque, 'vazia');
  assert.equal(CD.acoes.atrasadas(e, QUARTA).filter((t) => t.nome === 'Arrumar a estante').length, 0);
  CD.acoes.concluir(e, achar(e, 'Arrumar a estante').id, { hoje: flex.data, agora: 1200, por: flex.resp });
  const h = e.historico.at(-1);
  assert.ok(h.data <= h.planejada, 'nas estatísticas, foi feita no dia');
});

test('chegada tarde: no máximo duas tarefas e 45 minutos, nada pesado, e o resto desliza', () => {
  const nomes = ['Dobrar roupa', 'Limpar o micro-ondas', 'Regar', 'Tirar o pó'];
  const e = casa([...nomes.map((n) => umaVez(n, { minutos: 10 })), umaVez('Lavar o quintal', { minutos: 30, esforco: 'pesado' })], livres);
  for (const t of e.tarefas) por(e, t.nome, 'p1', 'tarde');
  R.definir(e, fora({ chega: '20:00' }), op);
  const noite = e.tarefas.filter((t) => t.proxima.data === TERCA);
  assert.equal(noite.length, 2);
  assert.ok(noite.every((t) => t.proxima.janela === 'noite' && String(t.proxima.resp) === 'p1' && t.esforco === 'leve'));
  const resto = e.tarefas.filter((t) => t.proxima.data !== TERCA);
  assert.equal(resto.length, 3);
  assert.ok(resto.every((t) => t.proxima.data > TERCA && t.proxima.motivo.porque === 'noite' && t.proxima.resp.length === 1));
  // A abertura do app no dia seguinte e no próprio dia não estoura o limite.
  for (const hoje of [SEGUNDA, TERCA]) { CD.rodizio.revisar(e, { hoje, agora: 0 }); assert.ok(e.tarefas.filter((t) => t.proxima.data === TERCA && t.proxima.resp.includes('p1')).length <= 2); }
});

test('o limite da noite também vale para o que só nasce depois de a rotina estar marcada', () => {
  const e = casa(['A', 'B', 'C', 'D'].map((n) => tarefa(n, { minutos: 10, quem: 'p1' })), livres);
  R.definir(e, fora({ chega: '20:00' }), op);
  for (const t of e.tarefas) CD.acoes.concluir(e, t.id, { ...op, por: ['p1'] });
  CD.rodizio.revisar(e, { hoje: TERCA, agora: 0 });
  assert.equal(e.tarefas.filter((t) => t.proxima.data === TERCA).length, 2);
  assert.equal(e.tarefas.filter((t) => t.proxima.data === QUARTA).length, 2);
  assert.equal(CD.acoes.atrasadas(e, QUARTA).length, 2, 'só as que ficaram para a noite');
});

test('compensação: a semana com dias de empresa volta para o combinado', () => {
  const lista = CD.modelo.MODELO.filter((t) => !t.manutencao);
  const e = casa(lista, livres);
  e.meta = { uteis: { p1: 50, p2: 50 }, fds: { p1: 50, p2: 50 } };
  viver(e, 42, { cada: (x, hoje) => { if ([1, 3].includes(D.diaSemana(hoje))) R.definir(x, fora({ data: hoje, chega: '20:00' }), { hoje, agora: 0 }); } });
  const { total, pessoas } = CD.equilibrio.medir(e, D.somar(SEGUNDA, 14), D.somar(SEGUNDA, 41));
  const parte = pessoas.p1.feito / total;
  assert.ok(Math.abs(parte - 0.5) < 0.06, `Patrick ficou com ${Math.round(parte * 100)}%`);
});

test('compensação: depois de um dia segurado pela outra pessoa, as próximas vão para quem saiu', () => {
  const e = casa([tarefa('Louça', { janela: 'tarde', minutos: 40 }), tarefa('Cama', { janela: 'manha', minutos: 40 })], livres);
  e.meta = { uteis: { p1: 50, p2: 50 }, fds: { p1: 50, p2: 50 } };
  R.definir(e, fora({ data: SEGUNDA }), { hoje: SEGUNDA, agora: 0 });
  assert.deepEqual(e.tarefas.map((t) => t.proxima.resp), [['p2'], ['p2']]);
  for (const t of e.tarefas) CD.acoes.concluir(e, t.id, { hoje: SEGUNDA, agora: 900 });
  assert.ok(e.tarefas.some((t) => t.proxima.data === TERCA && String(t.proxima.resp) === 'p1'));
  const falta = CD.equilibrio.espaco(e, SEGUNDA);
  assert.ok(Math.abs(falta.p1 - falta.p2) <= 8.01, 'o que está marcado já aproxima os dois');
  assert.equal(e.creditos.length, 0, 'conta pelo esforço, sem favor em dobro');
});

test('o que era de quem ficou em casa não passa para quem chega tarde: a compensação vem depois do dia', () => {
  const e = casa([umaVez('Passar pano', { janela: 'tarde', minutos: 40, esforco: 'medio' }), tarefa('Louça', { janela: 'noite' })], livres);
  e.meta = { uteis: { p1: 50, p2: 50 }, fds: { p1: 50, p2: 50 } };
  por(e, 'Passar pano', 'p1', 'tarde');
  achar(e, 'Louça').ultima = null;
  const linhas = R.previa(e, fora({ chega: '20:00' }), op);
  const l = Object.fromEntries(linhas.map((x) => [x.nome, x]));
  assert.equal(l['Passar pano'].tipo, 'muda');
  assert.deepEqual([l.Louça.antes.resp, l.Louça.depois.resp, l.Louça.tipo], [['p2'], ['p2'], 'igual']);
});

test('cancelar volta exatamente à distribuição de antes', () => {
  const e = casa(CD.modelo.MODELO, livres);
  const data = D.somar(SEGUNDA, 5); // sábado, o dia mais cheio
  for (const t of e.tarefas) if (t.proxima.data === data) t.proxima.resp = ['p1'];
  const antes = structuredClone(e);
  const x = R.definir(e, fora({ data, chega: '20:00' }), op);
  assert.notDeepEqual(lugares(e), lugares(antes), 'mudou alguma coisa');
  R.cancelar(e, x.id, op);
  assert.deepEqual(e, antes);
});

test('cancelar não desfaz o que alguém mudou à mão depois, nem traz tarefa para uma data que já passou', () => {
  const e = casa([umaVez('A', { minutos: 10 }), umaVez('B', { minutos: 10, esforco: 'pesado' })], livres);
  por(e, 'A', 'p1', 'tarde'); por(e, 'B', 'p1', 'tarde');
  const x = R.definir(e, fora({ chega: '20:00' }), op);
  CD.acoes.adiar(e, achar(e, 'A').id, QUARTA, op);
  R.cancelar(e, x.id, op);
  assert.equal(vez(e, 'A').data, QUARTA);
  assert.equal(vez(e, 'B').data, TERCA);
  R.definir(e, fora({ chega: '20:00' }), op);
  const foi = vez(e, 'B').data;
  R.cancelar(e, x.id, { hoje: foi, agora: 0 });
  assert.equal(vez(e, 'B').data, foi);
});

test('a escolha manual vence a automática, até no que ainda vai nascer', () => {
  const e = casa([umaVez('Receber o gás', { janela: 'tarde' }), umaVez('Passar roupa'), tarefa('Louça', { janela: 'noite', quem: 'qualquer' })], livres);
  por(e, 'Receber o gás', 'p1', 'tarde'); por(e, 'Passar roupa', 'p1', 'manha');
  const id = (n) => achar(e, n).id;
  R.definir(e, fora({ chega: '21:50', escolhas: [{ tarefa: id('Receber o gás'), quem: 'p1' }, { tarefa: id('Passar roupa'), quem: 'depois' }, { tarefa: id('Louça'), quem: 'p2' }] }), op);
  assert.deepEqual([vez(e, 'Receber o gás').resp, vez(e, 'Receber o gás').data, vez(e, 'Receber o gás').janela, vez(e, 'Receber o gás').aviso], [['p1'], TERCA, 'noite', 'apertado'], 'mesmo sem caber');
  assert.ok(vez(e, 'Passar roupa').data > TERCA);
  CD.acoes.concluir(e, id('Louça'), { ...op, por: ['p2'] });
  assert.deepEqual([vez(e, 'Louça').resp, vez(e, 'Louça').data, vez(e, 'Louça').fixo], [['p2'], TERCA, true]);
  for (const hoje of [SEGUNDA, TERCA]) CD.rodizio.revisar(e, { hoje, agora: 0 });
  assert.deepEqual([vez(e, 'Receber o gás').resp, vez(e, 'Louça').resp], [['p1'], ['p2']], 'abrir o app não muda a escolha');
});

test('data e pessoa marcadas à mão antes também ficam: só o período espera a chegada', () => {
  const e = casa([umaVez('Passar roupa')], livres);
  por(e, 'Passar roupa', 'p1', 'manha');
  vez(e, 'Passar roupa').fixo = true;
  R.definir(e, fora(), op);
  const o = vez(e, 'Passar roupa');
  assert.deepEqual([o.data, o.resp, o.janela, o.fixo], [TERCA, ['p1'], 'noite', true]);
});

test('a exceção vale só naquele dia, não toca na rotina, e editar troca em vez de somar', () => {
  const e = casa([umaVez('Passar roupa')], livres);
  const rotina = structuredClone(e.pessoas[0].rotina);
  R.definir(e, fora(), op);
  R.definir(e, fora({ chega: '16:00' }), op);
  assert.equal(e.excecoes.length, 1);
  assert.equal(e.excecoes[0].chega, '16:00');
  assert.deepEqual(e.pessoas[0].rotina, rotina);
  const dia = (data) => CD.disponibilidade.doDia(e, e.pessoas[0], data).janelas.manha.situacao;
  assert.deepEqual([dia(SEGUNDA), dia(TERCA), dia(QUARTA)], ['livre', 'fora', 'livre']);
  assert.equal(R.definir(e, fora({ sai: '18:00', chega: '08:00' }), op), null, 'chegar antes de sair não vale');
  assert.equal(R.definir(e, fora({ data: D.somar(SEGUNDA, -1) }), op), null, 'dia que passou não vale');
});

test('em casa num dia em que estaria fora: entra na divisão; folga recebe metade do teto; viagem não recebe nada', () => {
  const e = casa([umaVez('Receber o gás', { janela: 'manha', minutos: 40 })], (x) => { x.pessoas[0].rotina = CD.disponibilidade.rotinaModelo('livre'); });
  por(e, 'Receber o gás', 'p1', 'manha');
  e.historico.push(...casa([]).historico);
  e.creditos.push({ id: 'c', data: SEGUNDA, de: 'p2', para: 'p1', pontos: 20, saldo: 20, tarefa: '', nome: 'x', vence: SEGUNDA });
  R.definir(e, { pessoa: 'p2', data: TERCA, tipo: 'casa' }, op);
  assert.deepEqual(vez(e, 'Receber o gás').resp, ['p2']);
  R.definir(e, { pessoa: 'p2', data: TERCA, tipo: 'folga' }, op);
  assert.equal(CD.equilibrio.teto(e, e.pessoas[1], TERCA), e.pessoas[1].teto.uteis / 2);
  R.definir(e, { pessoa: 'p1', data: TERCA, tipo: 'viagem' }, op);
  CD.rodizio.revisar(e, op);
  assert.ok(!e.tarefas.some((t) => t.proxima.data === TERCA && t.proxima.resp.includes('p1')));
});

test('a rotina do dia vale no lugar de uma viagem mais longa', () => {
  const e = casa([], livres);
  e.excecoes.push(excecao('p1', 'viagem', SEGUNDA, QUARTA));
  R.definir(e, { pessoa: 'p1', data: TERCA, tipo: 'casa' }, op);
  assert.deepEqual([SEGUNDA, TERCA, QUARTA].map((d) => CD.disponibilidade.bloqueado(e, 'p1', d)), [true, false, true]);
});

test('a prévia diz o que muda, o que espera e o que desliza, sem mexer no quadro, e é o que acontece ao salvar', () => {
  const e = casa([umaVez('Receber o gás', { janela: 'tarde' }), umaVez('Dobrar roupa', { minutos: 10 }), umaVez('Regar', { minutos: 10 }), umaVez('Lavar o quintal', { esforco: 'pesado', minutos: 15 }), tarefa('Louça', { janela: 'noite', quem: 'p2' })], livres);
  for (const n of ['Receber o gás', 'Dobrar roupa', 'Regar', 'Lavar o quintal']) por(e, n, 'p1', 'tarde');
  const antes = JSON.stringify(e);
  const linhas = R.previa(e, fora({ chega: '20:00' }), op);
  assert.equal(JSON.stringify(e), antes);
  const tipo = Object.fromEntries(linhas.map((l) => [l.nome, l.tipo]));
  assert.deepEqual([tipo['Receber o gás'], tipo['Dobrar roupa'], tipo.Regar, tipo['Lavar o quintal']], ['muda', 'espera', 'espera', 'desliza']);
  assert.ok('Louça' in tipo, 'a de todo dia aparece mesmo sem ter nascido');
  R.definir(e, fora({ chega: '20:00' }), op);
  CD.rodizio.revisar(e, op);
  const real = CD.rodizio.projetar(e, 2, op).filter((x) => x.data === TERCA);
  for (const l of linhas.filter((x) => x.depois.data === TERCA)) assert.deepEqual(real.find((x) => x.tarefa === l.tarefa).resp, l.depois.resp, l.nome);
  const louca = achar(e, 'Louça').id;
  const outra = R.previa(e, fora({ chega: '20:00', escolhas: [{ tarefa: louca, quem: 'depois' }] }), op).find((l) => l.tarefa === louca);
  assert.deepEqual([outra.tipo, outra.escolha], ['desliza', 'depois']);
});

test('quadro grande, rotina marcada para daqui a duas semanas: a prévia não trava a tela', () => {
  const e = casa(CD.modelo.MODELO);
  viver(e, 60);
  const hoje = D.somar(SEGUNDA, 60);
  const inicio = performance.now();
  R.previa(e, fora({ data: D.somar(hoje, 14) }), { hoje, agora: 600 });
  const ms = performance.now() - inicio;
  assert.ok(ms < 1500, `${Math.round(ms)} ms`);
});

test('backup: a rotina vai e volta igual, juntar não duplica, e dados antigos continuam entrando', () => {
  const e = casa(CD.modelo.MODELO, livres);
  for (const t of e.tarefas.slice(0, 4)) t.proxima = { vence: TERCA, fixo: false, data: TERCA, janela: 'tarde', resp: ['p1'], motivo: { cod: 'livre' }, aviso: '' };
  R.definir(e, fora({ chega: '20:00', escolhas: [{ tarefa: e.tarefas[0].id, quem: 'p1' }] }), op);
  const { dados } = CD.modelo.lerBackup(CD.modelo.criarBackup(e, ''), SEGUNDA);
  assert.deepEqual(dados.excecoes, e.excecoes);
  assert.deepEqual(lugares(dados), JSON.parse(JSON.stringify(lugares(e))));
  assert.equal(CD.modelo.juntar(e, dados).dados.excecoes.length, 1);
  assert.equal(CD.modelo.limparEstado({ ...e, excecoes: [...e.excecoes, ...e.excecoes] }, SEGUNDA).excecoes.length, 1);
  R.cancelar(dados, dados.excecoes[0].id, op);
  assert.ok(dados.tarefas.slice(0, 4).every((t) => t.proxima.data === TERCA && t.proxima.janela === 'tarde'), 'dá para cancelar depois de restaurar');
  const antiga = excecao('p2', 'presencial', TERCA, TERCA, { chega: '19:30' });
  assert.deepEqual(CD.modelo.limparEstado({ ...casa([]), excecoes: [antiga] }, SEGUNDA).excecoes, [antiga]);
});
