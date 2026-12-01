const cacheName='woof-demo-shell-0.25.0';
const shell=[
  '/','/app.js?v=25','/demo.js?v=25','/vendor/h3.js','/places.js?v=25','/style.css?v=25',
  '/outings.js?v=25','/outing-panel.js?v=25','/outings.css?v=25','/walk.css?v=25','/share-walk.js?v=25','/share-studio.js?v=25','/woof-story-cover.webp','/walk-replay.js?v=25',
  '/traced-outings.js?v=25','/footprint.js?v=25','/gps-session.js?v=25','/data/outings/index.json?v=25',
  '/route-guide.js?v=25','/gpx.js?v=25','/gps-week.js?v=25','/pilot.js?v=25',
  '/backup.js?v=25','/backup-photos.js?v=25','/walk-history.js?v=25','/favorites.js?v=25',
  '/adventure-ui.js?v=25','/adventures.js?v=25','/adventures.css?v=25','/rewards.js?v=25','/play-feedback.css?v=25',
  '/dogs-ui.js?v=25','/dog-friends.js?v=25','/dogs.css?v=25','/help-ui.js?v=25','/help.css?v=25',
  '/photos.css?v=25','/photo-store.js?v=25','/photo-ui.js?v=25','/icons/camera.svg',
  '/directory.css?v=25','/directory.js?v=25','/data/lieux-utiles-france.json?v=25',
  '/launch.css?v=25','/launch.js?v=25',
  '/experience.css?v=25','/feedback.js?v=25','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=25','/companion-map.js?v=25','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg',
  '/woof-192.png?v=25','/woof-512.png?v=25','/woof-run-780.webp','/woof-run-1380.webp','/walk-album-640.webp','/walk-album-1100.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=25','/fonts/Bricolage+Grotesque.woff2',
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
