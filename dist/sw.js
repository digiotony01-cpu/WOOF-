const cacheName='woof-demo-shell-0.34.0';
const shell=[
  '/','/app.js?v=34','/demo.js?v=34','/vendor/h3.js','/places.js?v=34','/style.css?v=34',
  '/outings.js?v=34','/outing-panel.js?v=34','/outings.css?v=34','/walk.css?v=34','/share-walk.js?v=34','/share-studio.js?v=34',
  '/woof-story-cover.webp?v=34','/woof-feed-cover.webp?v=34','/walk-replay.js?v=34',
  '/traced-outings.js?v=34','/footprint.js?v=34','/gps-session.js?v=34','/native-location.js?v=34','/data/outings/index.json?v=34',
  '/route-guide.js?v=34','/gpx.js?v=34','/gps-week.js?v=34','/field-challenges.js?v=34','/pilot.js?v=34',
  '/walk-links.js?v=34','/walk-storage.js?v=34','/outing-details.js?v=34','/vendor/qrcode.js?v=34',
  '/live-friends.js?v=34','/live-crypto.js?v=34','/map-explore.js?v=34',
  '/backup.js?v=34','/backup-photos.js?v=34','/walk-history.js?v=34','/favorites.js?v=34',
  '/adventure-ui.js?v=34','/adventures.js?v=34','/adventures.css?v=34','/rewards.js?v=34','/play-feedback.css?v=34',
  '/dogs-ui.js?v=34','/dog-friends.js?v=34','/dogs.css?v=34','/help-ui.js?v=34','/help.css?v=34',
  '/photos.css?v=34','/photo-store.js?v=34','/photo-ui.js?v=34','/icons/camera.svg',
  '/directory.css?v=34','/directory.js?v=34','/data/lieux-utiles-france.json?v=34',
  '/launch.css?v=34','/launch.js?v=34',
  '/experience.css?v=34','/feedback.js?v=34','/sound-cues.js?v=34','/ambiance.mp3?v=34','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=34','/companion-map.js?v=34','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=34','/woof-512.png?v=34','/woof-run-780.webp?v=34','/woof-run-1380.webp?v=34',
  '/woof-run-mobile-480.webp?v=34','/woof-run-mobile-900.webp?v=34','/walk-album-640.webp?v=34','/walk-album-1100.webp?v=34',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=34','/fonts/Bricolage+Grotesque.woff2',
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
