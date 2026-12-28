/* Casa em Dia: o rodízio. Escolhe data, período e responsável de cada ocorrência, e guarda o motivo para poder explicar.
   A escolha é uma nota em pontos de esforço: ganha quem está mais longe do combinado, com ajustes pequenos para o período
   preferido, para alternar quem fez por último e para não adiar à toa. */
(function () {
  'use strict';
  const CD = (globalThis.CD = globalThis.CD || {});
  const D = CD.datas;
  const { JANELAS, doDia, impede, bloqueado } = CD.disponibilidade;
  const { HORIZONTE, pontos, ativas, abertas, partilha, teto, espaco, creditosAbertos } = CD.equilibrio;
  const { real } = CD.tempo;
  const BUSCA = 21; // até quantos dias à frente procurar quando ninguém pode na data

  /** O que cada pessoa já tem em cada dia: pontos e minutos por período. Atrasadas não entram: elas têm um aviso próprio. */
  function cargas(estado, hoje, menos) {
    const mapa = {};
    const de = (id, data) => (mapa[id + data] = mapa[id + data] || { pontos: 0, minutos: {}, vezes: {} });
    const somar = (ids, data, p, janela, min) => ids.forEach((id) => {
      const c = de(id, data);
      c.pontos += p;
      c.minutos[janela] = (c.minutos[janela] || 0) + min;
      c.vezes[janela] = (c.vezes[janela] || 0) + 1;
    });
    for (const t of abertas(estado)) if (t.id !== menos && t.proxima.data >= hoje) somar(t.proxima.resp, t.proxima.data, pontos(t), t.proxima.janela, real(t));
    for (let i = estado.historico.length - 1; i >= 0 && estado.historico[i].data >= hoje; i--) {
      const h = estado.historico[i];
      if (h.tipo === 'feito') somar(h.por, h.data, h.pontos, h.janela, h.minutos);
    }
    return de;
  }

  const equipes = (estado, t) => {
    const todos = ativas(estado).map((p) => p.id);
    if (t.quem === 'juntos') return [todos];
    if (t.quem !== 'qualquer' && todos.includes(t.quem)) return [[t.quem]];
    return todos.map((id) => [id]);
  };

  /** Por que uma equipe não pode num período de um dia, ou '' se pode. */
  function barra(estado, t, equipe, data, janela, carga) {
    for (const id of equipe) {
      const pessoa = estado.pessoas.find((p) => p.id === id);
      const c = carga(id, data);
      // Criança só entra sozinha no que é leve e rápido, a não ser que a tarefa seja dela.
      if (pessoa.crianca && equipe.length === 1 && t.quem !== id && (t.manutencao || t.esforco !== 'leve' || real(t) > 15)) return 'crianca';
      const motivo = impede(doDia(estado, pessoa, data).janelas[janela], t, c.minutos[janela], c.vezes[janela]);
      if (motivo) return motivo;
      // Uma tarefa que sozinha passa do teto só entra em dia vazio.
      if (c.pontos + pontos(t) > teto(estado, pessoa, data) && c.pontos > 0) return 'teto';
    }
    return '';
  }

  /**
   * Distribui uma ocorrência a partir de `base`.
   * op: hoje; agora (minutos do dia, para não marcar em período que já passou); fixarData; evitar e preferir (pessoas).
   */
  function distribuir(estado, t, base, op) {
    const r = escolher(estado, t, base, op);
    if (real(t) === t.minutos) return r;
    // Se com o tempo estimado a escolha seria outra, o motivo conta que foi o tempo na prática.
    const s = escolher(estado, { ...t, real: 0 }, base, op);
    if (s.data !== r.data || String(s.resp) !== String(r.resp)) r.motivo.real = real(t);
    return r;
  }
  function escolher(estado, t, base, op) {
    const { hoje } = op;
    const inicio = D.maior(base, hoje);
    const grupos = equipes(estado, t).filter((g) => !(op.evitar && g.length === 1 && g[0] === op.evitar));
    const preferida = t.janela === 'qualquer' ? 'noite' : t.janela;
    if (!op.fixarData && D.diferenca(hoje, inicio) > HORIZONTE) {
      return { data: inicio, janela: preferida, resp: grupos.length === 1 ? grupos[0] : [], motivo: { cod: 'longe' }, aviso: '' };
    }
    const carga = cargas(estado, hoje, t.id);
    const falta = espaco(estado, hoje, t.id);
    const p = pontos(t);
    const ultimos = (t.ultima && t.ultima.por) || [];
    const folga = op.fixarData ? 0 : CD.recorrencia.folga(t.freq);
    const limite = op.fixarData ? 0 : BUSCA;
    const opcoes = [];
    const noDia = {}; // por que cada equipe não pôde na data original

    for (let k = 0; k <= limite; k++) {
      if (k > folga && opcoes.length) break;
      const data = D.somar(inicio, k);
      const parte = partilha(estado, data);
      for (const equipe of grupos) {
        for (const j of JANELAS) {
          if (data === hoje && op.agora >= j.fim) continue;
          const motivo = barra(estado, t, equipe, data, j.id, carga);
          if (motivo) { if (k === 0 && (j.id === preferida || !noDia[equipe])) noDia[equipe] = motivo; continue; }
          const id = equipe[0];
          const pessoa = estado.pessoas.find((x) => x.id === id);
          const periodo = doDia(estado, pessoa, data).janelas[j.id];
          let nota = -1.5 * k;
          if (equipe.length === 1) {
            nota += falta[id] + parte[id] * p; // o que faltaria para a pessoa se ela ainda não fizesse esta
            if (!ultimos.includes(id)) nota += 1;
            nota -= carga(id, data).pontos / Math.max(1, teto(estado, pessoa, data));
          }
          if (t.janela === j.id) nota += 2;
          if (periodo.situacao === 'home') nota -= 1; // o expediente em casa é a segunda opção
          if (t.janela === 'qualquer') nota += (periodo.tempo - (carga(id, data).minutos[j.id] || 0)) / 400;
          if (op.preferir && equipe.includes(op.preferir)) nota += 1000;
          opcoes.push({ nota, data, janela: j.id, equipe });
        }
      }
    }
    if (!opcoes.length) return { data: inicio, janela: preferida, resp: [], motivo: { cod: 'ninguem' }, aviso: '' };

    const melhor = opcoes.reduce((a, b) => (b.nota > a.nota + 1e-9 ? b : a));
    const motivo = explicar(estado, t, melhor, { opcoes, falta, ultimos, noDia, hoje });
    if (melhor.data !== inicio) {
      const razoes = Object.values(noDia);
      motivo.saiuDe = inicio;
      motivo.porque = opcoes.some((o) => o.data === inicio) ? 'equilibrio' : razoes.includes('teto') ? 'teto' : 'tempo';
    }
    const estoura = melhor.equipe.some((id) => p > teto(estado, estado.pessoas.find((x) => x.id === id), melhor.data));
    return { data: melhor.data, janela: melhor.janela, resp: [...melhor.equipe], motivo, aviso: estoura ? 'grande' : '' };
  }

  /** O motivo em código e nomes por id: vira frase em textoMotivo, e continua certo se a pessoa mudar de nome. */
  function explicar(estado, t, melhor, { opcoes, falta, ultimos, noDia, hoje }) {
    const [id] = melhor.equipe;
    if (t.quem === 'juntos') return { cod: 'juntos' };
    if (t.quem === id) return { cod: 'fixa' };
    const outros = ativas(estado).map((p) => p.id).filter((x) => x !== id);
    if (!outros.length) return { cod: 'livre' };
    const podiam = outros.filter((x) => opcoes.some((o) => o.equipe[0] === x && o.data === melhor.data));
    if (!podiam.length) return { cod: 'so', outro: outros[0], por: noDia[outros[0]] || 'cheio' };
    const credito = creditosAbertos(estado, hoje).find((c) => c.de === id);
    if (credito) return { cod: 'credito', outro: credito.para };
    const media = outros.reduce((s, x) => s + falta[x], 0) / outros.length;
    if (falta[id] - media > 1) return { cod: 'equilibrio' };
    if (ultimos.length && !ultimos.includes(id)) return { cod: 'rodizio', outro: ultimos[0] };
    return { cod: 'livre' };
  }

  /** Cria a próxima ocorrência de uma tarefa, que vence em `vence`. */
  const ocorrencia = (estado, t, vence, op) => CD.rotina.nascer(estado, t, vence, op) || { vence, fixo: false, ...distribuir(estado, t, vence, op) };
  /** Muda o lugar de uma vez aberta. Se era efeito da rotina de um dia, deixa de ser: esta mudança vale mais. */
  function por(o, novo) { delete o.rotina; delete o.antes; return Object.assign(o, novo); }

  /**
   * Confere o que já está marcado e troca só o que deixou de caber: alguém viajou, a rotina mudou, o dia passou do teto.
   * O resto fica como está, para o quadro não mudar sozinho a cada abertura. Devolve a lista do que mudou.
   */
  function revisar(estado, op) {
    const mudou = [];
    const lugares = () => new Map(abertas(estado).map((t) => [t.id, t.proxima.data + t.proxima.resp]));
    const inicio = lugares();
    CD.rotina.conferir(estado, op);
    for (const [id, l] of lugares()) if (inicio.get(id) !== l) mudou.push(id);
    const lista = abertas(estado).sort((a, b) => (a.proxima.fixo ? 0 : 1) - (b.proxima.fixo ? 0 : 1) || (a.proxima.data < b.proxima.data ? -1 : a.proxima.data > b.proxima.data ? 1 : pontos(b) - pontos(a)));
    const aceitas = new Set();
    for (const t of lista) {
      const o = t.proxima;
      const ids = ativas(estado).map((p) => p.id);
      const sumiu = o.resp.some((id) => !ids.includes(id));
      if (!sumiu && o.data < op.hoje) { // atrasada: a data fica à mostra, só muda de mãos se a pessoa não pode mesmo
        if (o.resp.length && !o.resp.some((id) => bloqueado(estado, id, op.hoje))) continue;
        const nova = distribuir(estado, t, op.hoje, { ...op, fixarData: true });
        if (nova.resp.length && String(nova.resp) !== String(o.resp)) { por(o, { resp: nova.resp, janela: nova.janela, motivo: nova.motivo }); mudou.push(t.id); }
        continue;
      }
      if (!sumiu && D.diferenca(op.hoje, o.data) > HORIZONTE) continue;
      if (!sumiu && o.resp.length) {
        // Só pesa o que já foi confirmado nesta passada: assim, de duas que não cabem juntas, uma fica.
        const carga = cargas({ ...estado, tarefas: estado.tarefas.filter((x) => aceitas.has(x.id)) }, op.hoje, t.id);
        const motivo = barra(estado, t, o.resp, o.data, o.janela, carga);
        const impedido = o.resp.some((id) => bloqueado(estado, id, o.data));
        if (!motivo || (o.fixo && !impedido)) { aceitas.add(t.id); continue; }
      }
      const antes = o.data + o.resp;
      const tinha = o.resp.length > 0;
      por(o, { fixo: false, ...distribuir(estado, t, o.fixo ? o.data : D.maior(o.vence, op.hoje), op) });
      aceitas.add(t.id);
      if (tinha && antes !== o.data + o.resp) mudou.push(t.id);
    }
    return [...new Set(mudou)];
  }

  /**
   * Os próximos dias se tudo correr como planejado: conclui cada tarefa numa cópia do estado e deixa o rodízio seguir.
   * É o mesmo código do dia a dia, então a previsão da semana é o que o app faria de verdade.
   */
  function projetar(estado, dias, op) {
    const { hoje } = op;
    const corte = D.somar(hoje, -CD.equilibrio.MEMORIA - 1);
    const copia = structuredClone({ ...estado, projetos: [], historico: estado.historico.filter((h) => h.data >= corte) });
    const saida = [];
    for (let k = 0; k < dias; k++) {
      const data = D.somar(hoje, k);
      const op2 = { hoje: data, agora: k === 0 ? op.agora : 0 };
      if (k > 0) revisar(copia, op2);
      const doDia = abertas(copia).filter((t) => t.proxima.data <= data);
      for (const t of doDia) {
        const o = t.proxima;
        saida.push({
          data, tarefa: t.id, nome: t.nome, comodo: t.comodo, minutos: real(t), pontos: pontos(t), esforco: t.esforco, manutencao: t.manutencao,
          resp: [...o.resp], janela: o.janela, motivo: o.motivo, aviso: o.aviso, vence: o.vence, planejada: o.data
        });
        if (o.resp.length) CD.acoes.concluir(copia, t.id, { ...op2, por: o.resp });
        else CD.acoes.pular(copia, t.id, op2);
      }
    }
    return saida;
  }

  CD.rodizio = { distribuir, ocorrencia, por, revisar, projetar, cargas, barra };
})();
