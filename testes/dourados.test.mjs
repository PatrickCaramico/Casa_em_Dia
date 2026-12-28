/* O backup de exemplo de cada versão, desde a 1.0.0, abre na versão atual sem perder nada. Os arquivos vêm de npm run dourados. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { CD } from './base.mjs';
import { versoes } from '../ferramentas/marca.mjs';

const HOJE = '2027-01-19'; // o último dia da história é 2027-01-19
const arquivo = (v) => new URL(`backups/${v}.json`, import.meta.url);
/** Tudo o que havia no antigo está no novo, com o mesmo valor. O novo pode ter campos a mais. Devolve o caminho do que se perdeu. */
function perdas(antigo, novo, onde = '') {
  if (Array.isArray(antigo)) {
    if (!Array.isArray(novo) || novo.length < antigo.length) return [`${onde}: ${antigo.length} viraram ${novo && novo.length}`];
    const porId = antigo.length && antigo.every((x) => x && x.id);
    return antigo.flatMap((x, k) => perdas(x, porId ? novo.find((y) => y.id === x.id) : novo[k], `${onde}[${porId ? x.id : k}]`));
  }
  if (antigo && typeof antigo === 'object') return novo && typeof novo === 'object' ? Object.keys(antigo).flatMap((k) => perdas(antigo[k], novo[k], `${onde}.${k}`)) : [`${onde}: sumiu`];
  return Object.is(antigo, novo) ? [] : [`${onde}: ${JSON.stringify(antigo)} virou ${JSON.stringify(novo)}`];
}

test('toda versão tem o seu backup de exemplo (se falhar: npm run dourados)', () => {
  for (const { versao } of versoes()) {
    assert.ok(existsSync(arquivo(versao)), versao);
    assert.equal(JSON.parse(readFileSync(arquivo(versao), 'utf8')).versaoApp, versao);
  }
});
for (const { versao } of versoes()) {
  test(`backup da ${versao} restaura sem perder tarefa, histórico, perfil nem mais nada`, () => {
    const texto = readFileSync(arquivo(versao), 'utf8');
    const { versao: formato, ...antigo } = JSON.parse(texto).dados;
    assert.ok(formato <= CD.modelo.VERSAO_DADOS);
    assert.ok(antigo.tarefas.length >= 17 && antigo.historico.length >= 50 && antigo.projetos.length === 1);
    const r = CD.modelo.lerBackup(texto, HOJE);
    assert.equal(r.erro, undefined);
    assert.deepEqual(perdas(antigo, r.dados), []);
    assert.deepEqual(r.dados.pessoas.map((p) => p.nome), ['Ana', 'Téo']);
    assert.equal(r.dados.historico.length, antigo.historico.length);
    // E o quadro anda: o dia seguinte se organiza, conclui e salva de novo igual.
    const amanha = CD.datas.somar(HOJE, 1);
    CD.rodizio.revisar(r.dados, { hoje: amanha, agora: 0 });
    const t = CD.equilibrio.abertas(r.dados).find((x) => x.proxima.resp.length);
    assert.ok(CD.acoes.concluir(r.dados, t.id, { por: t.proxima.resp, hoje: amanha, agora: 1200 }));
    const salvo = JSON.parse(JSON.stringify(r.dados));
    assert.deepEqual(CD.modelo.limparEstado(salvo, amanha), salvo);
  });
}
