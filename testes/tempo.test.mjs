/* O tempo real aprendido: a conta converge, vale em todo lugar que usa duração, e não mexe em nada quando ninguém responde. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CD, casa, tarefa, viver, SEGUNDA } from './base.mjs';
const T = CD.tempo;
const D = CD.datas;
const op = (hoje = SEGUNDA, agora = 600) => ({ hoje, agora });
const achar = (e, nome) => e.tarefas.find((t) => t.nome === nome);

/** Conclui uma tarefa diária por vários dias, com uma resposta em cada. Devolve o dia seguinte. */
function responder(e, nome, respostas, inicio = SEGUNDA) {
  respostas.forEach((r, k) => {
    const hoje = D.somar(inicio, k);
    const t = achar(e, nome);
    const id = CD.acoes.idDaVez(t, t.proxima);
    CD.acoes.concluir(e, t.id, { ...op(hoje), por: ['p1'] });
    if (r) CD.acoes.responderTempo(e, id, r, op(hoje));
  });
  return D.somar(inicio, respostas.length);
}
/** Quem leva `verdade` minutos e responde sinceramente. Diferença menor que 1 minuto, ou que `sente`, ninguém nota. */
function pessoaSincera(minutos, verdade, sente = 0.15, vezes = 40) {
  const r = [];
  const l = [];
  for (let k = 0; k < vezes; k++) {
    const agora = l.at(-1) || minutos;
    r.push(Math.abs(verdade - agora) < 1 || Math.abs(Math.log(verdade / agora)) < Math.log(1 + sente) ? 'igual' : verdade > agora ? 'mais' : 'menos');
    l.push(T.repetir(minutos, r).at(-1));
  }
  return l;
}

test('converge para o tempo real sem ficar indo e vindo', () => {
  for (const minutos of [5, 10, 15, 20, 30, 45, 60, 90]) for (const fator of [0.5, 0.6, 0.75, 0.9, 1, 1.1, 1.3, 1.6, 2, 2.3]) {
    const verdade = minutos * fator;
    const l = pessoaSincera(minutos, verdade);
    const fim = l.at(-1);
    assert.ok(Math.abs(Math.log(fim / verdade)) <= Math.log(1.2) || Math.abs(fim - verdade) <= 1, `${minutos} min, na verdade ${verdade}: parou em ${fim}`);
    assert.equal(new Set(l.slice(-15)).size, 1, `${minutos} min, na verdade ${verdade}: continua mudando ${l}`);
    // Mudanças de lado: passa do ponto no máximo uma vez.
    const lados = l.slice(1).map((x, k) => Math.sign(x - l[k])).filter(Boolean);
    assert.ok(lados.filter((x, k) => k && x !== lados[k - 1]).length <= 2, `${minutos}/${verdade}: ${l}`);
  }
});
test('com alguém exigente demais, fica entre dois valores vizinhos, sem se afastar', () => {
  for (const verdade of [17.3, 27, 13, 67]) {
    const fim = new Set(pessoaSincera(20, Math.min(50, verdade), 0.03).slice(-20));
    assert.ok(fim.size <= 2, `${verdade}: ${[...fim]}`);
    for (const x of fim) assert.ok(Math.abs(Math.log(x / Math.min(50, verdade))) < Math.log(1.25), `${verdade}: ${x}`);
  }
});
test('uma resposta sozinha não vira a estimativa, e respostas que se contradizem também não', () => {
  assert.deepEqual(T.repetir(20, ['mais', 'mais']), [20, 20]);
  assert.deepEqual(T.repetir(20, ['mais', 'mais', 'mais']), [20, 20, 25]);
  assert.deepEqual(T.repetir(20, ['menos', 'menos', 'menos']), [20, 20, 15]);
  const l = T.repetir(20, Array.from({ length: 30 }, (_, k) => (k % 2 ? 'mais' : 'menos')));
  assert.deepEqual([...new Set(l)], [20]);
  // Já estável, uma resposta fora da curva não tira do lugar.
  const firme = [...Array(3).fill('mais'), ...Array(8).fill('igual')];
  assert.equal(T.repetir(20, firme).at(-1), 25);
  assert.equal(T.repetir(20, [...firme, 'mais']).at(-1), 25);
});
test('piso e teto, em minutos redondos', () => {
  for (const m of [1, 2, 5, 17, 20, 45, 200, 480]) {
    const cima = T.repetir(m, Array(60).fill('mais')).at(-1);
    const baixo = T.repetir(m, Array(60).fill('menos')).at(-1);
    assert.ok(cima <= Math.min(480, m * 2.5) && cima >= m, `${m} sobe para ${cima}`);
    assert.ok(baixo >= Math.max(1, m * 0.4) && baixo <= m, `${m} desce para ${baixo}`);
    for (const x of [cima, baixo]) assert.ok(x === m || x <= 12 || x % 5 === 0, `${x} não é redondo`);
  }
});

