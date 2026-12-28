/* Carrega os módulos de lógica na ordem do index.html e traz ajudantes para montar uma casa de teste. */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const LOGICA = ['perfis', 'datas', 'recorrencia', 'tempo', 'disponibilidade', 'equilibrio', 'rodizio', 'rotina', 'acoes', 'avatares', 'compras', 'modelo', 'casas', 'modos', 'resumos', 'feriados', 'dias', 'insights', 'enfeites', 'exemplo', 'busca', 'agenda', 'sinc', 'qr'];
export const ordemNaPagina = [...readFileSync(new URL('../index.html', import.meta.url), 'utf8').matchAll(/src="js\/([\w-]+)\.js"/g)].map((m) => m[1]);
for (const f of LOGICA) require(`../js/${f}.js`);

export const CD = globalThis.CD;
export { LOGICA };
export const SEGUNDA = '2027-01-04'; // uma segunda-feira qualquer

/** Patrick em home office e Lara chegando às 20h, meta 60/40 na semana e 50/50 no fim de semana. */
export function casa(tarefas = [], mudar = () => {}, hoje = SEGUNDA) {
  const e = CD.modelo.estadoInicial(hoje);
  e.boasVindas = false;
  mudar(e);
  for (const t of tarefas) CD.acoes.salvar(e, t, { hoje, agora: 0 });
  return e;
}
export const tarefa = (nome, extra = {}) => ({ nome, comodo: 'geral', freq: { tipo: 'diaria' }, minutos: 20, esforco: 'leve', janela: 'qualquer', quem: 'qualquer', ...extra });
export const modelo = () => structuredClone(CD.modelo.MODELO);
export const excecao = (pessoa, tipo, de, ate = de, extra = {}) => ({ id: CD.modelo.novoId(), pessoa, tipo, de, ate, janelas: null, chega: '', ...extra });

/** Vive `dias` dias fazendo tudo como o app sugere. `cada` é chamado no começo de cada dia. */
export function viver(e, dias, { inicio = SEGUNDA, cada = () => {} } = {}) {
  const feitas = [];
  for (let k = 0; k < dias; k++) {
    const hoje = CD.datas.somar(inicio, k);
    cada(e, hoje, k);
    CD.rodizio.revisar(e, { hoje, agora: 0 });
    for (const t of CD.equilibrio.abertas(e).filter((x) => x.proxima.data <= hoje)) {
      const o = t.proxima;
      feitas.push({ hoje, id: t.id, nome: t.nome, resp: [...o.resp], janela: o.janela, minutos: t.minutos, esforco: t.esforco, pontos: CD.equilibrio.pontos(t), aviso: o.aviso, vence: o.vence });
      if (o.resp.length) CD.acoes.concluir(e, t.id, { por: o.resp, hoje, agora: 0 });
    }
  }
  return feitas;
}
