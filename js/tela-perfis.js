/* Casa em Dia: "Quem está usando?", o perfil de cada pessoa, a foto e o PIN. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const P = CD.perfis;
  const { esc, ico, avatar, acao, botao, escolha, janela, confirmar, avisar, comDesfazer, $, $$ } = CD.ui;
  const { ativas } = CD.equilibrio;
  const loja = CD.loja;
  const app = CD.app;
  const LADO = 176; // px da foto guardada: nítida no maior avatar e leve o bastante para ficar junto dos dados
  const TEMAS = { escuro: 'Escuro', claro: 'Claro', auto: 'Seguir o sistema', hora: 'Por horário' };
  const achar = (id, e = loja.estado) => e.pessoas.find((p) => p.id === id);

  /* ---------- Quem está usando? ---------- */
  const cartoes = (e) => `<ul class="perfis">${ativas(e).map((p) => `<li><button type="button" class="perfil" data-cor="${p.cor}" ${acao('perfil-usar', { id: p.id })}${loja.perfil() === p.id ? ' aria-current="true"' : ''}>${avatar(p, 'enorme')}<b>${esc(p.nome)}</b>${p.pin ? `<small>${ico('cadeado')} pede PIN</small>` : ''}</button></li>`).join('')}
    <li><button type="button" class="perfil" ${acao('perfil-usar', { id: P.TODOS })}${loja.perfil() === P.TODOS ? ' aria-current="true"' : ''}><span class="avatar enorme vago">${ico('casa')}</span><b>Todos</b><small>aparelho da casa</small></button></li></ul>`;
  const desenhar = (e) => `<div class="bv quem-usa"><header class="bv-topo"><h1 tabindex="-1">Quem está usando?</h1><p>Este aparelho lembra a escolha e abre direto nela. Para trocar, toque na foto no topo.</p></header>${cartoes(e)}</div>`;
  const trocar = () => janela({ titulo: 'Quem está usando?', classe: 'gaveta', corpo: `${cartoes(loja.estado)}${loja.eu() ? `<div class="linha centro">${botao('Meu perfil', 'perfil-abrir', {}, { icone: 'ajustes', classe: 'sutil' })}</div>` : ''}` });

  function entrar(id) {
    CD.ui.fecharJanela();
    loja.noAparelho({ perfil: id, visao: id === P.TODOS ? 'casa' : 'minhas' });
    app.desenhar({ focar: true });
    avisar(id === P.TODOS ? 'Mostrando a casa toda.' : `Oi, ${achar(id).nome}! Este é o seu quadro.`);
    app.seguirAtalho();
  }
  function usar(id) {
    const p = achar(id);
    if (!p || !p.pin || loja.perfil() === id) return entrar(id);
    janela({
      titulo: `PIN de ${p.nome}`, classe: 'curta', rotulo: 'Entrar',
      corpo: `${campoPin('PIN de 4 números')}<p class="dica">É só uma trava contra toque errado: quem usa este aparelho consegue ver os dados mesmo sem o PIN.</p>`,
      rodape: botao('Esqueci', 'pin-esqueci', { id }, { classe: 'sutil' }),
      ligar: (el) => $('[name="pin"]', el).focus(),
      enviar: (f, form) => {
        if (P.embaralharPin(id, f.get('pin')) !== p.pin) { avisar('PIN diferente. Tente de novo.'); form.elements.pin.value = ''; form.elements.pin.focus(); return false; }
        entrar(id);
      }
    });
  }
  const campoPin = (rotulo) => `<label class="campo">${rotulo}<input name="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off"></label>`;
  function pin() {
    const p = loja.eu();
    janela({
      titulo: p.pin ? 'Mudar o PIN' : 'Criar um PIN', classe: 'curta',
      corpo: `${campoPin('Quatro números')}<p class="dica">Pedido só na hora de trocar para o seu perfil. É uma trava de conveniência contra toque errado, <b>não é segurança de verdade</b>: não protege os dados de quem tem o aparelho nas mãos.</p>`,
      rodape: p.pin ? botao('Tirar o PIN', 'pin-tirar', { id: p.id }, { classe: 'sutil perigo-t' }) : '',
      ligar: (el) => $('[name="pin"]', el).focus(),
      enviar: (f, form) => {
        if (!P.pinValido(f.get('pin'))) { avisar('Use quatro números.'); form.elements.pin.focus(); return false; }
        mudar('PIN', (x) => { x.pin = P.embaralharPin(x.id, f.get('pin')); });
        avisar('PIN guardado.');
      }
    });
  }
  const mudar = (rotulo, fazer, id = loja.eu().id) => loja.mudar(rotulo, (e) => { fazer(achar(id, e)); return true; });

  /* ---------- Foto: recortada em círculo e comprimida aqui mesmo ---------- */
  async function foto(arquivo) {
    const id = loja.eu().id;
    const img = new Image();
    const url = URL.createObjectURL(arquivo);
    img.src = url;
    try { await img.decode(); } catch (_) { URL.revokeObjectURL(url); return avisar('Não consegui abrir esta foto. Tente outra, em JPEG ou PNG.'); }
    const V = 280; // px da prévia
    const base = V / Math.min(img.naturalWidth, img.naturalHeight);
    const v = { zoom: 1, x: 0, y: 0 }; // deslocamento do centro, em px da prévia
    const pintar = (tela, lado) => {
      const g = tela.getContext('2d');
      const k = (lado / V) * base * v.zoom;
      const [w, h] = [img.naturalWidth * k, img.naturalHeight * k];
      g.fillStyle = '#fff';
      g.fillRect(0, 0, lado, lado);
      g.imageSmoothingQuality = 'high';
      g.drawImage(img, (lado - w) / 2 + (v.x * lado) / V, (lado - h) / 2 + (v.y * lado) / V, w, h);
    };
    janela({
      titulo: 'Sua foto', classe: 'curta', rotulo: 'Usar esta foto',
      corpo: `<canvas id="recorte" width="${V}" height="${V}" tabindex="0" role="img" aria-label="Foto recortada em círculo. Arraste ou use as setas para posicionar."></canvas>
        <label class="campo">Aproximar<input type="range" name="zoom" min="1" max="4" step="0.05" value="1"></label>
        <p class="dica">Arraste para posicionar. A foto é reduzida neste aparelho e fica junto do seu perfil.</p>`,
      ligar: (el) => {
        const tela = $('#recorte', el);
        const ajeitar = () => { // a foto sempre cobre o círculo
          const [mx, my] = [img.naturalWidth, img.naturalHeight].map((n) => Math.max(0, (n * base * v.zoom - V) / 2));
          v.x = Math.min(mx, Math.max(-mx, v.x));
          v.y = Math.min(my, Math.max(-my, v.y));
          pintar(tela, V);
        };
        let ponto = null;
        tela.addEventListener('pointerdown', (ev) => { ponto = [ev.clientX, ev.clientY]; tela.setPointerCapture(ev.pointerId); });
        tela.addEventListener('pointermove', (ev) => { if (!ponto) return; v.x += ev.clientX - ponto[0]; v.y += ev.clientY - ponto[1]; ponto = [ev.clientX, ev.clientY]; ajeitar(); });
        for (const n of ['pointerup', 'pointercancel']) tela.addEventListener(n, () => { ponto = null; });
        tela.addEventListener('keydown', (ev) => {
          const passo = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[ev.key];
          if (!passo) return;
          ev.preventDefault();
          v.x += passo[0]; v.y += passo[1];
          ajeitar();
        });
        $('[name="zoom"]', el).addEventListener('input', (ev) => { v.zoom = Number(ev.target.value); ajeitar(); });
        el.addEventListener('close', () => URL.revokeObjectURL(url));
        ajeitar();
      },
      enviar: () => {
        const c = Object.assign(document.createElement('canvas'), { width: LADO, height: LADO });
        pintar(c, LADO);
        let dados = '';
        for (const q of [0.82, 0.65, 0.45]) { dados = c.toDataURL('image/jpeg', q); if (dados.length <= CD.modelo.MAX_FOTO) break; }
        mudar('Mudar a foto', (p) => { p.foto = dados; }, id);
        comDesfazer('Foto nova no seu perfil.');
      }
    });
  }

  /* ---------- Avatar ilustrado ---------- */
  function galeria() {
    const p = loja.eu();
    const atual = p.foto ? null : p.avatar;
    const cartao = (id, nome) => `<label><input type="radio" name="avatar" value="${id}"${atual === id ? ' checked' : ''}><span>${avatar({ ...p, foto: '', avatar: id }, 'enorme')}<small>${nome}</small></span></label>`;
    janela({
      titulo: 'Seu avatar', classe: 'gaveta larga', rotulo: 'Usar este',
      corpo: `<fieldset class="galeria"><legend class="so-leitor">Avatar</legend>${cartao('', 'Só a inicial')}${Object.entries(CD.avatares.NOMES).map(([id, nome]) => cartao(id, nome)).join('')}</fieldset>
        <p class="dica">O fundo é a sua cor. Para mudar, toque em "Nome, cor e teto do dia".${p.foto ? ' O avatar entra no lugar da foto.' : ''}</p>`,
      enviar: (f) => {
        if (!f.has('avatar')) { avisar('Escolha um avatar.'); return false; }
        mudar('Mudar o avatar', (x) => { x.avatar = f.get('avatar'); x.foto = ''; }, p.id);
        comDesfazer(f.get('avatar') ? 'Avatar novo no seu perfil.' : 'Agora aparece a sua inicial.');
      }
    });
  }

  /* ---------- Configurações ---------- */
  function secao(e, montar) {
    const p = loja.eu();
    const prefs = P.prefsDe(e, loja.perfil());
    const tema = escolha('tema', 'Tema', p ? TEMAS : { escuro: 'Escuro', claro: 'Claro', auto: 'Seguir o sistema' }, prefs.tema, 'larga');
    if (!p) return montar('perfil', 'Aparelho da casa', 'Mostra as tarefas de todos.', `${tema}<div class="linha">${botao('Trocar perfil', 'perfis', {}, { icone: 'visita' })}</div>`);
    return montar('perfil', 'Meu perfil', 'Só seu: não muda nada para as outras pessoas da casa.', `<div class="meu-perfil">${avatar(p, 'enorme')}<div><b>${esc(p.nome)}</b><div class="linha">
        <label class="b"><input type="file" id="foto-perfil" accept="image/*" class="so-leitor">${ico('foto')}<span>${p.foto ? 'Trocar foto' : 'Pôr uma foto'}</span></label>${botao('Escolher avatar', 'avatar', {}, { icone: 'visita' })}${p.foto ? botao('Remover foto', 'foto-remover', {}, { classe: 'sutil' }) : ''}</div></div></div>
      ${tema}${prefs.tema === 'hora' ? `<div class="grade"><label class="campo">Claro a partir das<input type="time" data-pref="claroDe" id="pref-claroDe" value="${prefs.claroDe}"></label><label class="campo">Escuro a partir das<input type="time" data-pref="claroAte" id="pref-claroAte" value="${prefs.claroAte}"></label></div>` : ''}
      ${escolha('fonte', 'Tamanho da letra', P.FONTES, prefs.fonte, 'larga')}
      <label class="marca"><input type="checkbox" id="pref-contraste"${prefs.contraste ? ' checked' : ''}><span>Alto contraste</span></label>
      <label class="marca"><input type="checkbox" id="pref-perguntarTempo"${prefs.perguntarTempo ? ' checked' : ''}><span>Depois de concluir, perguntar se demorou mais ou menos que o esperado</span></label>
      <div class="linha">${botao('Nome, cor e teto do dia', 'pessoa', { id: p.id }, { icone: 'editar' })}${botao(p.pin ? 'Mudar PIN' : 'Criar PIN', 'pin', {}, { icone: 'cadeado' })}${botao('Trocar perfil', 'perfis', {}, { icone: 'visita' })}</div>`);
  }
  function ligar(el) {
    for (const nome of ['tema', 'fonte']) for (const r of $$(`[name="${nome}"]`, el)) { r.id = `${nome}-${r.value}`; r.addEventListener('change', () => app.mudarPrefs({ [nome]: r.value })); }
    for (const c of $$('[data-pref]', el)) c.addEventListener('change', () => { if (c.value) app.mudarPrefs({ [c.dataset.pref]: c.value }); });
    for (const nome of ['contraste', 'perguntarTempo']) { const c = $(`#pref-${nome}`, el); if (c) c.addEventListener('change', () => app.mudarPrefs({ [nome]: c.checked })); }
    const arquivo = $('#foto-perfil', el);
    if (arquivo) arquivo.addEventListener('change', () => { const [f] = arquivo.files; arquivo.value = ''; if (f) foto(f); });
  }

  CD.telaPerfis = { secao, ligar };
  app.registrar('quem', { titulo: 'Quem está usando?', desenhar }, {
    perfis: trocar, avatar: galeria, 'perfil-usar': (d) => usar(d.id), pin,
    'perfil-abrir': () => { CD.ui.fecharJanela(); location.hash = 'ajustes'; },
    'pin-tirar': (d) => { CD.ui.fecharJanela(); mudar('Tirar o PIN', (p) => { p.pin = ''; }, d.id); avisar('PIN retirado.'); },
    'pin-esqueci': (d) => confirmar('Tirar o PIN deste perfil?', `O perfil de ${achar(d.id).nome} abre sem PIN, e dá para criar outro em Configurações. Nenhum dado se perde.`, 'Tirar e entrar', () => {
      mudar('Tirar o PIN', (p) => { p.pin = ''; }, d.id);
      setTimeout(() => entrar(d.id));
    }),
    'foto-remover': () => { mudar('Remover a foto', (p) => { p.foto = ''; }); comDesfazer('Foto removida.'); }
  });
})();
