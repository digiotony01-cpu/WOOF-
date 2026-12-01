const cacheName='woof-demo-shell-0.20.0';
const shell=[
  '/','/app.js?v=20','/demo.js?v=20','/vendor/h3.js','/places.js?v=20','/style.css?v=20',
  '/outings.js?v=20','/outing-panel.js?v=20','/outings.css?v=20','/walk.css?v=20','/share-walk.js?v=20','/walk-replay.js?v=20',
  '/traced-outings.js?v=20','/footprint.js?v=20','/gps-session.js?v=20','/data/outings/index.json?v=20',
  '/route-guide.js?v=20','/gpx.js?v=20',
  '/backup.js?v=20','/favorites.js?v=20',
  '/adventure-ui.js?v=20','/adventures.js?v=20','/adventures.css?v=20','/rewards.js?v=20','/play-feedback.css?v=20',
  '/dogs-ui.js?v=20','/dog-friends.js?v=20','/dogs.css?v=20','/help-ui.js?v=20','/help.css?v=20',
  '/photos.css?v=20','/photo-store.js?v=20','/photo-ui.js?v=20','/icons/camera.svg',
  '/directory.css?v=20','/directory.js?v=20','/data/lieux-utiles-france.json?v=20',
  '/launch.css?v=20','/launch.js?v=20',
  '/experience.css?v=20','/feedback.js?v=20','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=20','/companion-map.js?v=20','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=20','/woof-512.png?v=20','/woodland-hero.webp','/album-cover.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=20','/fonts/Bricolage+Grotesque.woff2',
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
  } else if(/^\/data\/outings\/-?\d{1,2}_-?\d{1,2}\.json$/.test(url.pathname)) {
    event.respondWith(caches.open(cacheName).then(async cache=>{
      const saved=await cache.match(request);
      if(saved) return saved;
      const response=await fetch(request);
      if(response.ok) await cache.put(request,response.clone()).catch(()=>{});
      return response;
    }));
  }
});
