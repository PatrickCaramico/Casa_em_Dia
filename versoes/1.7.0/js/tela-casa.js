/* Casa em Dia: criar, convidar, entrar e sair da casa sincronizada. Fica em Configurações, e o convite abre direto daqui. */
(function () {
  'use strict';
  const CD = globalThis.CD;
  const { esc, botao, escolha, janela, avisar, confirmar, $ } = CD.ui;
  const { loja, nuvem, sinc, app } = CD;
  const R = CD.resumos;

  const ERROS = {
    sem_rede: 'Sem internet agora. Tente de novo quando voltar.', fora_do_ar: 'A nuvem não respondeu. Tente de novo daqui a pouco.',
    casa_inexistente: 'Nenhuma casa com esse código. Confira as letras ou peça um convite novo.', casa_vazia: 'A casa ainda está sendo montada no outro aparelho. Tente de novo em instantes.',
    muitas_casas: 'Muitas casas foram criadas agora há pouco. Tente de novo mais tarde.', casa_cheia: 'O espaço desta casa na nuvem acabou.',
    app_antigo: 'O outro aparelho usa uma versão mais nova. Atualize o app aqui para continuar sincronizando.', sem_sql: 'A nuvem deste site ainda não foi preparada: falta rodar nuvem/supabase.sql.',
    sem_espaco: 'Não há espaço neste aparelho para guardar a cópia do quadro atual, então nada foi mudado. Baixe um backup e libere espaço.'
  };
  const explicar = (e) => ERROS[e.message] || 'Não deu certo. Nada foi mudado neste aparelho.';

  function situacao() {
    const n = nuvem.esperando();
    const fila = n ? ` ${R.plural(n, 'mudança espera', 'mudanças esperam')} para ir.` : '';
    if (nuvem.situacao === 'sem rede') return `Sem internet. O app funciona normalmente.${fila}`;
    if (nuvem.situacao === 'erro') return `${ERROS[nuvem.erro] || ERROS.fora_do_ar}${fila}`;
    if (!nuvem.s.em) return 'Enviando o quadro pela primeira vez.';
    const d = new Date(nuvem.s.em);
    return `Em dia. Última conversa com a nuvem às ${CD.datas.hora(d.getHours() * 60 + d.getMinutes())}.${fila}`;
  }
  function secao(montar) {
    const titulo = 'O mesmo quadro nos dois celulares';
    if (!nuvem.disponivel) return montar('casa', titulo, 'A sincronização é opcional e ainda não foi ligada neste site.', '<p class="dica">Quem cuida do site liga uma vez, de graça, com o passo a passo do <a href="https://github.com/PatrickCaramico/Casa_em_Dia#o-mesmo-quadro-nos-dois-celulares" target="_blank" rel="noopener">README</a>. Até lá, tudo funciona só neste aparelho.</p>');
    const antes = nuvem.copia();
    const copia = antes ? `<p class="dica">O quadro que estava aqui antes de entrar na casa continua guardado neste aparelho.</p><div class="linha">${botao('Baixar o quadro de antes', 'casa-copia', {}, { icone: 'baixar', classe: 'sutil' })}${botao('Descartar', 'casa-descartar', {}, { classe: 'sutil' })}</div>` : '';
    if (!nuvem.s) return montar('casa', titulo, 'Opcional. Hoje os dados ficam só neste aparelho.', `<p class="dica">Ao criar uma casa, o quadro vai cifrado para a nuvem, e quem tiver o convite vê e muda tudo. Não tem conta nem senha: o código do convite é a chave. As fotos dos projetos continuam só no aparelho em que foram tiradas; a foto do perfil, pequena, vai junto.</p>
      <div class="linha">${botao('Criar a casa', 'casa-criar', {}, { icone: 'casa', classe: 'forte' })}${botao('Tenho um convite', 'casa-entrar', {}, { icone: 'cadeado' })}</div>${copia}`);
    return montar('casa', titulo, 'Este aparelho está na casa.', `<p id="casa-situacao" role="status">${esc(situacao())}</p>
      <div class="linha">${botao('Convidar', 'casa-convidar', {}, { icone: 'visita', classe: 'forte' })}${botao('Sincronizar agora', 'casa-agora', {}, { icone: 'relogioVolta' })}</div>
      <p class="dica">As fotos dos projetos ficam só no aparelho em que foram tiradas.</p>
      <div class="linha">${botao('Sair da casa', 'casa-sair', {}, { classe: 'sutil' })}${botao('Apagar da nuvem', 'casa-apagar', {}, { icone: 'lixo', classe: 'sutil perigo-t' })}</div>${copia}`);
  }

  function convidar() {
    const link = nuvem.link();
    const codigo = sinc.mostrarCodigo(nuvem.s.codigo);
    janela({
      titulo: 'Convidar para a casa', classe: 'gaveta',
      corpo: `<p>No outro celular, aponte a câmera ou abra o link.</p><div class="convite">${CD.qr.svg(link)}</div>
        <p class="codigo"><span>Código da casa</span><b>${codigo}</b></p>
        <div class="linha">${navigator.share ? botao('Enviar o link', 'casa-enviar', {}, { icone: 'enviar', classe: 'forte' }) : ''}${botao('Copiar o link', 'casa-copiar', {}, { classe: navigator.share ? '' : 'forte' })}</div>
        <p class="alerta">Guarde como uma senha. Quem tiver o código ou o link vê e muda o quadro inteiro. Se vazar, use Apagar da nuvem e crie outra casa.</p>`
    });
  }
  function pedirCodigo() {
    janela({
      titulo: 'Entrar em uma casa', classe: 'gaveta', rotulo: 'Procurar',
      corpo: '<label class="campo">Código ou link do convite<input name="codigo" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD-EFGH-JKMN-PQRS-TVWX"></label>',
      ligar: (el) => $('[name="codigo"]', el).focus(),
      enviar: (f) => {
        const codigo = sinc.lerCodigo(f.get('codigo'));
        if (!codigo) { avisar('O código tem 20 letras e números, em cinco grupos de quatro.'); return false; }
        setTimeout(() => procurar(codigo));
      }
    });
  }
  async function procurar(codigo) {
    if (nuvem.s) { avisar(nuvem.s.codigo === codigo ? 'Este aparelho já está nessa casa.' : 'Este aparelho já está em outra casa. Saia dela em Configurações antes de aceitar o convite.', [], 9000); return; }
    avisar('Procurando a casa…', [], 20000);
    let achado;
    try { achado = await nuvem.espiar(codigo); } catch (e) { avisar(explicar(e), [], 9000); return; }
    const conta = (e) => `${R.juntar(e.pessoas.filter((p) => p.ativa).map((p) => p.nome))}, ${R.plural(e.tarefas.length, 'tarefa', 'tarefas')} e ${R.plural(achado.estado === e || e.historico.length ? e.historico.length : 0, 'registro', 'registros')} no histórico`;
    const aqui = loja.estado;
    CD.ui.fecharAviso();
    janela({
      titulo: 'Entrar nesta casa?', classe: 'gaveta', rotulo: 'Entrar',
      corpo: `<p><b>Na casa:</b> ${esc(conta(achado.estado))}.</p>${aqui.boasVindas ? '' : `<p><b>Neste aparelho:</b> ${esc(conta(aqui))}.</p>
        ${escolha('modo', 'E o quadro que está aqui?', { trocar: 'Usar o da casa', juntar: 'Juntar os dois' }, 'trocar', 'larga')}
        <p class="dica">Nos dois casos, uma cópia do quadro de agora fica guardada neste aparelho.</p>`}`,
      enviar: (f) => {
        try { nuvem.entrar(achado, f.get('modo') === 'juntar'); } catch (e) { avisar(explicar(e), [], 9000); return false; }
        loja.noAparelho({ perfil: '', visao: 'minhas' });
        app.conferirDia();
        avisar('Pronto, este aparelho está na casa. Quem está usando?');
      }
    });
  }
  /** O convite chega em #casa=CÓDIGO. Some do endereço assim que é lido, para não ficar no histórico nem ir junto num link copiado. */
  function lerConvite() {
    const codigo = sinc.lerCodigo(location.hash.startsWith('#casa=') ? location.hash : '');
    if (!location.hash.startsWith('#casa=')) return false;
    history.replaceState(null, '', location.href.split('#')[0]);
    if (globalThis.CDVisita) return true;
    if (!codigo) avisar('Este convite está incompleto. Peça o link de novo.', [], 9000);
    else if (!nuvem.disponivel) avisar('A sincronização ainda não foi ligada neste site.', [], 9000);
    else procurar(codigo);
    return true;
  }

  const fazer = async (texto, acao, depois) => {
    avisar(texto, [], 20000);
    try { await acao(); } catch (e) { avisar(explicar(e), [], 9000); return; }
    CD.ui.fecharAviso();
    app.desenhar();
    if (depois) depois();
  };
  function iniciar() {
    nuvem.aoMudar = () => { const p = $('#casa-situacao'); if (p && nuvem.s) p.textContent = situacao(); };
    nuvem.aoPerder = () => { app.desenhar(); avisar('A casa foi apagada da nuvem em outro aparelho. O quadro continua inteiro aqui.', [], 15000); };
    nuvem.iniciar();
    addEventListener('hashchange', lerConvite);
    lerConvite();
  }

  CD.telaCasa = { secao, iniciar };
  app.registrar('', null, {
    'casa-criar': () => fazer('Criando a casa…', nuvem.criar, convidar),
    'casa-convidar': convidar,
    'casa-entrar': pedirCodigo,
    'casa-agora': async () => { await nuvem.sincronizar(); if (nuvem.s) avisar(situacao()); },
    'casa-copiar': async () => { try { await navigator.clipboard.writeText(nuvem.link()); avisar('Link copiado. Mande só para quem mora com você.'); } catch (_) { avisar('Não deu para copiar. Selecione o código e copie à mão.'); } },
    'casa-enviar': () => navigator.share({ title: 'Casa em Dia', text: 'Convite para o quadro da casa. Não repasse: quem abre vê e muda tudo.', url: nuvem.link() }).catch(() => {}),
    'casa-sair': () => confirmar('Sair da casa?', `Este aparelho para de sincronizar e fica com o quadro como está. Os outros continuam na casa, e dá para voltar com o convite.${nuvem.esperando() ? ' Atenção: há mudanças daqui que ainda não foram enviadas.' : ''}`, 'Sair da casa', () => { nuvem.sair(); app.desenhar(); avisar('Este aparelho saiu da casa. O quadro continua aqui.'); }),
    'casa-apagar': () => confirmar('Apagar a casa da nuvem?', 'Some da nuvem de vez, sem desfazer, e a sincronização para em todos os aparelhos. O quadro continua guardado em cada um deles.', 'Apagar da nuvem', () => fazer('Apagando da nuvem…', nuvem.apagarDaNuvem, () => avisar('Apagado da nuvem. O quadro continua neste aparelho.'))),
    'casa-copia': () => CD.ui.baixar(`casa-em-dia-antes-${CD.datas.hoje()}.json`, CD.modelo.criarBackup(nuvem.copia(), new Date().toISOString()), 'application/json'),
    'casa-descartar': () => confirmar('Descartar o quadro de antes?', 'A cópia guardada quando este aparelho entrou na casa some de vez. O quadro atual não muda.', 'Descartar', () => { nuvem.descartarCopia(); app.desenhar(); })
  });
})();
