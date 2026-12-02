const cacheName='woof-demo-shell-0.29.0';
const shell=[
  '/','/app.js?v=29','/demo.js?v=29','/vendor/h3.js','/places.js?v=29','/style.css?v=29',
  '/outings.js?v=29','/outing-panel.js?v=29','/outings.css?v=29','/walk.css?v=29','/share-walk.js?v=29','/share-studio.js?v=29',
  '/woof-story-cover.webp?v=29','/woof-feed-cover.webp?v=29','/walk-replay.js?v=29',
  '/traced-outings.js?v=29','/footprint.js?v=29','/gps-session.js?v=29','/native-location.js?v=29','/data/outings/index.json?v=29',
  '/route-guide.js?v=29','/gpx.js?v=29','/gps-week.js?v=29','/field-challenges.js?v=29','/pilot.js?v=29',
  '/backup.js?v=29','/backup-photos.js?v=29','/walk-history.js?v=29','/favorites.js?v=29',
  '/adventure-ui.js?v=29','/adventures.js?v=29','/adventures.css?v=29','/rewards.js?v=29','/play-feedback.css?v=29',
  '/dogs-ui.js?v=29','/dog-friends.js?v=29','/dogs.css?v=29','/help-ui.js?v=29','/help.css?v=29',
  '/photos.css?v=29','/photo-store.js?v=29','/photo-ui.js?v=29','/icons/camera.svg',
  '/directory.css?v=29','/directory.js?v=29','/data/lieux-utiles-france.json?v=29',
  '/launch.css?v=29','/launch.js?v=29',
  '/experience.css?v=29','/feedback.js?v=29','/sound-cues.js?v=29','/ambiance.mp3?v=29','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=29','/companion-map.js?v=29','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=29','/woof-512.png?v=29','/woof-run-780.webp?v=29','/woof-run-1380.webp?v=29',
  '/woof-run-mobile-480.webp?v=29','/woof-run-mobile-900.webp?v=29','/walk-album-640.webp?v=29','/walk-album-1100.webp?v=29',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=29','/fonts/Bricolage+Grotesque.woff2',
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
