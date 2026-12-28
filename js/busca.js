/* Casa em Dia: a busca geral. Só a regra: acha tarefas, projetos, mercado e telas pelo que está escrito, sem ligar para acento. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { normal } = CD.modelo;
  const POR_GRUPO = 6;
  /** [nome, outras palavras, ação, dados] */
  const ATALHOS = [
    ['Nova tarefa', 'criar adicionar', 'nova', {}], ['Novo projeto', 'criar adicionar', 'projeto', {}], ['Tenho 10 minutos', 'rapido dez', 'rapido', {}], ['Vem visita', 'mutirao arrumar', 'mutirao', {}],
    ['Mudar a rotina de um dia', 'amanha empresa fora folga home office excecao', 'rotina-dia', {}], ['Vou sair', 'viagem conferir porta', 'saida', {}], ['Baixar backup', 'salvar copia exportar', 'backup', {}], ['Exportar para o calendário', 'lembrete agenda ics', 'calendario', { tipo: 'tudo' }],
    ['Folha para a geladeira', 'imprimir semana', 'geladeira', {}], ['Trocar de perfil', 'pessoa usuario', 'perfis', {}], ['Mudar o tema', 'claro escuro cor', 'tema', {}], ['Ver versões', 'novidades', 'versoes', {}]
  ];

  function situacao(estado, t, hoje) {
    const o = t.proxima;
    const quem = o && o.resp.length ? `, com ${CD.resumos.nomes(estado, o.resp)}` : '';
    const agora = t.pausada ? 'Pausada' : !o ? 'Concluída' : o.data < hoje ? `De outro dia${quem}` : `${CD.resumos.maiuscula(D.relativa(o.data, hoje))}${quem}`;
    return `${agora}${t.ultima ? `. Última vez ${D.no(t.ultima.data, hoje)}` : ''}`;
  }
  /** Grupos com resultados: [{ grupo, itens: [{ nome, sub, acao, dados }] }]. Em `acao: 'ir'`, `dados.tela` diz a tela. */
  function buscar(estado, termo, hoje, telas = []) {
    const palavras = normal(termo).split(' ').filter(Boolean);
    if (!palavras.length) return [];
    /** 0: não achou. Começar pelo que foi digitado vale mais do que ter no meio. */
    const nota = (nome, resto = '') => {
      const [n, r] = [normal(nome), normal(resto)];
      if (!palavras.every((p) => n.includes(p) || r.includes(p))) return 0;
      return n.startsWith(palavras[0]) ? 3 : n.includes(palavras[0]) ? 2 : 1;
    };
    const grupo = (nome, lista) => ({ grupo: nome, itens: lista.filter((x) => x.nota).sort((a, b) => b.nota - a.nota || a.nome.localeCompare(b.nome, 'pt-BR')).slice(0, POR_GRUPO).map(({ nota: _, ...x }) => x) });
    return [
      grupo('Tarefas', estado.tarefas.map((t) => ({ nota: nota(t.nome, `${t.obs} ${CD.modelo.COMODOS[t.comodo]}`), nome: t.nome, sub: situacao(estado, t, hoje), acao: t.proxima && !t.pausada ? 'opcoes' : 'editar', dados: { id: t.id } }))),
      grupo('Projetos', estado.projetos.map((p) => ({ nota: nota(p.nome, `${p.obs} ${p.itens.map((i) => i.nome).join(' ')}`), nome: p.nome, sub: CD.modelo.STATUS[p.status], acao: 'projeto', dados: { id: p.id } }))),
      grupo('Mercado', estado.compras.map((c) => ({ nota: nota(c.nome), nome: c.nome, sub: c.falta ? 'Na lista para comprar' : 'Não está faltando', acao: 'ir', dados: { tela: 'mercado' } }))),
      grupo('Telas e atalhos', [...telas.map(([tela, nome]) => ({ nota: nota(nome), nome, sub: 'Abrir a tela', acao: 'ir', dados: { tela } })), ...ATALHOS.map(([nome, outras, acao, dados]) => ({ nota: nota(nome, outras), nome, sub: '', acao, dados }))])
    ].filter((g) => g.itens.length);
  }
  CD.busca = { buscar };
})();
