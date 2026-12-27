/* Casa em Dia: três passos curtos para sair com o quadro pronto. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const M = CD.modelo;
  const { esc, avatar, botao, escolha, avisar, $, $$ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const loja = CD.loja;
  let passo = 1;
  const escolhas = {}; // rotina de cada pessoa: { tipo, chega }
  let marcadas = M.MODELO.map((_, k) => k);

  const cabeca = (titulo, texto) => `<header class="bv-topo"><div class="heroi-casa">${CD.casa.desenhar(['ciano', 'roxo', 'ciano', 'roxo', '', 'roxo', 'ciano', ''].map((c, k) => (k < passo * 3 ? c : '')))}</div><p class="data">Casa em Dia, passo ${passo} de 3</p><h1 tabindex="-1">${titulo}</h1><p>${texto}</p></header>`;
  const rodape = (rotulo) => `<div class="linha bv-pe">${passo > 1 ? botao('Voltar', 'bv-voltar', {}, { classe: 'sutil' }) : ''}${botao(rotulo, 'bv-avancar', {}, { classe: 'forte grande' })}</div>`;

  function desenhar(e) {
    if (passo === 1) {
      return `<div class="bv">${cabeca('Quem divide a casa?', 'O app distribui as tarefas pela disponibilidade real de cada um. Estar em casa não é o mesmo que estar livre.')}
        ${ativas(e).map((p) => { const r = (escolhas[p.id] = escolhas[p.id] || { tipo: { p1: 'home', p2: 'fora' }[p.id] || 'livre', chega: '20:00' }); return `<section class="painel" data-cor="${p.cor}" data-bv="${p.id}"><div class="bv-nome">${avatar(p, 'grande')}<label class="campo">Nome<input value="${esc(p.nome)}" maxlength="24" data-nome autocomplete="off"></label></div>
          ${escolha(`artigo-${p.id}`, 'Como o app fala', { a: 'a, da', o: 'o, do', '': 'só o nome' }, p.artigo, 'larga')}
          ${escolha(`rotina-${p.id}`, 'Durante a semana', { home: 'Home office', fora: 'Trabalha fora', livre: 'Horário livre' }, r.tipo, 'larga')}
          <label class="campo linha-campo" data-chega${r.tipo === 'fora' ? '' : ' hidden'}>Costuma chegar às<input type="time" value="${r.chega}"></label></section>`; }).join('')}
        <p class="dica">Dá para detalhar dia a dia e incluir mais gente depois, em Configurações.</p>${rodape('Escolher as tarefas')}
        <p class="bv-backup"><label class="b sutil"><input type="file" id="bv-restaurar" accept=".json,application/json" class="so-leitor"><span>Já tenho um backup</span></label>${CD.nuvem.disponivel ? botao('Tenho um convite', 'casa-entrar', {}, { classe: 'sutil' }) : ''}</p></div>`;
    }
    if (passo === 2) {
      const grupo = (manut) => `<ul class="modelos">${M.MODELO.map((t, k) => (t.manutencao === manut ? CD.telaTarefas.itemModelo(t, k, marcadas.includes(k)) : '')).join('')}</ul>`;
      return `<div class="bv">${cabeca('O que a casa pede?', 'Já vem tudo sugerido. Desmarque o que não faz sentido; frequência e duração se ajustam depois.')}<h2>Dia a dia</h2>${grupo(false)}<h2>Manutenção</h2>${grupo(true)}${rodape('Combinar a divisão')}</div>`;
    }
    return `<div class="bv">${cabeca('Qual divisão é justa para vocês?', 'Não precisa ser meio a meio. O app mede o esforço das últimas semanas e aproxima as próximas tarefas do combinado.')}<section class="painel">${CD.telaAjustes.meta(e, 'uteis')}${CD.telaAjustes.meta(e, 'fds')}</section>${rodape('Montar o quadro')}</div>`;
  }
  function guardarPasso(el) {
    if (passo === 1) {
      const dados = $$('[data-bv]', el).map((s) => ({ id: s.dataset.bv, nome: $('[data-nome]', s).value.trim(), artigo: $('[name^="artigo"]:checked', s).value, tipo: $('[name^="rotina"]:checked', s).value, chega: $('[data-chega] input', s).value || '20:00' }));
      const vazio = dados.findIndex((d) => !d.nome);
      if (vazio >= 0) { avisar('Escreva o nome das duas pessoas.'); $$('[data-nome]', el)[vazio].focus(); return false; }
      loja.estado.pessoas.forEach((p) => { const d = dados.find((x) => x.id === p.id); Object.assign(p, { nome: d.nome, artigo: d.artigo, rotina: CD.disponibilidade.rotinaModelo(d.tipo, d.chega) }); escolhas[p.id] = { tipo: d.tipo, chega: d.chega }; });
    }
    if (passo === 2) marcadas = $$('[name="modelo"]:checked', el).map((c) => Number(c.value));
    return true;
  }
  function ligar(el) {
    for (const s of $$('[data-bv]', el)) s.addEventListener('change', (ev) => { if (ev.target.name && ev.target.name.startsWith('rotina')) $('[data-chega]', s).hidden = ev.target.value !== 'fora'; });
    if (passo === 3) CD.telaAjustes.ligarMetas(el);
    const arquivo = $('#bv-restaurar', el);
    if (arquivo) arquivo.addEventListener('change', async () => {
      const r = M.lerBackup(await arquivo.files[0].text(), CD.datas.hoje());
      if (r.erro) return avisar(r.erro);
      loja.trocar('Restaurar backup', { ...r.dados, boasVindas: false });
      loja.pilha = [];
      CD.app.conferirDia();
      avisar('Backup restaurado. Bem-vindos de volta.');
    });
  }
  CD.app.registrar('boasvindas', { titulo: 'Boas-vindas', desenhar, ligar }, {
    'bv-voltar': () => { guardarPasso($('#tela')); passo--; CD.app.desenhar({ focar: true }); },
    'bv-avancar': () => {
      if (!guardarPasso($('#tela'))) return;
      if (passo < 3) { passo++; CD.app.desenhar({ focar: true }); return; }
      loja.ajustar((e, op) => {
        CD.telaTarefas.incluir(e, marcadas.map((k) => structuredClone(M.MODELO[k])), op);
        Object.assign(e, { boasVindas: false, criadoEm: op.hoje });
      });
      loja.pilha = [];
      passo = 1;
      CD.app.conferirDia();
      CD.app.desenhar({ focar: true });
      avisar(loja.perfil() ? 'Quadro pronto. Toque no nome de uma tarefa para ver as opções.' : 'Quadro pronto. Só falta dizer de quem é este aparelho.');
    }
  });
})();
