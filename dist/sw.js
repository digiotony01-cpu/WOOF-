const cacheName='woof-demo-shell-0.16.0';
const shell=[
  '/','/app.js?v=16','/demo.js?v=16','/vendor/h3.js','/places.js?v=16','/style.css?v=16',
  '/outings.js?v=16','/outing-panel.js?v=16','/outings.css?v=16','/walk.css?v=16','/share-walk.js?v=16','/walk-replay.js?v=16',
  '/adventure-ui.js?v=16','/adventures.js?v=16','/adventures.css?v=16','/rewards.js?v=16','/play-feedback.css?v=16',
  '/dogs-ui.js?v=16','/dog-friends.js?v=16','/dogs.css?v=16','/help-ui.js?v=16','/help.css?v=16',
  '/photos.css?v=16','/photo-store.js?v=16','/photo-ui.js?v=16','/icons/camera.svg',
  '/directory.css?v=16','/directory.js?v=16','/data/lieux-utiles-france.json?v=16',
  '/launch.css?v=16','/launch.js?v=16',
  '/experience.css?v=16','/feedback.js?v=16','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=16','/companion-map.js?v=16','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=16','/woof-512.png?v=16','/woodland-hero.webp','/album-cover.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=16','/fonts/Bricolage+Grotesque.woff2',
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
