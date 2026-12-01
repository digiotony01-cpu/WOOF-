const cacheName='woof-demo-shell-0.24.0';
const shell=[
  '/','/app.js?v=24','/demo.js?v=24','/vendor/h3.js','/places.js?v=24','/style.css?v=24',
  '/outings.js?v=24','/outing-panel.js?v=24','/outings.css?v=24','/walk.css?v=24','/share-walk.js?v=24','/walk-replay.js?v=24',
  '/traced-outings.js?v=24','/footprint.js?v=24','/gps-session.js?v=24','/data/outings/index.json?v=24',
  '/route-guide.js?v=24','/gpx.js?v=24','/gps-week.js?v=24',
  '/backup.js?v=24','/backup-photos.js?v=24','/walk-history.js?v=24','/favorites.js?v=24',
  '/adventure-ui.js?v=24','/adventures.js?v=24','/adventures.css?v=24','/rewards.js?v=24','/play-feedback.css?v=24',
  '/dogs-ui.js?v=24','/dog-friends.js?v=24','/dogs.css?v=24','/help-ui.js?v=24','/help.css?v=24',
  '/photos.css?v=24','/photo-store.js?v=24','/photo-ui.js?v=24','/icons/camera.svg',
  '/directory.css?v=24','/directory.js?v=24','/data/lieux-utiles-france.json?v=24',
  '/launch.css?v=24','/launch.js?v=24',
  '/experience.css?v=24','/feedback.js?v=24','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=24','/companion-map.js?v=24','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=24','/woof-512.png?v=24','/outdoors-560.webp','/outdoors-1060.webp','/walk-album-640.webp','/walk-album-1100.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=24','/fonts/Bricolage+Grotesque.woff2',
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
