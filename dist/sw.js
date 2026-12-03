const cacheName='woof-demo-shell-0.35.0';
const shell=[
  '/','/app.js?v=35','/demo.js?v=35','/vendor/h3.js','/places.js?v=35','/style.css?v=35',
  '/outings.js?v=35','/outing-panel.js?v=35','/outings.css?v=35','/walk.css?v=35','/share-walk.js?v=35','/share-studio.js?v=35',
  '/woof-story-cover.webp?v=35','/woof-feed-cover.webp?v=35','/walk-replay.js?v=35',
  '/traced-outings.js?v=35','/footprint.js?v=35','/gps-session.js?v=35','/native-location.js?v=35','/data/outings/index.json?v=35',
  '/route-guide.js?v=35','/gpx.js?v=35','/gps-week.js?v=35','/field-challenges.js?v=35','/pilot.js?v=35',
  '/walk-links.js?v=35','/walk-storage.js?v=35','/outing-details.js?v=35','/vendor/qrcode.js?v=35',
  '/live-friends.js?v=35','/live-crypto.js?v=35','/map-explore.js?v=35',
  '/backup.js?v=35','/backup-photos.js?v=35','/walk-history.js?v=35','/favorites.js?v=35',
  '/adventure-ui.js?v=35','/adventures.js?v=35','/adventures.css?v=35','/rewards.js?v=35','/play-feedback.css?v=35',
  '/dogs-ui.js?v=35','/dog-friends.js?v=35','/dogs.css?v=35','/help-ui.js?v=35','/help.css?v=35',
  '/photos.css?v=35','/photo-store.js?v=35','/photo-ui.js?v=35','/icons/camera.svg',
  '/directory.css?v=35','/directory.js?v=35','/data/lieux-utiles-france.json?v=35',
  '/launch.css?v=35','/launch.js?v=35',
  '/experience.css?v=35','/feedback.js?v=35','/sound-cues.js?v=35','/ambiance.mp3?v=35','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=35','/companion-map.js?v=35','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=35','/woof-512.png?v=35','/woof-run-780.webp?v=35','/woof-run-1380.webp?v=35',
  '/woof-run-mobile-480.webp?v=35','/woof-run-mobile-900.webp?v=35','/walk-album-640.webp?v=35','/walk-album-1100.webp?v=35',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=35','/fonts/Bricolage+Grotesque.woff2',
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
