/* Casa em Dia: guarda o estado no navegador e cuida do desfazer. Quem sincroniza, só se a casa ligar, é js/nuvem.js. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const CHAVE = 'casa-em-dia';
  const QUEBRADO = 'casa-em-dia:recuperar'; // se o que está salvo não puder ser lido, fica guardado aqui em vez de ser apagado
  const APARELHO = 'casa-em-dia:aparelho'; // quem usa este aparelho: fica fora do quadro e do backup
  const VOLTAS = 10;

  const loja = { estado: null, aparelho: { perfil: '', visao: 'minhas', enfeites: 0 }, pilha: [], aoMudar: () => {}, aoGravar: () => {}, aoFalhar: () => {} };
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
  function lerAparelho() {
    let a = null;
    try { a = JSON.parse(localStorage.getItem(APARELHO)); } catch (_) { /* primeira vez neste aparelho */ }
    loja.aparelho = { perfil: a && typeof a.perfil === 'string' ? a.perfil : '', visao: a && a.visao === 'casa' ? 'casa' : 'minhas', enfeites: a && Number.isInteger(a.enfeites) ? a.enfeites : 0 };
  }
  /** Muda algo só deste aparelho (perfil, visão). */
  function noAparelho(mudancas) {
    Object.assign(loja.aparelho, mudancas);
    try { localStorage.setItem(APARELHO, JSON.stringify(loja.aparelho)); } catch (_) { loja.aoFalhar(); }
    loja.aoMudar();
  }
  /** Perfil em uso: id da pessoa, 'casa' (aparelho de todos) ou '' quando falta escolher. */
  const perfil = () => CD.perfis.perfilValido(loja.estado, loja.aparelho.perfil);
  const eu = () => loja.estado.pessoas.find((p) => p.ativa && p.id === perfil()) || null;
  /** Id de quem recorta a tela, ou '' para mostrar a casa toda. */
  const foco = () => (loja.aparelho.visao === 'minhas' && loja.estado.pessoas.filter((p) => p.ativa).length > 1 && eu() ? eu().id : '');
  function carregar() {
    loja.estado = ler() || CD.modelo.estadoInicial(D.hoje());
    return loja.estado;
  }
  function gravar() {
    loja.estado.alteradoEm = new Date().toISOString();
    loja.aoGravar();
    try { localStorage.setItem(CHAVE, JSON.stringify(loja.estado)); return true; } catch (_) { loja.aoFalhar(); return false; }
  }

  /** Faz uma mudança com desfazer. `fazer` recebe o estado e devolve algo; `false` ou `null` cancela. `voltar` desfaz o que fica fora do estado, como uma foto. */
  function mudar(rotulo, fazer, voltar) {
    const antes = JSON.stringify(loja.estado);
    const r = fazer(loja.estado, op());
    if (r === false || r === null) { loja.estado = JSON.parse(antes); return r; }
    loja.pilha.push({ rotulo, antes, voltar });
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
    if (x.voltar) x.voltar();
    return x.rotulo;
  }
  const trocar = (rotulo, novo) => mudar(rotulo, () => { loja.estado = novo; return true; });
  /** Chegou mudança de outro aparelho. `aplicar` também passa pelas cópias do desfazer: voltar atrás aqui não apaga o que o outro fez. */
  function receber(estado, aplicar) {
    loja.estado = estado;
    for (const x of loja.pilha) x.antes = JSON.stringify(aplicar(JSON.parse(x.antes)));
    gravar();
    loja.aoMudar();
  }
  function apagarTudo() {
    localStorage.removeItem(CHAVE);
    localStorage.removeItem(QUEBRADO);
    localStorage.removeItem(APARELHO);
    lerAparelho();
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

  lerAparelho();
  CD.loja = Object.assign(loja, { CHAVE, noAparelho, perfil, eu, foco, carregar, mudar, ajustar, desfazer, trocar, receber, apagarTudo, op });
})();
