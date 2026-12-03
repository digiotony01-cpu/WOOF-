const cacheName='woof-demo-shell-0.36.0';
const shell=[
  '/','/app.js?v=36','/demo.js?v=36','/vendor/h3.js','/places.js?v=36','/style.css?v=36',
  '/outings.js?v=36','/outing-panel.js?v=36','/outings.css?v=36','/walk.css?v=36','/share-walk.js?v=36','/share-studio.js?v=36',
  '/woof-story-cover.webp?v=36','/woof-feed-cover.webp?v=36','/walk-replay.js?v=36',
  '/traced-outings.js?v=36','/footprint.js?v=36','/gps-session.js?v=36','/native-location.js?v=36','/data/outings/index.json?v=36',
  '/route-guide.js?v=36','/gpx.js?v=36','/gps-week.js?v=36','/field-challenges.js?v=36','/pilot.js?v=36',
  '/walk-links.js?v=36','/walk-storage.js?v=36','/outing-details.js?v=36','/vendor/qrcode.js?v=36',
  '/live-friends.js?v=36','/live-crypto.js?v=36','/map-explore.js?v=36','/map-discovery.js?v=36',
  '/backup.js?v=36','/backup-photos.js?v=36','/walk-history.js?v=36','/favorites.js?v=36',
  '/adventure-ui.js?v=36','/adventures.js?v=36','/adventures.css?v=36','/rewards.js?v=36','/play-feedback.css?v=36',
  '/dogs-ui.js?v=36','/dog-friends.js?v=36','/dogs.css?v=36','/help-ui.js?v=36','/help.css?v=36',
  '/photos.css?v=36','/photo-store.js?v=36','/photo-ui.js?v=36','/icons/camera.svg',
  '/directory.css?v=36','/directory.js?v=36','/data/lieux-utiles-france.json?v=36',
  '/launch.css?v=36','/launch.js?v=36',
  '/experience.css?v=36','/feedback.js?v=36','/sound-cues.js?v=36','/ambiance.mp3?v=36','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=36','/companion-map.js?v=36','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=36','/woof-512.png?v=36','/woof-run-780.webp?v=36','/woof-run-1380.webp?v=36',
  '/woof-run-mobile-480.webp?v=36','/woof-run-mobile-900.webp?v=36','/walk-album-640.webp?v=36','/walk-album-1100.webp?v=36',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=36','/fonts/Bricolage+Grotesque.woff2',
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
