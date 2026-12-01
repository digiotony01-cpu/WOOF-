const cacheName='woof-demo-shell-0.27.0';
const shell=[
  '/','/app.js?v=27','/demo.js?v=27','/vendor/h3.js','/places.js?v=27','/style.css?v=27',
  '/outings.js?v=27','/outing-panel.js?v=27','/outings.css?v=27','/walk.css?v=27','/share-walk.js?v=27','/share-studio.js?v=27','/woof-story-cover.webp','/walk-replay.js?v=27',
  '/traced-outings.js?v=27','/footprint.js?v=27','/gps-session.js?v=27','/native-location.js?v=27','/data/outings/index.json?v=27',
  '/route-guide.js?v=27','/gpx.js?v=27','/gps-week.js?v=27','/field-challenges.js?v=27','/pilot.js?v=27',
  '/backup.js?v=27','/backup-photos.js?v=27','/walk-history.js?v=27','/favorites.js?v=27',
  '/adventure-ui.js?v=27','/adventures.js?v=27','/adventures.css?v=27','/rewards.js?v=27','/play-feedback.css?v=27',
  '/dogs-ui.js?v=27','/dog-friends.js?v=27','/dogs.css?v=27','/help-ui.js?v=27','/help.css?v=27',
  '/photos.css?v=27','/photo-store.js?v=27','/photo-ui.js?v=27','/icons/camera.svg',
  '/directory.css?v=27','/directory.js?v=27','/data/lieux-utiles-france.json?v=27',
  '/launch.css?v=27','/launch.js?v=27',
  '/experience.css?v=27','/feedback.js?v=27','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=27','/companion-map.js?v=27','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=27','/woof-512.png?v=27','/woof-run-780.webp','/woof-run-1380.webp','/walk-album-640.webp','/walk-album-1100.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=27','/fonts/Bricolage+Grotesque.woff2',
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
