/*
 * Service worker: guarda o app inteiro para ele abrir sem internet. O build troca VERSAO e ARQUIVOS
 * (vite.web.config.ts). Os dados da pessoa não passam por aqui: ficam no IndexedDB.
 */
const VERSAO = '__VERSAO__'
const ARQUIVOS = ['__ARQUIVOS__']
const PREFIXO = 'app-'
const CACHE = PREFIXO + VERSAO

self.addEventListener('install', (e) => {
  // ou todos os arquivos desta versão ficam guardados, ou a instalação falha e a versão anterior continua
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((url) => new Request(url, { cache: 'reload' })))))
})

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const nome of await caches.keys()) if (nome.startsWith(PREFIXO) && nome !== CACHE) await caches.delete(nome)
      await self.clients.claim()
    })()
  )
})

// A versão nova só assume quando a pessoa aceita, para não recarregar no meio de um cadastro
self.addEventListener('message', (e) => {
  if (e.data === 'atualizar') void self.skipWaiting()
})

self.addEventListener('fetch', (e) => {
  const { request } = e
  // o Google e o Drive vão direto para a rede
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return
  const chave = request.mode === 'navigate' ? '/' : request
  e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(chave, { ignoreVary: true })) ?? fetch(request)))
})
