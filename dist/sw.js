const cacheName='woof-demo-shell-0.32.0';
const shell=[
  '/','/app.js?v=32','/demo.js?v=32','/vendor/h3.js','/places.js?v=32','/style.css?v=32',
  '/outings.js?v=32','/outing-panel.js?v=32','/outings.css?v=32','/walk.css?v=32','/share-walk.js?v=32','/share-studio.js?v=32',
  '/woof-story-cover.webp?v=32','/woof-feed-cover.webp?v=32','/walk-replay.js?v=32',
  '/traced-outings.js?v=32','/footprint.js?v=32','/gps-session.js?v=32','/native-location.js?v=32','/data/outings/index.json?v=32',
  '/route-guide.js?v=32','/gpx.js?v=32','/gps-week.js?v=32','/field-challenges.js?v=32','/pilot.js?v=32',
  '/walk-links.js?v=32','/walk-storage.js?v=32','/outing-details.js?v=32','/vendor/qrcode.js?v=32',
  '/backup.js?v=32','/backup-photos.js?v=32','/walk-history.js?v=32','/favorites.js?v=32',
  '/adventure-ui.js?v=32','/adventures.js?v=32','/adventures.css?v=32','/rewards.js?v=32','/play-feedback.css?v=32',
  '/dogs-ui.js?v=32','/dog-friends.js?v=32','/dogs.css?v=32','/help-ui.js?v=32','/help.css?v=32',
  '/photos.css?v=32','/photo-store.js?v=32','/photo-ui.js?v=32','/icons/camera.svg',
  '/directory.css?v=32','/directory.js?v=32','/data/lieux-utiles-france.json?v=32',
  '/launch.css?v=32','/launch.js?v=32',
  '/experience.css?v=32','/feedback.js?v=32','/sound-cues.js?v=32','/ambiance.mp3?v=32','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=32','/companion-map.js?v=32','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=32','/woof-512.png?v=32','/woof-run-780.webp?v=32','/woof-run-1380.webp?v=32',
  '/woof-run-mobile-480.webp?v=32','/woof-run-mobile-900.webp?v=32','/walk-album-640.webp?v=32','/walk-album-1100.webp?v=32',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=32','/fonts/Bricolage+Grotesque.woff2',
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
