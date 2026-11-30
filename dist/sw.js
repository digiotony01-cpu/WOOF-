const cacheName='woof-demo-shell-0.6.0';
const shell=[
  '/','/app.js?v=6','/demo.js?v=6','/vendor/h3.js','/places.js?v=6','/style.css?v=6',
  '/outings.js?v=6','/outing-panel.js?v=6','/outings.css?v=6','/walk.css?v=6','/share-walk.js?v=6',
  '/adventure-ui.js?v=6','/adventures.js?v=6','/adventures.css?v=6','/play-feedback.css?v=6',
  '/dogs-ui.js?v=6','/dogs.css?v=6','/help-ui.js?v=6','/help.css?v=6',
  '/photos.css?v=6','/photo-store.js?v=6','/photo-ui.js?v=6','/icons/camera.svg',
  '/map.css?v=6','/companion-map.js?v=6','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/woof-192.png','/woof-512.png','/woodland-hero.webp','/album-cover.webp','/vendor/leaflet/leaflet.js',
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
