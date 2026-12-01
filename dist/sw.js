const cacheName='woof-demo-shell-0.23.0';
const shell=[
  '/','/app.js?v=23','/demo.js?v=23','/vendor/h3.js','/places.js?v=23','/style.css?v=23',
  '/outings.js?v=23','/outing-panel.js?v=23','/outings.css?v=23','/walk.css?v=23','/share-walk.js?v=23','/walk-replay.js?v=23',
  '/traced-outings.js?v=23','/footprint.js?v=23','/gps-session.js?v=23','/data/outings/index.json?v=23',
  '/route-guide.js?v=23','/gpx.js?v=23','/gps-week.js?v=23',
  '/backup.js?v=23','/backup-photos.js?v=23','/walk-history.js?v=23','/favorites.js?v=23',
  '/adventure-ui.js?v=23','/adventures.js?v=23','/adventures.css?v=23','/rewards.js?v=23','/play-feedback.css?v=23',
  '/dogs-ui.js?v=23','/dog-friends.js?v=23','/dogs.css?v=23','/help-ui.js?v=23','/help.css?v=23',
  '/photos.css?v=23','/photo-store.js?v=23','/photo-ui.js?v=23','/icons/camera.svg',
  '/directory.css?v=23','/directory.js?v=23','/data/lieux-utiles-france.json?v=23',
  '/launch.css?v=23','/launch.js?v=23',
  '/experience.css?v=23','/feedback.js?v=23','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=23','/companion-map.js?v=23','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=23','/woof-512.png?v=23','/woodland-hero.webp','/woodland-hero-760.webp','/woodland-hero-1100.webp','/album-cover-640.webp','/album-cover-1100.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=23','/fonts/Bricolage+Grotesque.woff2',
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
