/* Atualiza no sw.js a lista do que fica guardado e a marca do conteúdo. Rode antes de publicar: npm run marca. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const raiz = new URL('../', import.meta.url);
const ler = (f) => readFileSync(new URL(f, raiz));
const pasta = (p, r) => readdirSync(new URL(`${p}/`, raiz)).filter((f) => r.test(f)).sort().map((f) => `${p}/${f}`);

export function calcular() {
  const html = ler('index.html').toString();
  const js = [...html.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
  const arquivos = ['./', 'manifest.json', 'css/estilo.css', ...js, ...pasta('fontes', /woff2$/), 'icones/icone.svg', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];
  const h = createHash('sha256');
  for (const a of arquivos) {
    const b = ler(a === './' ? 'index.html' : a);
    h.update(/\.(woff2|png)$/.test(a) ? b : b.toString().replace(/\r\n/g, '\n')); // no Windows o git pode trocar as quebras de linha
  }
  return { arquivos, marca: h.digest('hex').slice(0, 10), versao: JSON.parse(ler('package.json')).version };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { arquivos, marca, versao } = calcular();
  const sw = ler('sw.js').toString().replace(/VERSAO = '.*'/, `VERSAO = '${versao}'`).replace(/MARCA = '.*'/, `MARCA = '${marca}'`)
    .replace(/ARQUIVOS = \[[\s\S]*?\];/, `ARQUIVOS = [\n${arquivos.map((a) => `  '${a}'`).join(',\n')}\n];`);
  writeFileSync(new URL('sw.js', raiz), sw);
  console.log(`sw.js: ${versao}, marca ${marca}, ${arquivos.length} arquivos`);
}
