const cacheName='woof-demo-shell-0.28.0';
const shell=[
  '/','/app.js?v=28','/demo.js?v=28','/vendor/h3.js','/places.js?v=28','/style.css?v=28',
  '/outings.js?v=28','/outing-panel.js?v=28','/outings.css?v=28','/walk.css?v=28','/share-walk.js?v=28','/share-studio.js?v=28','/woof-story-cover.webp','/walk-replay.js?v=28',
  '/traced-outings.js?v=28','/footprint.js?v=28','/gps-session.js?v=28','/native-location.js?v=28','/data/outings/index.json?v=28',
  '/route-guide.js?v=28','/gpx.js?v=28','/gps-week.js?v=28','/field-challenges.js?v=28','/pilot.js?v=28',
  '/backup.js?v=28','/backup-photos.js?v=28','/walk-history.js?v=28','/favorites.js?v=28',
  '/adventure-ui.js?v=28','/adventures.js?v=28','/adventures.css?v=28','/rewards.js?v=28','/play-feedback.css?v=28',
  '/dogs-ui.js?v=28','/dog-friends.js?v=28','/dogs.css?v=28','/help-ui.js?v=28','/help.css?v=28',
  '/photos.css?v=28','/photo-store.js?v=28','/photo-ui.js?v=28','/icons/camera.svg',
  '/directory.css?v=28','/directory.js?v=28','/data/lieux-utiles-france.json?v=28',
  '/launch.css?v=28','/launch.js?v=28',
  '/experience.css?v=28','/feedback.js?v=28','/sound-cues.js?v=28','/ambiance.mp3?v=28','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=28','/companion-map.js?v=28','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=28','/woof-512.png?v=28','/woof-run-780.webp','/woof-run-1380.webp','/walk-album-640.webp','/walk-album-1100.webp','/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=28','/fonts/Bricolage+Grotesque.woff2',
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
