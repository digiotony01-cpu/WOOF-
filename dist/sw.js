const cacheName='woof-demo-shell-0.31.0';
const shell=[
  '/','/app.js?v=31','/demo.js?v=31','/vendor/h3.js','/places.js?v=31','/style.css?v=31',
  '/outings.js?v=31','/outing-panel.js?v=31','/outings.css?v=31','/walk.css?v=31','/share-walk.js?v=31','/share-studio.js?v=31',
  '/woof-story-cover.webp?v=31','/woof-feed-cover.webp?v=31','/walk-replay.js?v=31',
  '/traced-outings.js?v=31','/footprint.js?v=31','/gps-session.js?v=31','/native-location.js?v=31','/data/outings/index.json?v=31',
  '/route-guide.js?v=31','/gpx.js?v=31','/gps-week.js?v=31','/field-challenges.js?v=31','/pilot.js?v=31',
  '/walk-links.js?v=31','/walk-storage.js?v=31','/vendor/qrcode.js?v=31',
  '/backup.js?v=31','/backup-photos.js?v=31','/walk-history.js?v=31','/favorites.js?v=31',
  '/adventure-ui.js?v=31','/adventures.js?v=31','/adventures.css?v=31','/rewards.js?v=31','/play-feedback.css?v=31',
  '/dogs-ui.js?v=31','/dog-friends.js?v=31','/dogs.css?v=31','/help-ui.js?v=31','/help.css?v=31',
  '/photos.css?v=31','/photo-store.js?v=31','/photo-ui.js?v=31','/icons/camera.svg',
  '/directory.css?v=31','/directory.js?v=31','/data/lieux-utiles-france.json?v=31',
  '/launch.css?v=31','/launch.js?v=31',
  '/experience.css?v=31','/feedback.js?v=31','/sound-cues.js?v=31','/ambiance.mp3?v=31','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=31','/companion-map.js?v=31','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=31','/woof-512.png?v=31','/woof-run-780.webp?v=31','/woof-run-1380.webp?v=31',
  '/woof-run-mobile-480.webp?v=31','/woof-run-mobile-900.webp?v=31','/walk-album-640.webp?v=31','/walk-album-1100.webp?v=31',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=31','/fonts/Bricolage+Grotesque.woff2',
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