test('concluir sem responder não muda nada', () => {
  const [a, b] = [casa([tarefa('Louça'), tarefa('Pano')]), casa([tarefa('Louça'), tarefa('Pano')])];
  viver(a, 10);
  viver(b, 10);
  CD.tempo.medirTudo(b);
  assert.ok(a.historico.every((h) => !('tempo' in h)) && a.tarefas.every((t) => !('real' in t)));
  assert.deepEqual(a.tarefas.map((t) => t.proxima.data), b.tarefas.map((t) => t.proxima.data));
});
test('zerar e editar a duração voltam ao estimado; o estimado continua sendo o que a pessoa escreveu', () => {
  const e = casa([tarefa('Louça')]);
  const hoje = responder(e, 'Louça', Array(3).fill('mais'));
  const t = achar(e, 'Louça');
  assert.deepEqual([t.minutos, t.real, T.real(t)], [20, 25, 25]);
  CD.acoes.zerarTempo(e, t.id, op(hoje));
  assert.equal(T.real(t), 20);
  assert.ok(e.historico.every((h) => !h.tempo));
  const depois = responder(e, 'Louça', Array(3).fill('menos'), hoje);
  assert.equal(T.real(t), 15);
  CD.acoes.salvar(e, { id: t.id, nome: 'Louça toda' }, op(depois));
  assert.equal(T.real(t), 15, 'mudar o nome não apaga o que aprendeu');
  CD.acoes.salvar(e, { id: t.id, minutos: 30 }, op(depois));
  assert.equal(T.real(t), 30);
});

test('rodízio: quem não tem o tempo real deixa de receber, e o motivo diz que foi o tempo na prática', () => {
  // Só cabem 15 minutos no home office, e à noite o Patrick sai: com 15 estimados é dele; se na prática leva 20, não cabe mais.
  const e = casa([tarefa('Mesa', { minutos: 15, esforco: 'medio', janela: 'manha' })], (x) => { x.pessoas[0].rotina.forEach((d) => { d.noite = 'fora'; }); x.pessoas[1].rotina = CD.disponibilidade.rotinaModelo('livre'); x.meta = { uteis: { p1: 100, p2: 0 }, fds: { p1: 100, p2: 0 } }; });
  const t = achar(e, 'Mesa');
  assert.deepEqual(t.proxima.resp, ['p1']);
  t.real = 20;
  const nova = CD.rodizio.distribuir(e, t, SEGUNDA, op(SEGUNDA, 0));
  assert.deepEqual(nova.resp, ['p2']);
  assert.equal(nova.motivo.real, T.real(t));
  assert.match(CD.resumos.textoMotivo(e, { ...nova }, SEGUNDA), new RegExp(`Na prática ela leva ~${T.real(t)} min, e isso mudou a escolha`));
  assert.ok(!CD.rodizio.distribuir(e, { ...t, real: 0 }, SEGUNDA, op(SEGUNDA, 0)).motivo.real);
  const lido = CD.modelo.limparEstado(JSON.parse(JSON.stringify({ ...e, tarefas: [{ ...t, proxima: { vence: SEGUNDA, ...nova } }] })), SEGUNDA);
  assert.equal(lido.tarefas[0].proxima.motivo.real, T.real(t), 'o motivo sobrevive a fechar o app');
});
test('teto da noite: a que na prática passa de 45 min não fica para quem chega às 20h', () => {
  const e = casa([tarefa('Jantar', { minutos: 40, quem: 'p2', janela: 'noite' })]);
  const t = achar(e, 'Jantar');
  assert.equal(CD.rodizio.barra(e, t, ['p2'], SEGUNDA, 'noite', CD.rodizio.cargas(e, SEGUNDA, t.id)), '');
  responder(e, 'Jantar', Array(3).fill('mais'));
  assert.equal(T.real(t), 50);
  const quarta = D.somar(SEGUNDA, 9);
  assert.equal(CD.rodizio.barra(e, t, ['p2'], quarta, 'noite', CD.rodizio.cargas(e, quarta, t.id)), 'tempo');
});
test('tenho 10 minutos: sai o que na prática não cabe e entra o que ficou mais rápido', () => {
  const e = casa([tarefa('Plantas', { minutos: 10 }), tarefa('Lixo', { minutos: 12 })]);
  const hoje = responder(e, 'Plantas', Array(3).fill('mais'));
  responder(e, 'Lixo', Array(3).fill('menos'));
  const r = CD.modos.montarRapido(e, 'p1', 10, op(hoje));
  assert.deepEqual(r.itens.map((i) => [i.nome, i.minutos]), [['Lixo', T.real(achar(e, 'Lixo'))]]);
  assert.ok(r.total <= 10);
});
test('o total do dia, os pontos e a previsão da semana usam o aprendido; o que já foi feito não muda', () => {
  const e = casa([tarefa('Louça')]);
  const hoje = responder(e, 'Louça', Array(4).fill('mais'));
  const t = achar(e, 'Louça');
  assert.equal(T.real(t), 30);
  assert.equal(CD.equilibrio.pontos(t), 3);
  assert.ok(CD.rodizio.projetar(e, 5, op(hoje)).filter((x) => x.tarefa === t.id).every((x) => x.minutos === 30));
  assert.deepEqual(e.historico.map((h) => h.minutos), [20, 20, 20, 25]);
  const dia = CD.dias.itens(e, hoje, op(hoje), CD.rodizio.projetar(e, 2, op(hoje)));
  assert.equal(CD.dias.minutos(CD.dias.pendentes(dia)), 30);
  assert.equal(CD.resumos.tempo(t), '~30 min');
});

