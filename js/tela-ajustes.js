/* Casa em Dia: pessoas, rotina, combinado, tema, backup, calendário e apagar tudo. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const D = CD.datas;
  const M = CD.modelo;
  const R = CD.resumos;
  const { esc, ico, avatar, acao, botao, opcoes, escolha, janela, avisar, comDesfazer, $, $$ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const { JANELAS, rotinaModelo } = CD.disponibilidade;
  const loja = CD.loja;
  const app = CD.app;
  const SITUACAO = { livre: ['Livre', 'sol'], home: ['Home', 'casa'], fora: ['Fora', 'predio'] };
  const TIPOS_META = { uteis: 'Dias úteis', fds: 'Fim de semana' };

  /** "Seg a sex: home office. Fim de semana livre." */
  function resumoRotina(p) {
    const util = p.rotina.slice(1, 6);
    const conta = (s) => util.filter((r) => ['manha', 'tarde'].some((j) => r[j] === s)).length;
    const partes = [];
    if (conta('home')) partes.push(`${R.plural(conta('home'), 'dia', 'dias')} de home office`);
    if (conta('fora')) { const chega = CD.disponibilidade.chegadaDeCostume(p); partes.push(`${R.plural(conta('fora'), 'dia', 'dias')} fora, chega às ${chega}`); }
    return partes.length ? `Na semana: ${R.juntar(partes)}` : 'Livre durante a semana';
  }

  /** Um controle por divisão. Com duas pessoas é um só; com mais, um peso para cada. */
  function meta(e, tipo) {
    const l = ativas(e);
    const v = e.meta[tipo];
    if (l.length < 2) return '';
    if (l.length === 2) {
      const [a, b] = l;
      const total = v[a.id] + v[b.id] || 1;
      const pct = Math.round((v[a.id] / total) * 100);
      return `<div class="meta-linha"><label for="m-${tipo}">${TIPOS_META[tipo]}</label><div class="regua"><span>${esc(a.nome)} <b>${pct}</b></span><input type="range" id="m-${tipo}" data-meta="${tipo}" min="0" max="100" step="5" value="${pct}" aria-valuetext="${esc(a.nome)} ${pct}, ${esc(b.nome)} ${100 - pct}"><span><b>${100 - pct}</b> ${esc(b.nome)}</span></div></div>`;
    }
    return `<fieldset class="meta-linha"><legend>${TIPOS_META[tipo]}, peso de cada um</legend><div class="grade">${l.map((p) => `<label class="campo">${esc(p.nome)}<input type="number" min="0" max="100" inputmode="numeric" id="m-${tipo}-${p.id}" data-meta="${tipo}" data-pessoa="${p.id}" value="${v[p.id]}"></label>`).join('')}</div></fieldset>`;
  }
  function ligarMetas(el) {
    for (const c of $$('[data-meta]', el)) {
      const { meta: tipo, pessoa } = c.dataset;
      if (c.type === 'range') c.addEventListener('input', () => {
        const [a, b] = ativas(loja.estado);
        const [x, y] = $$('b', c.parentNode);
        x.textContent = c.value; y.textContent = 100 - c.value;
        c.setAttribute('aria-valuetext', `${a.nome} ${c.value}, ${b.nome} ${100 - c.value}`);
      });
      c.addEventListener('change', () => app.revisarCom('Mudar o combinado', (e) => {
        const [a, b] = ativas(e);
        const n = Math.min(100, Math.max(0, Math.round(Number(c.value) || 0)));
        if (pessoa) e.meta[tipo][pessoa] = n; else { e.meta[tipo][a.id] = n; e.meta[tipo][b.id] = 100 - n; }
      }));
    }
  }

  function desenhar(e, { hoje }) {
    const l = ativas(e);
    const secao = (id, titulo, texto, corpo) => `<section class="painel" aria-labelledby="s-${id}"><header><div><h2 id="s-${id}">${titulo}</h2>${texto ? `<p>${texto}</p>` : ''}</div></header>${corpo}</section>`;
    return `<h1 tabindex="-1">Configurações</h1><div class="duas">
      ${CD.telaPerfis.secao(e, secao)}
      ${CD.telaRotina.secao(e, secao, hoje)}
      ${secao('pessoas', 'Pessoas e rotina', 'O rodízio só chama quem pode naquele período.', `<ul class="cadastro">${l.map((p) => `<li>${avatar(p, 'grande')}<button type="button" class="t-corpo" ${acao('pessoa', { id: p.id })}><b>${esc(p.nome)}</b><small>${esc(resumoRotina(p))}</small></button>${botao('Rotina', 'rotina', { id: p.id }, { icone: 'relogio', classe: 'sutil', extra: `aria-label="Rotina ${esc(R.nome(e, p.id, 'de'))}"` })}</li>`).join('')}</ul>
        ${l.length < M.MAX_PESSOAS ? `<div class="linha">${botao('Adicionar pessoa', 'pessoa', {}, { icone: 'mais' })}</div>` : ''}`)}
      ${secao('meta', 'Divisão combinada', 'A parte do esforço de cada um. O app compensa ao longo das semanas.', `${meta(e, 'uteis')}${meta(e, 'fds')}${l.length < 2 ? '<p class="folga">Com uma pessoa só, não há o que dividir.</p>' : ''}
        <label class="campo linha-campo">No home office, só tarefas de até<select id="minutos-home">${opcoes({ 5: '5 minutos', 10: '10 minutos', 15: '15 minutos', 20: '20 minutos', 30: '30 minutos' }, e.config.minutosHome)}</select></label>`)}
      ${CD.telaCasa.secao(secao)}
      ${secao('calendario', 'Lembretes no calendário', 'Sem servidor, o app não consegue avisar com ele fechado. O calendário do celular consegue.', `<div class="linha">${botao('Exportar para o calendário', 'calendario', { tipo: 'tudo' }, { icone: 'semana' })}</div>`)}
      ${secao('backup', 'Backup', `${CD.nuvem.s ? 'O arquivo guarda o quadro como está agora.' : 'Os dados ficam só neste navegador.'}${e.config.backupEm ? ` Último backup: ${D.relativa(e.config.backupEm, hoje)}.` : ' Você ainda não baixou nenhum backup.'}`, `<div class="linha">${botao('Baixar backup', 'backup', {}, { icone: 'baixar', classe: 'forte' })}<label class="b"><input type="file" id="restaurar" accept=".json,application/json" class="so-leitor">${ico('abrir')}<span>Restaurar</span></label>${botao('Só o dia, em JSON', 'dia-json', {}, { classe: 'sutil' })}</div><p class="dica">As fotos dos projetos e das tarefas não entram no arquivo. Além dele, o app guarda uma cópia por dia neste aparelho, para o caso de o quadro se danificar.</p>`)}
      ${secao('app', 'Usar como aplicativo', 'Funciona sem internet depois da primeira visita.', `${app.instalar ? `<div class="linha">${botao('Instalar', 'instalar', {}, { icone: 'celular', classe: 'forte' })}</div>` : '<p class="dica"><b>Android:</b> menu do Chrome, Instalar app. <b>iPhone:</b> no Safari, Compartilhar e Adicionar à Tela de Início.</p>'}<p class="dica"><b>Atalhos no Android:</b> com o app instalado, segure o ícone e escolha Hoje, Tenho 10 minutos ou Acabou. Arraste um deles para a tela inicial para virar um ícone próprio. No iPhone, apps da web não têm esses atalhos.</p>`)}
      ${CD.telaExemplo.botaoVer() ? secao('exemplo', 'Mostrar para alguém', 'Uma casa inventada, para experimentar à vontade. O quadro de vocês não aparece nem muda.', `<div class="linha">${CD.telaExemplo.botaoVer()}</div>`) : ''}
      ${secao('privacidade', 'Privacidade', CD.nuvem.s ? 'Sem conta e sem rastreador. O quadro vai cifrado para a nuvem da casa, e só quem tem o código consegue ler.' : 'Nada sai deste navegador: sem conta, sem rastreador, sem servidor. Um texto só vai para o WhatsApp quando você manda.', `<div class="linha">${botao('Apagar tudo', 'apagar', {}, { icone: 'lixo', classe: 'sutil perigo-t' })}</div>`)}
      </div><p class="versao"><button type="button" class="b sutil" ${acao('versoes')}>${ico('relogioVolta')}<span>Casa em Dia ${M.VERSAO_APP}, ver versões</span></button> <a href="https://github.com/PatrickCaramico/Casa_em_Dia" rel="noopener" target="_blank">código no GitHub</a></p>`;
  }
  function ligar(el) {
    ligarMetas(el);
    $('#minutos-home', el).addEventListener('change', (ev) => app.revisarCom('Mudar o limite do home office', (e) => { e.config.minutosHome = Number(ev.target.value); }));
    CD.telaPerfis.ligar(el);
    $('#restaurar', el).addEventListener('change', async (ev) => { const [f] = ev.target.files; ev.target.value = ''; if (f) restaurar(await f.text()); });
  }

  /* ---------- Pessoa e rotina ---------- */
  function pessoa(id) {
    const e = loja.estado;
    const p = id ? e.pessoas.find((x) => x.id === id) : { nome: '', inicial: '', cor: Object.keys(M.CORES).find((c) => !ativas(e).some((x) => x.cor === c)), artigo: '', teto: { uteis: 8, fds: 14 } };
    janela({
      titulo: id ? p.nome : 'Nova pessoa', classe: 'gaveta',
      corpo: `<div class="grade"><label class="campo">Nome<input name="nome" maxlength="24" value="${esc(p.nome)}" autocomplete="off"></label><label class="campo">Inicial ou emoji (opcional)<input name="inicial" maxlength="2" value="${esc(p.inicial)}" autocomplete="off"></label></div>
        <fieldset class="escolha cores"><legend>Cor</legend><div>${Object.entries(M.CORES).map(([c, n]) => `<label data-cor="${c}"><input type="radio" name="cor" value="${c}"${c === p.cor ? ' checked' : ''}><span><i class="ponto"></i>${n}</span></label>`).join('')}</div></fieldset>
        ${escolha('artigo', 'Como o app fala', { a: 'a, da', o: 'o, do', '': 'só o nome' }, p.artigo, 'larga')}
        <fieldset class="marcas"><legend>Teto de esforço por dia, em pontos</legend><div class="grade"><label class="campo">Dias úteis<input type="number" name="uteis" min="1" max="60" inputmode="numeric" value="${p.teto.uteis}"></label><label class="campo">Fim de semana<input type="number" name="fds" min="1" max="60" inputmode="numeric" value="${p.teto.fds}"></label></div></fieldset>
        <label class="campo campo-dia">Aniversário, dia e mês (opcional)<input name="aniversario" inputmode="numeric" maxlength="5" placeholder="25/03" value="${p.aniversario ? p.aniversario.split('-').reverse().join('/') : ''}" autocomplete="off"></label>
        ${CD.ui.marcar('crianca', 'É criança: recebe só tarefas leves de até 15 minutos', p.crianca)}
        <p class="dica">1 ponto é igual a 10 minutos de tarefa leve. Média pesa 1,5 e pesada pesa 2.</p>`,
      rodape: id && ativas(e).length > 1 ? `<button type="button" class="b sutil perigo-t" ${acao('pessoa-tirar', { id })}>${ico('lixo')}<span>Tirar do quadro</span></button>` : '',
      ligar: (el) => { if (!id) $('[name="nome"]', el).focus(); },
      enviar: (f, form) => {
        const nome = f.get('nome').trim();
        if (!nome) { avisar('Dê um nome para a pessoa.'); form.elements.nome.focus(); return false; }
        const niver = f.get('aniversario').trim();
        const [, dd, mm] = niver.match(/^(\d{1,2})\/(\d{1,2})$/) || [];
        const aniversario = dd ? `${mm.padStart(2, '0')}-${dd.padStart(2, '0')}` : '';
        if (niver && !CD.datas.valida(`2000-${aniversario}`)) { avisar('Escreva o aniversário como dia/mês, por exemplo 25/03.'); form.elements.aniversario.focus(); return false; }
        const dados = { nome, aniversario, inicial: f.get('inicial').trim(), cor: f.get('cor'), artigo: f.get('artigo'), crianca: f.has('crianca'), teto: { uteis: f.get('uteis'), fds: f.get('fds') } };
        app.revisarCom(`${id ? 'Editar' : 'Adicionar'} ${nome}`, (x) => {
          const atual = id ? x.pessoas.find((y) => y.id === id) : M.criarPessoa({}, x.pessoas.length);
          const nova = M.limparPessoa({ ...atual, ...dados }, 0);
          if (id) Object.assign(atual, nova);
          else { x.pessoas.push(nova); const n = ativas(x).length; for (const k of ['uteis', 'fds']) { x.meta[k][nova.id] = 0; for (const y of ativas(x)) x.meta[k][y.id] = Math.round(100 / n); } }
        });
        comDesfazer(id ? `${nome} salvo.` : `${nome} entrou no quadro. A divisão voltou a partes iguais: ajuste se quiser.`);
      }
    });
  }

  function rotina(id) {
    const p = loja.estado.pessoas.find((x) => x.id === id);
    const r = structuredClone(p.rotina);
    const celula = (d, j) => { const s = r[d][j.id]; return `<button type="button" class="celula ${s}" data-d="${d}" data-j="${j.id}" aria-label="${R.maiuscula(D.NOMES[d])}, ${j.nome.toLowerCase()}: ${SITUACAO[s][0]}. Mudar">${ico(SITUACAO[s][1])}<span>${SITUACAO[s][0]}</span></button>`; };
    const corpo = () => `<div class="rotina" role="group" aria-label="Rotina da semana"><div class="r-topo" aria-hidden="true"><span></span>${JANELAS.map((j) => `<span>${j.nome}</span>`).join('')}<span>Chega</span></div>
      ${[1, 2, 3, 4, 5, 6, 0].map((d) => `<div class="r-dia"><b>${D.CURTOS[d]}</b>${JANELAS.map((j) => celula(d, j)).join('')}<input type="time" data-chega="${d}" value="${r[d].chega}" aria-label="${R.maiuscula(D.NOMES[d])}: hora de chegar em casa"></div>`).join('')}</div>`;
    janela({
      titulo: `Rotina ${R.nome(loja.estado, id, 'de')}`, classe: 'gaveta larga',
      corpo: `<div class="linha">${botao('Home office', '', {}, { classe: 'sutil', extra: 'data-modelo="home"' })}${botao('Trabalha fora', '', {}, { classe: 'sutil', extra: 'data-modelo="fora"' })}${botao('Livre', '', {}, { classe: 'sutil', extra: 'data-modelo="livre"' })}${botao('Copiar segunda para os dias úteis', '', {}, { classe: 'sutil', extra: 'data-modelo="copiar"' })}</div>
        <div id="grade-rotina">${corpo()}</div><p class="dica"><b>Livre</b> recebe tarefas. <b>Home</b> é horário de trabalho protegido: só as rápidas, no intervalo. <b>Fora</b> não recebe nada. Quem chega às 19h ou depois tem no máximo 45 minutos naquela noite, sem nada pesado.</p>`,
      ligar: (el) => {
        const g = $('#grade-rotina', el);
        g.addEventListener('click', (ev) => {
          const b = ev.target.closest('.celula');
          if (!b) return;
          const { d, j } = b.dataset;
          const ordem = Object.keys(SITUACAO);
          r[d][j] = ordem[(ordem.indexOf(r[d][j]) + 1) % 3];
          b.outerHTML = celula(Number(d), JANELAS.find((x) => x.id === j));
          $(`[data-d="${d}"][data-j="${j}"]`, g).focus();
        });
        g.addEventListener('change', (ev) => { if (ev.target.dataset.chega) r[ev.target.dataset.chega].chega = ev.target.value; });
        el.addEventListener('click', (ev) => {
          const m = ev.target.closest('[data-modelo]');
          if (!m) return;
          if (m.dataset.modelo === 'copiar') for (const d of [2, 3, 4, 5]) r[d] = { ...r[1] };
          else rotinaModelo(m.dataset.modelo, CD.disponibilidade.chegadaDeCostume(p)).forEach((x, d) => { if (d > 0 && d < 6) r[d] = x; });
          g.innerHTML = corpo();
        });
      },
      enviar: () => {
        const { mudou } = app.revisarCom(`Rotina de ${p.nome}`, (e) => { e.pessoas.find((x) => x.id === id).rotina = r; });
        comDesfazer(`Rotina salva. ${mudou.length ? `${R.plural(mudou.length, 'tarefa mudou', 'tarefas mudaram')} de dia ou de mãos.` : 'O quadro já cabia nela.'}`);
      }
    });
  }

  /* ---------- Backup e calendário ---------- */
  function restaurar(conteudo) {
    if (CD.palco) return avisar('Isto fica de fora do exemplo: aqui nada é salvo nem enviado.');
    const r = M.lerBackup(conteudo, D.hoje());
    if (r.erro) return avisar(r.erro);
    const e = loja.estado;
    const conta = (x) => `${R.plural(x.tarefas.length, 'tarefa', 'tarefas')} e ${R.plural(x.historico.length, 'registro', 'registros')} no histórico`;
    const antigo = r.exportadoEm && e.alteradoEm > r.exportadoEm;
    const quando = r.exportadoEm ? `${D.longa(D.hoje(new Date(r.exportadoEm)), true)}` : 'data desconhecida';
    janela({
      titulo: 'Restaurar backup', classe: 'gaveta', rotulo: 'Continuar',
      corpo: `<p><b>No arquivo</b> (${quando}): ${conta(r.dados)}.<br><b>Neste aparelho:</b> ${conta(e)}.</p>
        ${antigo && e.historico.length ? '<p class="alerta">O backup é mais antigo que os dados daqui. Substituir descarta o que mudou desde então.</p>' : ''}
        ${CD.nuvem.s ? '<p class="alerta">Este aparelho está em uma casa: o que você restaurar vale para todos.</p>' : ''}
        ${escolha('modo', 'O que fazer', { juntar: 'Só acrescentar o que falta', trocar: 'Substituir tudo pelo backup' }, 'juntar', 'larga')}`,
      enviar: (f) => {
        if (f.get('modo') === 'trocar') {
          loja.trocar('Restaurar backup', { ...r.dados, boasVindas: false });
          app.conferirDia();
          return comDesfazer('Backup restaurado.');
        }
        const { dados, conta: n } = M.juntar(e, r.dados);
        loja.trocar('Acrescentar do backup', dados);
        comDesfazer(`Acrescentados: ${R.plural(n.tarefas, 'tarefa', 'tarefas')}, ${R.plural(n.historico, 'registro', 'registros')} e ${R.plural(n.projetos, 'projeto', 'projetos')}. Nada daqui foi alterado.`);
      }
    });
  }
  function calendario(tipo) {
    const e = loja.estado;
    janela({
      titulo: 'Levar ao calendário', classe: 'gaveta', rotulo: 'Baixar arquivo .ics',
      corpo: `${escolha('tipo', 'O quê', { tudo: 'Todas as tarefas', manutencao: 'Só a manutenção' }, tipo, 'larga')}
        ${escolha('pessoa', 'De quem', { '': 'De todos', ...Object.fromEntries(ativas(e).map((p) => [p.id, p.nome])) }, loja.foco(), 'larga')}
        ${escolha('dias', 'Período', { 7: '7 dias', 14: '14 dias', 30: '30 dias' }, 14, 'larga')}
        ${escolha('aviso', 'Avisar', { 0: 'Na hora', 15: '15 min antes', 60: '1 h antes', '-1': 'Sem aviso' }, 0, 'larga')}
        <p class="dica">Abra o arquivo no celular para adicionar à agenda. É um retrato de agora: se o quadro mudar, exporte de novo.</p>`,
      enviar: (f) => {
        const op = { ...loja.op(), dias: Number(f.get('dias')), pessoa: f.get('pessoa'), tipo: f.get('tipo'), aviso: Number(f.get('aviso')) };
        const n = CD.agenda.eventos(e, op).length;
        if (!n) { avisar('Nada para exportar com essas escolhas.'); return false; }
        CD.ui.baixar('casa-em-dia.ics', CD.agenda.gerar(e, op), 'text/calendar;charset=utf-8');
        avisar(`${R.plural(n, 'lembrete exportado', 'lembretes exportados')}.`);
      }
    });
  }

  CD.telaAjustes = { meta, ligarMetas };
  app.registrar('ajustes', { titulo: 'Configurações', desenhar, ligar }, {
    pessoa: (d) => pessoa(d.id), rotina: (d) => rotina(d.id), calendario: (d) => calendario(d.tipo),
    'pessoa-tirar': (d) => {
      const p = loja.estado.pessoas.find((x) => x.id === d.id);
      CD.ui.fecharJanela();
      app.revisarCom(`Tirar ${p.nome}`, (e, op) => {
        e.pessoas.find((x) => x.id === d.id).ativa = false;
        for (const t of e.tarefas) if (t.quem === d.id || (t.quem === 'juntos' && ativas(e).length < 2)) t.quem = 'qualquer';
        for (const t of e.tarefas) if (t.proxima && t.proxima.resp.includes(d.id)) CD.acoes.agendar(e, t, t.proxima.vence, op);
      });
      comDesfazer(`${p.nome} saiu do quadro. O histórico continua.`);
    },
    backup: () => {
      loja.ajustar((e, op) => { e.config.backupEm = op.hoje; });
      CD.ui.baixar(`casa-em-dia-${D.hoje()}.json`, M.criarBackup(loja.estado, new Date().toISOString()), 'application/json');
      avisar('Backup baixado. Guarde em um lugar seguro.');
    },
    'dia-json': () => { CD.ui.baixar(`casa-em-dia-hoje-${D.hoje()}.json`, JSON.stringify(R.diaEmDados(loja.estado, D.hoje()), null, 1), 'application/json'); avisar('Arquivo do dia baixado, com tarefas, responsáveis e atrasos.'); },
    instalar: async () => { const p = app.instalar; if (!p) return; app.instalar = null; await p.prompt(); app.desenhar(); },
    apagar: () => CD.ui.confirmar('Apagar tudo?', `Tarefas, histórico, projetos e fotos deste navegador somem de vez, sem desfazer. Se quiser guardar algo, baixe um backup antes.${CD.nuvem.s ? ' Este aparelho também sai da casa; os outros e a nuvem não mudam.' : ''}`, 'Apagar tudo', async () => {
      if (CD.nuvem.s) CD.nuvem.sair();
      CD.nuvem.descartarCopia();
      loja.apagarTudo();
      await CD.copias.apagar();
      try { await CD.fotos.apagarTudo(); } catch (_) { /* não havia fotos */ }
      location.hash = '';
      app.desenhar({ focar: true });
      avisar('Tudo apagado. Bom recomeço.');
    })
  });
})();
