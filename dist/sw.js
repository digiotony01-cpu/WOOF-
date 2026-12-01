const cacheName='woof-demo-shell-0.22.0';
const shell=[
  '/','/app.js?v=22','/demo.js?v=22','/vendor/h3.js','/places.js?v=22','/style.css?v=22',
  '/outings.js?v=22','/outing-panel.js?v=22','/outings.css?v=22','/walk.css?v=22','/share-walk.js?v=22','/walk-replay.js?v=22',
  '/traced-outings.js?v=22','/footprint.js?v=22','/gps-session.js?v=22','/data/outings/index.json?v=22',
  '/route-guide.js?v=22','/gpx.js?v=22','/gps-week.js?v=22',
  '/backup.js?v=22','/backup-photos.js?v=22','/walk-history.js?v=22','/favorites.js?v=22',
  '/adventure-ui.js?v=22','/adventures.js?v=22','/adventures.css?v=22','/rewards.js?v=22','/play-feedback.css?v=22',
  '/dogs-ui.js?v=22','/dog-friends.js?v=22','/dogs.css?v=22','/help-ui.js?v=22','/help.css?v=22',
  '/photos.css?v=22','/photo-store.js?v=22','/photo-ui.js?v=22','/icons/camera.svg',
  '/directory.css?v=22','/directory.js?v=22','/data/lieux-utiles-france.json?v=22',
  '/launch.css?v=22','/launch.js?v=22',
  '/experience.css?v=22','/feedback.js?v=22','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=22','/companion-map.js?v=22','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=22','/woof-512.png?v=22','/woodland-hero.webp','/album-cover.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=22','/fonts/Bricolage+Grotesque.woff2',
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
