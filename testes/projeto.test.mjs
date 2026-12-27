/* Confere o que costuma passar batido: contraste dos dois temas, versão, arquivos guardados e nenhum endereço de fora. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CD, LOGICA, ordemNaPagina } from './base.mjs';
import { calcular } from '../ferramentas/marca.mjs';
const ler = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const css = ler('css/estilo.css');
const variaveis = (bloco) => Object.fromEntries([...bloco.matchAll(/--([\w-]+):\s*(#[0-9a-f]{3,6})\b/gi)].map((m) => [m[1], m[2]]));
const escuro = variaveis(css.match(/:root \{([\s\S]*?)\n\}/)[1]);
const claro = { ...escuro, ...variaveis(css.match(/\[data-tema="claro"\] \{([\s\S]*?)\n\}/)[1]) };
const luz = (hex) => {
  const h = hex.length === 4 ? [...hex.slice(1)].map((c) => c + c).join('') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
for (const [nome, t] of [['escuro', escuro], ['claro', claro]]) {
  test(`contraste do tema ${nome}: textos 4,5 e partes gráficas 3`, () => {
    const conferir = (frente, fundo, minimo) => { const c = contraste(t[frente], t[fundo]); assert.ok(c >= minimo, `${frente} sobre ${fundo}: ${c.toFixed(2)}`); };
    for (const fundo of ['fundo', 'superficie', 'superficie-2']) for (const frente of ['texto', 'suave', 'elo', 'alerta', 'perigo']) conferir(frente, fundo, 4.5);
    for (const fundo of ['ceu-1', 'ceu-2']) for (const frente of ['texto', 'suave']) conferir(frente, fundo, 4.5);
    for (const fundo of ['acento', 'acento-2']) conferir('sobre-acento', fundo, 4.5);
    for (const cor of Object.keys(CD.modelo.CORES)) { conferir('tinta', `${cor}-b`, 4.5); conferir(cor, 'superficie', 3); }
    conferir('linha-forte', 'superficie', 3);
    conferir('fundo', 'perigo', 4.5);
  });
}
test('a versão é a mesma em todo lugar', () => {
  const { version } = JSON.parse(ler('package.json'));
  assert.equal(CD.modelo.VERSAO_APP, version);
  assert.match(ler('sw.js'), new RegExp(`VERSAO = '${version.replace(/\./g, '\\.')}'`));
  assert.match(ler('CHANGELOG.md'), new RegExp(`## ${version.replace(/\./g, '\\.')}`));
});
test('sw.js guarda todos os arquivos na versão atual (se falhar: npm run marca)', () => {
  const { arquivos, marca } = calcular();
  const sw = ler('sw.js');
  assert.ok(sw.includes(`MARCA = '${marca}'`), 'algum arquivo mudou depois da última marca');
  for (const a of arquivos) assert.ok(sw.includes(`'${a}'`), a);
});
test('todos os módulos estão na página, com a lógica na mesma ordem dos testes', () => {
  assert.deepEqual([...ordemNaPagina].sort(), readdirSync(new URL('../js/', import.meta.url)).map((f) => f.replace('.js', '')).sort());
  assert.deepEqual(ordemNaPagina.filter((f) => LOGICA.includes(f)), LOGICA);
});
test('nenhum pedido para fora: só links que a pessoa toca', () => {
  const permitidos = /^https:\/\/(wa\.me\/|github\.com\/PatrickCaramico\/)/;
  for (const f of readdirSync(new URL('../js/', import.meta.url))) {
    const js = ler(`js/${f}`);
    for (const [u] of js.matchAll(/https?:\/\/[^\s'"`)]+/g)) assert.match(u, permitidos, f);
    assert.ok(!/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket/.test(js), f);
  }
  assert.ok(!/url\("?https?:|@import/.test(css));
  assert.match(ler('index.html'), /connect-src 'self'/);
});
