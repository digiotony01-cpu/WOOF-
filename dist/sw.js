const cacheName='woof-demo-shell-0.33.0';
const shell=[
  '/','/app.js?v=33','/demo.js?v=33','/vendor/h3.js','/places.js?v=33','/style.css?v=33',
  '/outings.js?v=33','/outing-panel.js?v=33','/outings.css?v=33','/walk.css?v=33','/share-walk.js?v=33','/share-studio.js?v=33',
  '/woof-story-cover.webp?v=33','/woof-feed-cover.webp?v=33','/walk-replay.js?v=33',
  '/traced-outings.js?v=33','/footprint.js?v=33','/gps-session.js?v=33','/native-location.js?v=33','/data/outings/index.json?v=33',
  '/route-guide.js?v=33','/gpx.js?v=33','/gps-week.js?v=33','/field-challenges.js?v=33','/pilot.js?v=33',
  '/walk-links.js?v=33','/walk-storage.js?v=33','/outing-details.js?v=33','/vendor/qrcode.js?v=33',
  '/live-friends.js?v=33','/live-crypto.js?v=33',
  '/backup.js?v=33','/backup-photos.js?v=33','/walk-history.js?v=33','/favorites.js?v=33',
  '/adventure-ui.js?v=33','/adventures.js?v=33','/adventures.css?v=33','/rewards.js?v=33','/play-feedback.css?v=33',
  '/dogs-ui.js?v=33','/dog-friends.js?v=33','/dogs.css?v=33','/help-ui.js?v=33','/help.css?v=33',
  '/photos.css?v=33','/photo-store.js?v=33','/photo-ui.js?v=33','/icons/camera.svg',
  '/directory.css?v=33','/directory.js?v=33','/data/lieux-utiles-france.json?v=33',
  '/launch.css?v=33','/launch.js?v=33',
  '/experience.css?v=33','/feedback.js?v=33','/sound-cues.js?v=33','/ambiance.mp3?v=33','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=33','/companion-map.js?v=33','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=33','/woof-512.png?v=33','/woof-run-780.webp?v=33','/woof-run-1380.webp?v=33',
  '/woof-run-mobile-480.webp?v=33','/woof-run-mobile-900.webp?v=33','/walk-album-640.webp?v=33','/walk-album-1100.webp?v=33',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=33','/fonts/Bricolage+Grotesque.woff2',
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
