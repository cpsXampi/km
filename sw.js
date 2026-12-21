/* KmReport web — service worker (offline app shell + base CSV) */
'use strict';

const VERSION = 'kmreport-web-final-v20';
const SHELL = [
  './',
  './index.html',
  './download.html',
  './apresentacao.html',
  './privacidade.html',
  './manifest.webmanifest',
  './SNVBR116SPRJ.csv',
  './icon-192.png',
  './icon-512.png',
  './KmReport.apk'
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(SHELL.map(async (url) => {
      try {
        const res = await fetch(url, { cache: 'reload' });
        if (res && res.ok) await cache.put(url, res);
      } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('kmreport-') && k !== VERSION).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const cache = await caches.open(VERSION);
          cache.put(req, fresh.clone()).catch(() => {});
          return fresh;
        }
      } catch (_) {}
      const cache = await caches.open(VERSION);
      const hit = (await cache.match(req, { ignoreSearch: true })) || (await cache.match('./index.html'));
      return hit || new Response('KmReport offline — abra a página online uma vez para instalar o cache.', { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    const network = fetch(req).then((res) => { if (res && res.ok) cache.put(req, res.clone()).catch(() => {}); return res; }).catch(() => null);
    if (hit) { event.waitUntil(network.then(() => {}).catch(() => {})); return hit; }
    const res = await network;
    return res || new Response('', { status: 504, statusText: 'offline' });
  })());
});
