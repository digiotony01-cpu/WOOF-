const cacheName='woof-demo-shell-0.39.1';
const shell=[
  '/','/app.js?v=39','/demo.js?v=39','/vendor/h3.js','/places.js?v=39','/style.css?v=39',
  '/outings.js?v=39','/outing-panel.js?v=39','/outings.css?v=39','/walk.css?v=39','/share-walk.js?v=39','/share-studio.js?v=39',
  '/woof-story-cover.webp?v=39','/woof-feed-cover.webp?v=39','/walk-replay.js?v=39',
  '/traced-outings.js?v=39','/footprint.js?v=39','/gps-session.js?v=39','/native-location.js?v=39','/data/outings/index.json?v=39',
  '/route-guide.js?v=39','/gpx.js?v=39','/gps-week.js?v=39','/field-challenges.js?v=39','/pilot.js?v=39',
  '/walk-links.js?v=39','/walk-storage.js?v=39','/outing-details.js?v=39','/vendor/qrcode.js?v=39',
  '/live-friends.js?v=39','/live-crypto.js?v=39','/map-explore.js?v=39','/map-discovery.js?v=39',
  '/experiences-ui.js?v=39','/experience-data.js?v=39','/experience-cards.js?v=39','/sensory-map.js?v=39',
  '/relay-ui.js?v=39','/refuge-walks.js?v=39','/experiences.css?v=39',
  '/backup.js?v=39','/backup-photos.js?v=39','/walk-history.js?v=39','/favorites.js?v=39',
  '/adventure-ui.js?v=39','/adventures.js?v=39','/adventures.css?v=39','/rewards.js?v=39','/play-feedback.css?v=39',
  '/dogs-ui.js?v=39','/dog-friends.js?v=39','/dogs.css?v=39','/help-ui.js?v=39','/help.css?v=39',
  '/photos.css?v=39','/photo-store.js?v=39','/photo-ui.js?v=39','/photo-camera.js?v=39','/icons/camera.svg',
  '/directory.css?v=39','/directory.js?v=39','/data/lieux-utiles-france.json?v=39',
  '/launch.css?v=39','/launch.js?v=39',
  '/experience.css?v=39','/feedback.js?v=39','/sound-cues.js?v=39','/ambiance.mp3?v=39','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=39','/companion-map.js?v=39','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=39','/woof-512.png?v=39','/woof-run-780.webp?v=39','/woof-run-1380.webp?v=39',
  '/woof-run-mobile-480.webp?v=39','/woof-run-mobile-900.webp?v=39','/walk-album-640.webp?v=39','/walk-album-1100.webp?v=39',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=39','/fonts/Bricolage+Grotesque.woff2',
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
