const cacheName='woof-demo-shell-0.37.0';
const shell=[
  '/','/app.js?v=37','/demo.js?v=37','/vendor/h3.js','/places.js?v=37','/style.css?v=37',
  '/outings.js?v=37','/outing-panel.js?v=37','/outings.css?v=37','/walk.css?v=37','/share-walk.js?v=37','/share-studio.js?v=37',
  '/woof-story-cover.webp?v=37','/woof-feed-cover.webp?v=37','/walk-replay.js?v=37',
  '/traced-outings.js?v=37','/footprint.js?v=37','/gps-session.js?v=37','/native-location.js?v=37','/data/outings/index.json?v=37',
  '/route-guide.js?v=37','/gpx.js?v=37','/gps-week.js?v=37','/field-challenges.js?v=37','/pilot.js?v=37',
  '/walk-links.js?v=37','/walk-storage.js?v=37','/outing-details.js?v=37','/vendor/qrcode.js?v=37',
  '/live-friends.js?v=37','/live-crypto.js?v=37','/map-explore.js?v=37','/map-discovery.js?v=37',
  '/experiences-ui.js?v=37','/experience-data.js?v=37','/experience-cards.js?v=37','/sensory-map.js?v=37',
  '/relay-ui.js?v=37','/refuge-walks.js?v=37','/experiences.css?v=37',
  '/backup.js?v=37','/backup-photos.js?v=37','/walk-history.js?v=37','/favorites.js?v=37',
  '/adventure-ui.js?v=37','/adventures.js?v=37','/adventures.css?v=37','/rewards.js?v=37','/play-feedback.css?v=37',
  '/dogs-ui.js?v=37','/dog-friends.js?v=37','/dogs.css?v=37','/help-ui.js?v=37','/help.css?v=37',
  '/photos.css?v=37','/photo-store.js?v=37','/photo-ui.js?v=37','/icons/camera.svg',
  '/directory.css?v=37','/directory.js?v=37','/data/lieux-utiles-france.json?v=37',
  '/launch.css?v=37','/launch.js?v=37',
  '/experience.css?v=37','/feedback.js?v=37','/sound-cues.js?v=37','/ambiance.mp3?v=37','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=37','/companion-map.js?v=37','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=37','/woof-512.png?v=37','/woof-run-780.webp?v=37','/woof-run-1380.webp?v=37',
  '/woof-run-mobile-480.webp?v=37','/woof-run-mobile-900.webp?v=37','/walk-album-640.webp?v=37','/walk-album-1100.webp?v=37',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=37','/fonts/Bricolage+Grotesque.woff2',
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
