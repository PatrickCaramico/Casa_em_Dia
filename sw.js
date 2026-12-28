/* Casa em Dia: guarda o app no aparelho para abrir na hora e sem internet.
   MARCA muda quando qualquer arquivo muda (npm run marca; o teste confere). É ela que faz o navegador perceber a versão nova,
   que fica esperando até a pessoa tocar em "Atualizar" ou fechar o app. */
const VERSAO = '1.9.0';
const MARCA = 'dc3870f764';
const GUARDADO = `casa-em-dia-${VERSAO}-${MARCA}`;
const ARQUIVO_MORTO = 'casa-em-dia:versoes'; // versões antigas que a pessoa já visitou
const ARQUIVOS = [
  './',
  'manifest.json',
  'css/estilo.css',
  'js/palco.js',
  'js/perfis.js',
  'js/tema.js',
  'js/datas.js',
  'js/recorrencia.js',
  'js/tempo.js',
  'js/disponibilidade.js',
  'js/equilibrio.js',
  'js/rodizio.js',
  'js/rotina.js',
  'js/acoes.js',
  'js/avatares.js',
  'js/compras.js',
  'js/modelo.js',
  'js/casas.js',
  'js/modos.js',
  'js/resumos.js',
  'js/feriados.js',
  'js/dias.js',
  'js/insights.js',
  'js/enfeites.js',
  'js/exemplo.js',
  'js/busca.js',
  'js/agenda.js',
  'js/sinc.js',
  'js/qr.js',
  'js/loja.js',
  'js/copias.js',
  'js/config.js',
  'js/nuvem.js',
  'js/fotos.js',
  'js/ui.js',
  'js/casa.js',
  'js/app.js',
  'js/versoes.js',
  'js/tela-versoes.js',
  'js/tela-exemplo.js',
  'js/tela-recuperar.js',
  'js/tela-perfis.js',
  'js/tela-rotina.js',
  'js/tela-casa.js',
  'js/tela-tempo.js',
  'js/tela-provas.js',
  'js/tela-conclusao.js',
  'js/tela-modos.js',
  'js/tela-hoje.js',
  'js/tela-semana.js',
  'js/tela-dia.js',
  'js/tela-tarefas.js',
  'js/tela-manutencao.js',
  'js/tela-projetos.js',
  'js/tela-compras.js',
  'js/tela-quadro.js',
  'js/tela-historico.js',
  'js/tela-busca.js',
  'js/tela-ajustes.js',
  'js/tela-boasvindas.js',
  'js/inicio.js',
  'fontes/bricolage.woff2',
  'fontes/figtree.woff2',
  'icones/icone.svg',
  'icones/icone-180.png',
  'icones/icone-192.png',
  'icones/icone-512.png'
];

self.addEventListener('install', (ev) => ev.waitUntil((async () => {
  const c = await caches.open(GUARDADO);
  // 'reload' ignora o cache comum do navegador: nada de misturar arquivo velho com novo.
  await c.addAll(ARQUIVOS.map((a) => new Request(a, { cache: 'reload' })));
})()));

self.addEventListener('activate', (ev) => ev.waitUntil((async () => {
  const antigos = (await caches.keys()).filter((n) => n.startsWith('casa-em-dia-') && n !== GUARDADO);
  for (const n of antigos) await caches.delete(n);
  await self.clients.claim();
  // Outra aba parada na versão anterior gravaria por cima sem conhecer os campos novos: todas mudam juntas.
  if (antigos.length) for (const c of await self.clients.matchAll({ type: 'window' })) if (!c.url.includes('/versoes/')) c.navigate(c.url).catch(() => {});
})()));

self.addEventListener('message', (ev) => { if (ev.data === 'atualizar') self.skipWaiting(); });

self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  // Versão antiga: a rede primeiro, e a cópia da última visita quando não há internet.
  if (request.url.startsWith(`${self.registration.scope}versoes/`)) {
    ev.respondWith((async () => {
      const c = await caches.open(ARQUIVO_MORTO);
      try {
        const r = await fetch(request);
        if (r.ok) await c.put(request, r.clone());
        return r;
      } catch (e) { const achado = await c.match(request, { ignoreSearch: true }); if (achado) return achado; throw e; }
    })());
    return;
  }
  ev.respondWith((async () => {
    const c = await caches.open(GUARDADO);
    const achado = await c.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return achado || fetch(request);
  })());
});
