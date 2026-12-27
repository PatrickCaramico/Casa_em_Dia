import test from 'node:test';
import assert from 'node:assert/strict';
import { CD } from './base.mjs';
const { primeira, proxima, descrever } = CD.recorrencia;
const D = CD.datas;
const feitaNoDia = (freq, vence) => proxima(freq, { vence, feito: vence });
/** As próximas n datas, sempre fazendo no dia. */
const serie = (freq, inicio, n) => { const s = []; let d = inicio; for (let k = 0; k < n; k++) { d = feitaNoDia(freq, d); s.push(d); } return s; };

test('todo dia, com virada de mês, de ano e 29 de fevereiro', () => {
  assert.equal(feitaNoDia({ tipo: 'diaria' }, '2027-01-31'), '2027-02-01');
  assert.equal(feitaNoDia({ tipo: 'diaria' }, '2027-12-31'), '2028-01-01');
  assert.equal(feitaNoDia({ tipo: 'diaria' }, '2028-02-28'), '2028-02-29');
  assert.equal(feitaNoDia({ tipo: 'diaria' }, '2027-02-28'), '2027-03-01');
});
test('dias escolhidos da semana', () => {
  const f = { tipo: 'dias', dias: [1, 3, 5] };
  assert.deepEqual(serie(f, '2027-01-04', 4), ['2027-01-06', '2027-01-08', '2027-01-11', '2027-01-13']);
  assert.equal(primeira(f, '2027-01-05'), '2027-01-06');
});
test('a cada X dias conta a partir de quando foi feita', () => {
  const f = { tipo: 'intervalo', n: 3 };
  assert.equal(proxima(f, { vence: '2027-01-04', feito: '2027-01-06' }), '2027-01-09');
  assert.equal(feitaNoDia(f, '2027-02-27'), '2027-03-02');
  assert.equal(primeira(f, '2027-01-10', '2027-01-09'), '2027-01-12');
});
test('semanal volta sempre ao mesmo dia, mesmo feita atrasada ou adiantada', () => {
  const f = { tipo: 'semanal', dia: 6 };
  assert.equal(feitaNoDia(f, '2027-01-09'), '2027-01-16');
  assert.equal(proxima(f, { vence: '2027-01-09', feito: '2027-01-12' }), '2027-01-16');
  assert.equal(proxima(f, { vence: '2027-01-09', feito: '2027-01-07' }), '2027-01-16', 'adiantada não repete no mesmo sábado');
  assert.equal(proxima(f, { vence: '2027-01-09', feito: '2027-01-15' }), '2027-01-23', 'feita na sexta não volta no sábado');
});
test('quinzenal mantém a quinzena', () => {
  const f = { tipo: 'quinzenal', dia: 0 };
  assert.deepEqual(serie(f, '2027-01-10', 3), ['2027-01-24', '2027-02-07', '2027-02-21']);
  assert.equal(proxima(f, { vence: '2027-01-10', feito: '2027-01-14' }), '2027-01-24');
  assert.equal(proxima(f, { vence: '2027-01-10', feito: '2027-01-22' }), '2027-02-07');
});
test('mensal no dia 31 usa o último dia e depois volta ao 31', () => {
  const f = { tipo: 'mensal', dia: 31 };
  assert.deepEqual(serie(f, '2027-01-31', 5), ['2027-02-28', '2027-03-31', '2027-04-30', '2027-05-31', '2027-06-30']);
  assert.equal(feitaNoDia(f, '2028-01-31'), '2028-02-29', 'ano bissexto');
  assert.equal(primeira(f, '2027-02-10'), '2027-02-28');
  assert.equal(feitaNoDia(f, '2027-12-31'), '2028-01-31');
});
test('mensal muito atrasada não vence de novo em seguida', () => {
  const f = { tipo: 'mensal', dia: 10 };
  assert.equal(proxima(f, { vence: '2027-01-10', feito: '2027-01-20' }), '2027-02-10');
  assert.equal(proxima(f, { vence: '2027-01-10', feito: '2027-02-08' }), '2027-03-10');
});
test('a cada X meses conta da última vez feita, inclusive 29 de fevereiro', () => {
  assert.equal(proxima({ tipo: 'meses', n: 3 }, { vence: '2027-01-10', feito: '2027-01-20' }), '2027-04-20');
  assert.equal(feitaNoDia({ tipo: 'meses', n: 12 }, '2028-02-29'), '2029-02-28');
  assert.equal(feitaNoDia({ tipo: 'meses', n: 6 }, '2027-08-31'), '2028-02-29');
  assert.equal(proxima({ tipo: 'meses', n: 1 }, { vence: '2027-01-31', feito: '2027-03-05', pulou: true }), '2027-03-31', 'pular respeita a data original');
});
test('uma vez só não volta', () => assert.equal(feitaNoDia({ tipo: 'unica', data: '2027-01-04' }, '2027-01-04'), null));
test('pular leva à próxima data normal, sem respiro', () => {
  assert.equal(proxima({ tipo: 'semanal', dia: 6 }, { vence: '2027-01-09', feito: '2027-01-15', pulou: true }), '2027-01-16');
  assert.equal(proxima({ tipo: 'diaria' }, { vence: '2027-01-04', feito: '2027-01-04', pulou: true }), '2027-01-05');
});
test('em todos os tipos a próxima é sempre depois de hoje e de quando vencia', () => {
  const tipos = [{ tipo: 'diaria' }, { tipo: 'dias', dias: [0, 2] }, { tipo: 'intervalo', n: 4 }, { tipo: 'semanal', dia: 3 }, { tipo: 'quinzenal', dia: 5 }, { tipo: 'mensal', dia: 30 }, { tipo: 'mensal', dia: 1 }, { tipo: 'meses', n: 2 }];
  for (const f of tipos) for (let k = 0; k < 800; k += 7) for (const atraso of [-2, 0, 1, 6, 13, 40]) for (const pulou of [false, true]) {
    const hoje = D.somar('2027-01-01', k);
    const vence = primeira(f, hoje);
    const feito = D.somar(vence, atraso);
    const n = proxima(f, { vence, feito, pulou });
    assert.ok(n > feito, `${JSON.stringify(f)} ${vence} ${feito} ${n}`);
    if (!['intervalo', 'meses'].includes(f.tipo)) assert.ok(n > vence);
  }
});
test('frequências em português', () => {
  assert.equal(descrever({ tipo: 'dias', dias: [0, 1, 5] }), 'seg, sex, dom');
  assert.equal(descrever({ tipo: 'meses', n: 12 }), 'uma vez por ano');
});
test('datas: semana começa na segunda e textos relativos', () => {
  assert.equal(D.segunda('2027-01-10'), '2027-01-04');
  assert.equal(D.relativa('2027-01-09', '2027-01-04'), 'sábado');
  assert.equal(D.para('2027-02-01', '2027-01-04'), 'para o dia 1º de fevereiro');
  assert.equal(D.valida('2027-02-30'), false);
  assert.equal(D.hoje(new Date(2027, 9, 17, 23, 59)), '2027-10-17');
});
