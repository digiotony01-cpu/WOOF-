const cacheName='woof-demo-shell-0.38.0';
const shell=[
  '/','/app.js?v=38','/demo.js?v=38','/vendor/h3.js','/places.js?v=38','/style.css?v=38',
  '/outings.js?v=38','/outing-panel.js?v=38','/outings.css?v=38','/walk.css?v=38','/share-walk.js?v=38','/share-studio.js?v=38',
  '/woof-story-cover.webp?v=38','/woof-feed-cover.webp?v=38','/walk-replay.js?v=38',
  '/traced-outings.js?v=38','/footprint.js?v=38','/gps-session.js?v=38','/native-location.js?v=38','/data/outings/index.json?v=38',
  '/route-guide.js?v=38','/gpx.js?v=38','/gps-week.js?v=38','/field-challenges.js?v=38','/pilot.js?v=38',
  '/walk-links.js?v=38','/walk-storage.js?v=38','/outing-details.js?v=38','/vendor/qrcode.js?v=38',
  '/live-friends.js?v=38','/live-crypto.js?v=38','/map-explore.js?v=38','/map-discovery.js?v=38',
  '/experiences-ui.js?v=38','/experience-data.js?v=38','/experience-cards.js?v=38','/sensory-map.js?v=38',
  '/relay-ui.js?v=38','/refuge-walks.js?v=38','/experiences.css?v=38',
  '/backup.js?v=38','/backup-photos.js?v=38','/walk-history.js?v=38','/favorites.js?v=38',
  '/adventure-ui.js?v=38','/adventures.js?v=38','/adventures.css?v=38','/rewards.js?v=38','/play-feedback.css?v=38',
  '/dogs-ui.js?v=38','/dog-friends.js?v=38','/dogs.css?v=38','/help-ui.js?v=38','/help.css?v=38',
  '/photos.css?v=38','/photo-store.js?v=38','/photo-ui.js?v=38','/photo-camera.js?v=38','/icons/camera.svg',
  '/directory.css?v=38','/directory.js?v=38','/data/lieux-utiles-france.json?v=38',
  '/launch.css?v=38','/launch.js?v=38',
  '/experience.css?v=38','/feedback.js?v=38','/sound-cues.js?v=38','/ambiance.mp3?v=38','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=38','/companion-map.js?v=38','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=38','/woof-512.png?v=38','/woof-run-780.webp?v=38','/woof-run-1380.webp?v=38',
  '/woof-run-mobile-480.webp?v=38','/woof-run-mobile-900.webp?v=38','/walk-album-640.webp?v=38','/walk-album-1100.webp?v=38',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=38','/fonts/Bricolage+Grotesque.woff2',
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
