/* Um backup de exemplo de cada versão, em testes/backups/<x.y.z>.json: npm run dourados. Cada arquivo é criado pelo código daquela
   própria versão (o de versoes/, igual à tag), com a mesma história. Os que já existem não são refeitos: valem justamente por serem antigos. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { versoes } from './marca.mjs';

const INICIO = '2027-01-04';
const DIAS = 16;

/** Vive duas semanas com o que a versão tiver: o que ainda não existia nela fica de fora. */
function historia(CD) {
  const D = CD.datas;
  const A = CD.acoes;
  const e = CD.modelo.estadoInicial(INICIO);
  e.boasVindas = false;
  const M = CD.modelo;
  JSON.parse(JSON.stringify(M.MODELO)).forEach((t, k) => A.salvar(e, t, { hoje: INICIO, agora: 0, ...(t.manutencao ? { vence: D.somar(INICIO, 3 + k) } : {}) }));
  A.salvar(e, { nome: 'Regar a "horta" & <vasos>', comodo: 'geral', freq: { tipo: 'intervalo', cada: 3 }, minutos: 10, esforco: 'leve', janela: 'manha', quem: 'p2' }, { hoje: INICIO, agora: 0 });
  let hoje = INICIO;
  for (let k = 0; k < DIAS; k++) {
    hoje = D.somar(INICIO, k);
    if (k === 5) e.excecoes.push({ id: 'viagem1', pessoa: 'p2', tipo: 'viagem', de: hoje, ate: D.somar(hoje, 2), janelas: null, chega: '' });
    CD.rodizio.revisar(e, { hoje, agora: 0 });
    for (const t of CD.equilibrio.abertas(e).filter((x) => x.proxima.data <= hoje && x.proxima.resp.length)) {
      const id = A.idDaVez && A.idDaVez(t, t.proxima);
      if (k % 5 === 3 && t.nome === 'Tirar o lixo') { A.pular(e, t.id, { hoje, agora: 600 }); continue; }
      A.concluir(e, t.id, { por: t.proxima.resp, hoje, agora: 1200 });
      if (A.responderTempo && k % 2) A.responderTempo(e, id, 'mais', { hoje, agora: 1200 });
    }
  }
  if (CD.rotina) CD.rotina.definir(e, { pessoa: 'p1', data: D.somar(hoje, 1), tipo: 'presencial', sai: '08:00', chega: '19:30' }, { hoje, agora: 1200 });
  if (CD.compras) CD.compras.acabou(e, 'Café, Esponja', hoje);
  e.projetos.push(M.limparProjeto({ nome: 'Prateleira', comodo: 'sala', status: 'fazendo', custo: 180, criadoEm: INICIO, itens: [{ nome: 'Buchas', ok: true }, { nome: 'Nível', ok: false }] }));
  e.pessoas[0].nome = 'Ana';
  e.pessoas[1].nome = 'Téo';
  return M.criarBackup(M.limparEstado(JSON.parse(JSON.stringify(e)), hoje), `${hoje}T23:00:00.000Z`);
}
function backupDe(raiz) {
  const mundo = vm.createContext({ console, crypto, TextEncoder, TextDecoder, structuredClone, URL });
  mundo.globalThis = mundo;
  const ordem = [...readFileSync(new URL('index.html', raiz), 'utf8').matchAll(/src="js\/([\w-]+)\.js"/g)].map((m) => m[1]);
  for (const f of ordem.slice(0, ordem.indexOf('loja')).filter((x) => !['palco', 'tema'].includes(x))) vm.runInContext(readFileSync(new URL(`js/${f}.js`, raiz), 'utf8'), mundo, { filename: `${f}.js` });
  return historia(mundo.CD);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pasta = new URL('../testes/backups/', import.meta.url);
  mkdirSync(pasta, { recursive: true });
  versoes().forEach(({ versao }, k) => {
    const destino = new URL(`${versao}.json`, pasta);
    // O da versão em desenvolvimento acompanha o código até a próxima entrar no CHANGELOG.
    if (k && existsSync(destino)) return;
    const texto = backupDe(new URL(k ? `../versoes/${versao}/` : '../', import.meta.url));
    writeFileSync(destino, `${JSON.stringify(JSON.parse(texto))}\n`);
    const { dados } = JSON.parse(texto);
    console.log(`${versao}: ${dados.tarefas.length} tarefas, ${dados.historico.length} registros, ${Math.round(texto.length / 1024)} KB`);
  });
}
