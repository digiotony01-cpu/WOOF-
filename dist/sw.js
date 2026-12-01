const cacheName='woof-demo-shell-0.19.0';
const shell=[
  '/','/app.js?v=19','/demo.js?v=19','/vendor/h3.js','/places.js?v=19','/style.css?v=19',
  '/outings.js?v=19','/outing-panel.js?v=19','/outings.css?v=19','/walk.css?v=19','/share-walk.js?v=19','/walk-replay.js?v=19',
  '/traced-outings.js?v=19','/footprint.js?v=19','/gps-session.js?v=19','/data/outings/index.json?v=19',
  '/route-guide.js?v=19','/gpx.js?v=19',
  '/adventure-ui.js?v=19','/adventures.js?v=19','/adventures.css?v=19','/rewards.js?v=19','/play-feedback.css?v=19',
  '/dogs-ui.js?v=19','/dog-friends.js?v=19','/dogs.css?v=19','/help-ui.js?v=19','/help.css?v=19',
  '/photos.css?v=19','/photo-store.js?v=19','/photo-ui.js?v=19','/icons/camera.svg',
  '/directory.css?v=19','/directory.js?v=19','/data/lieux-utiles-france.json?v=19',
  '/launch.css?v=19','/launch.js?v=19',
  '/experience.css?v=19','/feedback.js?v=19','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=19','/companion-map.js?v=19','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=19','/woof-512.png?v=19','/woodland-hero.webp','/album-cover.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=19','/fonts/Bricolage+Grotesque.woff2',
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
