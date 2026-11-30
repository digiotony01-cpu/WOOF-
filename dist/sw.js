const cacheName='woof-demo-shell-0.5.0';
const shell=[
  '/','/app.js?v=5','/demo.js?v=5','/vendor/h3.js','/places.js?v=5','/style.css?v=5',
  '/outings.js?v=5','/outing-panel.js?v=5','/outings.css?v=5','/walk.css?v=5','/share-walk.js?v=5',
  '/adventure-ui.js?v=5','/adventures.js?v=5','/adventures.css?v=5','/play-feedback.css?v=5',
  '/dogs-ui.js?v=5','/dogs.css?v=5','/help-ui.js?v=5','/help.css?v=5',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/woof-192.png','/woof-512.png','/coast-hero.webp','/coast-expedition.webp','/vendor/leaflet/leaflet.js',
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
