/* Casa em Dia: a lista de mercado. O que acabou entra com um toque; comprado, vira sugestão para a próxima vez.
   Os materiais que faltam nos projetos aparecem junto, sem cópia: marcar aqui marca lá. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const LIMITE = 300;
  const DE_CASA = ['Arroz', 'Feijão', 'Café', 'Leite', 'Ovos', 'Pão', 'Açúcar', 'Óleo', 'Papel higiênico', 'Detergente', 'Sabão em pó', 'Saco de lixo'];

  /** O mesmo nome dá sempre o mesmo id: "acabou o arroz" em dois celulares é um arroz só. */
  const idDe = (nome) => `c-${CD.modelo.normal(nome).replace(/ /g, '-').replace(/[^\w-]/g, '').slice(0, 60)}`;
  const achar = (estado, id) => estado.compras.find((c) => c.id === id);

  /** Um ou vários nomes, separados por vírgula ou linha. Devolve os que entraram. */
  function acabou(estado, texto, hoje) {
    const novos = [];
    for (const bruto of String(texto).split(/[,;\n]/)) {
      const nome = bruto.replace(/\s+/g, ' ').trim().slice(0, 60);
      const id = idDe(nome);
      if (id === 'c-') continue;
      const c = achar(estado, id);
      if (c && c.falta) continue;
      if (c) Object.assign(c, { falta: true, em: hoje }); else estado.compras.push({ id, nome, falta: true, em: hoje });
      novos.push(c ? c.nome : nome);
    }
    // Passou do limite: saem primeiro as sugestões mais antigas, nunca o que falta comprar.
    while (estado.compras.length > LIMITE) {
      const velha = estado.compras.filter((c) => !c.falta).sort((a, b) => (a.em < b.em ? -1 : 1))[0];
      if (!velha) break;
      estado.compras.splice(estado.compras.indexOf(velha), 1);
    }
    return novos;
  }
  function marcar(estado, id, hoje) {
    const c = achar(estado, id);
    if (!c) return null;
    c.falta = !c.falta;
    c.em = hoje;
    return c;
  }
  const tirar = (estado, id) => { estado.compras = estado.compras.filter((c) => c.id !== id); };

  /** O que falta, o que entrou no carrinho hoje e os materiais dos projetos abertos. */
  function lista(estado, hoje) {
    const nome = (a, b) => a.nome.localeCompare(b.nome, 'pt-BR');
    return {
      faltam: estado.compras.filter((c) => c.falta).sort(nome),
      comprados: estado.compras.filter((c) => !c.falta && c.em === hoje).sort(nome),
      projetos: estado.projetos.filter((p) => p.status !== 'feito').map((p) => ({ id: p.id, nome: p.nome, itens: p.itens.filter((i) => !i.ok) })).filter((p) => p.itens.length)
    };
  }
  const quantos = (estado) => { const l = lista(estado, ''); return l.faltam.length + l.projetos.reduce((s, p) => s + p.itens.length, 0); };
  /** Sugestões de um toque: primeiro o que a casa costuma comprar, depois o básico. */
  function sugestoes(estado, hoje, n = 12) {
    const tenho = new Set(estado.compras.map((c) => c.id));
    const daqui = estado.compras.filter((c) => !c.falta && c.em !== hoje).sort((a, b) => (a.em > b.em ? -1 : a.em < b.em ? 1 : 0)).map((c) => c.nome);
    return [...daqui, ...DE_CASA.filter((x) => !tenho.has(idDe(x)))].slice(0, n);
  }
  function texto(estado, hoje) {
    const l = lista(estado, hoje);
    const saida = ['*Lista de mercado*'];
    if (l.faltam.length) saida.push('', ...l.faltam.map((c) => `• ${c.nome}`));
    for (const p of l.projetos) saida.push('', `*Para ${p.nome}*`, ...p.itens.map((i) => `• ${i.nome}`));
    if (saida.length === 1) saida.push('', 'Nada faltando.');
    return saida.join('\n');
  }
  CD.compras = { LIMITE, idDe, acabou, marcar, tirar, lista, quantos, sugestoes, texto };
})();
