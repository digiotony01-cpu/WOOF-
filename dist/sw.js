const cacheName='woof-demo-shell-0.4.0';
const shell=[
  '/','/app.js?v=4','/demo.js?v=4','/vendor/h3.js','/places.js?v=4','/style.css?v=4',
  '/outings.js?v=4','/outing-panel.js?v=4','/outings.css?v=4','/walk.css?v=4','/share-walk.js?v=4',
  '/adventure-ui.js?v=4','/adventures.js?v=4','/adventures.css?v=4','/play-feedback.css?v=4',
  '/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/woof-192.png','/woof-512.png','/game-hero.webp','/game-collection.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest','/fonts/Bricolage+Grotesque.woff2',
  '/fonts/DM+Sans.woff2'
];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('woof-demo-shell-')&&key!==cacheName).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin) return;
  if(request.mode==='navigate') {
    event.respondWith(fetch(request).catch(()=>caches.match('/')));
  } else if(shell.includes(url.pathname+url.search)) {
    event.respondWith(caches.match(request).then(entry=>entry||fetch(request)));
  }
});
