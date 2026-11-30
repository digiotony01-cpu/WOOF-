const cacheName='woof-demo-shell-0.13.0';
const shell=[
  '/','/app.js?v=13','/demo.js?v=13','/vendor/h3.js','/places.js?v=13','/style.css?v=13',
  '/outings.js?v=13','/outing-panel.js?v=13','/outings.css?v=13','/walk.css?v=13','/share-walk.js?v=13','/walk-replay.js?v=13',
  '/adventure-ui.js?v=13','/adventures.js?v=13','/adventures.css?v=13','/play-feedback.css?v=13',
  '/dogs-ui.js?v=13','/dogs.css?v=13','/help-ui.js?v=13','/help.css?v=13',
  '/photos.css?v=13','/photo-store.js?v=13','/photo-ui.js?v=13','/icons/camera.svg',
  '/launch.css?v=13','/launch.js?v=13',
  '/experience.css?v=13','/feedback.js?v=13','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=13','/companion-map.js?v=13','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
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
