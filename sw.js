/* Casa em Dia: guarda o app no aparelho para abrir na hora e sem internet.
   MARCA muda quando qualquer arquivo muda (npm run marca; o teste confere). É ela que faz o navegador perceber a versão nova,
   que fica esperando até a pessoa tocar em "Atualizar" ou fechar o app. */
const VERSAO = '1.0.0';
const MARCA = 'fb48b5bb12';
const GUARDADO = `casa-em-dia-${VERSAO}-${MARCA}`;
const ARQUIVOS = [
  './',
  'manifest.json',
  'css/estilo.css',
  'js/tema.js',
  'js/datas.js',
  'js/recorrencia.js',
  'js/disponibilidade.js',
  'js/equilibrio.js',
  'js/rodizio.js',
  'js/acoes.js',
  'js/modelo.js',
  'js/modos.js',
  'js/resumos.js',
  'js/agenda.js',
  'js/loja.js',
  'js/fotos.js',
  'js/ui.js',
  'js/casa.js',
  'js/app.js',
  'js/tela-modos.js',
  'js/tela-hoje.js',
  'js/tela-semana.js',
  'js/tela-tarefas.js',
  'js/tela-manutencao.js',
  'js/tela-projetos.js',
  'js/tela-historico.js',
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
  for (const n of await caches.keys()) if (n.startsWith('casa-em-dia-') && n !== GUARDADO) await caches.delete(n);
  await self.clients.claim();
})()));

self.addEventListener('message', (ev) => { if (ev.data === 'atualizar') self.skipWaiting(); });

self.addEventListener('fetch', (ev) => {
  const { request } = ev;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  ev.respondWith((async () => {
    const c = await caches.open(GUARDADO);
    const achado = await c.match(request.mode === 'navigate' ? './' : request, { ignoreSearch: true });
    return achado || fetch(request);
  })());
});
