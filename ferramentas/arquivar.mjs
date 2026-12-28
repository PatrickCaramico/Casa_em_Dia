/* Recria versoes/<x.y.z>/ a partir das tags do git, para a visita às versões antigas: npm run arquivar.
   Entram todas as versões do CHANGELOG menos a mais nova. Os arquivos são os da tag; só o index.html ganha a linha da visita. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { versoes } from './marca.mjs';

const raiz = fileURLToPath(new URL('../', import.meta.url));
const git = (a, input) => execFileSync('git', a, { cwd: raiz, maxBuffer: 1 << 28, input });
const DO_APP = /^(index\.html|manifest\.json|css\/|js\/|fontes\/|icones\/)/;
export const injetar = (html, versao) => html.replace(/<title>/, `<script src="../visita.js" data-versao="${versao}"></script>\n$&`);

/** [caminho, conteúdo] de tudo que a versão arquivada deve ter. */
export function arquivosDaTag(versao) {
  const nomes = git(['ls-tree', '-r', '--name-only', '-z', `refs/tags/v${versao}`]).toString().split('\0').filter((c) => DO_APP.test(c));
  // Um processo só para todos os arquivos: abrir um git para cada levava mais de um minuto no Windows. A resposta é "id tipo tamanho", o conteúdo e uma quebra.
  const tudo = git(['cat-file', '--batch'], nomes.map((c) => `refs/tags/v${versao}:${c}\n`).join(''));
  let k = 0;
  return nomes.map((c) => {
    const fim = tudo.indexOf(10, k);
    const tamanho = Number(tudo.toString('utf8', k, fim).split(' ')[2]);
    const b = tudo.subarray(fim + 1, fim + 1 + tamanho);
    k = fim + tamanho + 2;
    return [c, c === 'index.html' ? Buffer.from(injetar(b.toString(), versao)) : b];
  });
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const { versao } of versoes().slice(1)) {
    const arquivos = arquivosDaTag(versao);
    for (const [caminho, conteudo] of arquivos) {
      const destino = join(raiz, 'versoes', versao, caminho);
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, conteudo);
    }
    console.log(`versoes/${versao}: ${arquivos.length} arquivos`);
  }
}
