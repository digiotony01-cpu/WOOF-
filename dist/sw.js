const cacheName='woof-demo-shell-0.11.1';
const shell=[
  '/','/app.js?v=11.1','/demo.js?v=11.1','/vendor/h3.js','/places.js?v=11.1','/style.css?v=11.1',
  '/outings.js?v=11.1','/outing-panel.js?v=11.1','/outings.css?v=11.1','/walk.css?v=11.1','/share-walk.js?v=11.1','/walk-replay.js?v=11.1',
  '/adventure-ui.js?v=11.1','/adventures.js?v=11.1','/adventures.css?v=11.1','/play-feedback.css?v=11.1',
  '/dogs-ui.js?v=11.1','/dogs.css?v=11.1','/help-ui.js?v=11.1','/help.css?v=11.1',
  '/photos.css?v=11.1','/photo-store.js?v=11.1','/photo-ui.js?v=11.1','/icons/camera.svg',
  '/experience.css?v=11.1','/feedback.js?v=11.1','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=11.1','/companion-map.js?v=11.1','/icons/user-round.svg','/icons/dog.svg',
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
