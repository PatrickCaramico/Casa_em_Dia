/* Casa em Dia: guarda o estado no navegador e cuida do desfazer. Nada daqui sai do aparelho. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const CHAVE = 'casa-em-dia';
  const QUEBRADO = 'casa-em-dia:recuperar'; // se o que está salvo não puder ser lido, fica guardado aqui em vez de ser apagado
  const VOLTAS = 10;

  const loja = { estado: null, pilha: [], aoMudar: () => {}, aoFalhar: () => {} };
  const op = () => ({ hoje: D.hoje(), agora: D.agora() });

  function ler() {
    let bruto = null;
    try { bruto = localStorage.getItem(CHAVE); } catch (_) { return null; }
    if (!bruto) return null;
    try { return CD.modelo.limparEstado(CD.modelo.migrar(JSON.parse(bruto)), D.hoje()); } catch (_) {
      try { localStorage.setItem(QUEBRADO, bruto); } catch (e) { /* sem espaço para a cópia */ }
      return null;
    }
  }
  function carregar() {
    loja.estado = ler() || CD.modelo.estadoInicial(D.hoje());
    return loja.estado;
  }
  function gravar() {
    loja.estado.alteradoEm = new Date().toISOString();
    try { localStorage.setItem(CHAVE, JSON.stringify(loja.estado)); return true; } catch (_) { loja.aoFalhar(); return false; }
  }

  /** Faz uma mudança com desfazer. `fazer` recebe o estado e devolve algo; `false` ou `null` cancela. */
  function mudar(rotulo, fazer) {
    const antes = JSON.stringify(loja.estado);
    const r = fazer(loja.estado, op());
    if (r === false || r === null) { loja.estado = JSON.parse(antes); return r; }
    loja.pilha.push({ rotulo, antes });
    if (loja.pilha.length > VOLTAS) loja.pilha.shift();
    gravar();
    loja.aoMudar();
    return r;
  }
  /** Mudança pequena, sem entrar no desfazer (tema, resumo já visto). */
  function ajustar(fazer) {
    fazer(loja.estado, op());
    gravar();
    loja.aoMudar();
  }
  function desfazer() {
    const x = loja.pilha.pop();
    if (!x) return '';
    loja.estado = JSON.parse(x.antes);
    gravar();
    loja.aoMudar();
    return x.rotulo;
  }
  const trocar = (rotulo, novo) => mudar(rotulo, () => { loja.estado = novo; return true; });
  function apagarTudo() {
    localStorage.removeItem(CHAVE);
    localStorage.removeItem(QUEBRADO);
    loja.pilha = [];
    loja.estado = CD.modelo.estadoInicial(D.hoje());
  }
  /** Outra aba mudou os dados: esta acompanha, para uma não apagar o que a outra fez. */
  addEventListener('storage', (ev) => {
    if (ev.key !== CHAVE && ev.key !== null) return;
    carregar();
    loja.pilha = [];
    loja.aoMudar();
  });

  CD.loja = Object.assign(loja, { CHAVE, carregar, mudar, ajustar, desfazer, trocar, apagarTudo, op });
})();