test('reabrir tira a resposta da conta; o lugar escolhido à mão não muda por causa dela', () => {
  const e = casa([tarefa('Louça')]);
  const hoje = responder(e, 'Louça', Array(3).fill('mais'));
  const t = achar(e, 'Louça');
  CD.acoes.reabrir(e, e.historico.at(-1).id, op(D.somar(hoje, -1)));
  assert.equal(T.real(t), 20);
  const f = casa([tarefa('Louça')]);
  const h2 = responder(f, 'Louça', ['mais', 'mais', '']);
  const u = achar(f, 'Louça');
  CD.acoes.adiar(f, u.id, D.somar(h2, 2), op(h2));
  const antes = structuredClone(u.proxima);
  CD.acoes.responderTempo(f, f.historico.at(-1).id, 'mais', op(h2));
  assert.equal(T.real(u), 25);
  assert.deepEqual(u.proxima, antes);
});
test('corrigir muda só a resposta quando só ela mudou, sem anotação no Histórico', () => {
  const e = casa([tarefa('Louça')]);
  responder(e, 'Louça', ['mais']);
  const [h] = e.historico;
  const igual = { por: h.por, data: h.data, hora: h.hora };
  assert.equal(CD.acoes.corrigir(e, h.id, { ...igual, tempo: 'mais' }, op()), null);
  assert.ok(CD.acoes.corrigir(e, h.id, { ...igual, tempo: 'menos' }, op()));
  assert.deepEqual([h.tempo, h.passos], ['menos', undefined]);
  CD.acoes.corrigir(e, h.id, { ...igual, tempo: '' }, op());
  assert.ok(!('tempo' in h));
});

test('vai no backup, volta igual, e nada guarda quem respondeu', () => {
  const e = casa([tarefa('Louça')]);
  const hoje = responder(e, 'Louça', Array(4).fill('mais'));
  const { dados } = CD.modelo.lerBackup(CD.modelo.criarBackup(e, 'x'), hoje);
  assert.equal(T.real(dados.tarefas[0]), 30);
  assert.deepEqual(dados.historico.map((h) => h.tempo), Array(4).fill('mais'));
  const torto = CD.modelo.limparEstado({ ...e, tarefas: [{ ...e.tarefas[0], real: 999 }], historico: [{ ...e.historico[0], tempo: '<b>' }] }, hoje);
  assert.ok(!torto.tarefas[0].real && !torto.historico[0].tempo);
  assert.ok(e.pessoas.every((p) => !/tempo|real/i.test(Object.keys(p).join())));
});
test('a pergunta vem ligada e se desliga por perfil', () => {
  const e = casa();
  assert.equal(CD.perfis.prefsDe(e, 'p1').perguntarTempo, true);
  e.pessoas[0].prefs.perguntarTempo = false;
  const l = CD.modelo.limparEstado(JSON.parse(JSON.stringify(e)), SEGUNDA);
  assert.deepEqual([CD.perfis.prefsDe(l, 'p1').perguntarTempo, CD.perfis.prefsDe(l, 'p2').perguntarTempo], [false, true]);
});

test('sugestão: só quando o real fica longe várias vezes seguidas; aceitar muda o estimado e recomeça', () => {
  const e = casa([tarefa('Louça')]);
  let hoje = responder(e, 'Louça', Array(4).fill('mais'));
  assert.equal(CD.insights.deHoje(e, hoje), null, 'longe uma vez só ainda não é costume');
  hoje = responder(e, 'Louça', ['igual', 'igual'], hoje);
  const d = CD.insights.deHoje(e, hoje);
  assert.deepEqual([d.tipo, d.de, d.minutos], ['tempo', 20, 30]);
  assert.match(CD.insights.texto(d).frase, /estimada em 20 min, mas na prática tem levado cerca de 30 min/);
  const f = structuredClone(e);
  const t = CD.insights.aceitar(e, d.tarefa, 'tempo', op(hoje));
  assert.deepEqual([t.minutos, T.real(t), t.real], [30, 30, undefined]);
  assert.equal(CD.insights.deHoje(e, hoje), null);
  CD.insights.ignorar(f, d.tarefa, 'tempo', hoje);
  assert.equal(CD.insights.deHoje(f, D.somar(hoje, 30)), null);
  assert.equal(T.real(f.tarefas[0]), 30, 'dispensar a sugestão não desliga o aprendido');
});
