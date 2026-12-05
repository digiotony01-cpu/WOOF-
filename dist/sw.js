const cacheName='woof-demo-shell-0.45.0';
const shell=[
  '/','/app.js?v=45','/demo.js?v=45','/vendor/h3.js','/places.js?v=45','/style.css?v=45',
  '/outings.js?v=45','/outing-panel.js?v=45','/outings.css?v=45','/walk.css?v=45','/share-walk.js?v=45','/share-studio.js?v=45',
  '/woof-story-cover.webp?v=45','/woof-feed-cover.webp?v=45','/walk-replay.js?v=45',
  '/traced-outings.js?v=45','/footprint.js?v=45','/gps-session.js?v=45','/native-location.js?v=45','/data/outings/index.json?v=45',
  '/route-guide.js?v=45','/gpx.js?v=45','/gps-week.js?v=45','/field-challenges.js?v=45','/pilot.js?v=45',
  '/walk-links.js?v=45','/walk-storage.js?v=45','/outing-details.js?v=45','/vendor/qrcode.js?v=45',
  '/live-friends.js?v=45','/live-crypto.js?v=45','/map-explore.js?v=45','/map-discovery.js?v=45',
  '/experiences-ui.js?v=45','/experience-data.js?v=45','/experience-cards.js?v=45','/sensory-map.js?v=45',
  '/relay-ui.js?v=45','/refuge-walks.js?v=45','/experiences.css?v=45',
  '/backup.js?v=45','/backup-photos.js?v=45','/walk-history.js?v=45','/favorites.js?v=45',
  '/adventure-ui.js?v=45','/adventures.js?v=45','/adventures.css?v=45','/rewards.js?v=45','/play-feedback.css?v=45',
  '/dogs-ui.js?v=45','/dog-friends.js?v=45','/dogs.css?v=45','/help-ui.js?v=45','/sos-alerts.js?v=45','/help.css?v=45',
  '/photos.css?v=45','/photo-store.js?v=45','/photo-ui.js?v=45','/photo-camera.js?v=45','/icons/camera.svg',
  '/directory.css?v=45','/directory.js?v=45','/data/lieux-utiles-france.json?v=45',
  '/launch.css?v=45','/launch.js?v=45',
  '/experience.css?v=45','/feedback.js?v=45','/sound-cues.js?v=45','/ambiance.mp3?v=45','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=45','/companion-map.js?v=45','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=45','/woof-512.png?v=45','/woof-run-780.webp?v=45','/woof-run-1380.webp?v=45',
  '/woof-run-mobile-480.webp?v=45','/woof-run-mobile-900.webp?v=45','/walk-album-640.webp?v=45','/walk-album-1100.webp?v=45',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=45','/fonts/Bricolage+Grotesque.woff2',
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

self.addEventListener('push',event=>{
  event.waitUntil((async()=>{
    let alert;
    try {
      const data=event.data?.json();
      if(/^[a-f0-9]{32}$/.test(data?.id)&&typeof data.name==='string'&&typeof data.place==='string') alert=data;
    } catch {}
    await self.registration.showNotification(alert?alert.name+' est recherché':'Alerte SOS WOOF',{
      body:alert?'Dernier lieu signalé · '+alert.place:'Ouvre WOOF pour consulter les alertes de ton secteur.',
      icon:'/woof-192.png',tag:'woof-sos',data:{path:alert?'/#sos='+alert.id:'/#sos'},
    });
  })());
});
self.addEventListener('notificationclick',event=>{
  if(event.notification.tag!=='woof-sos') return;
  event.notification.close();
  event.waitUntil((async()=>{
    const url=new URL(event.notification.data?.path??'/#sos',self.location.origin);
    const clients=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const client=clients.find(item=>item.url.startsWith(self.location.origin+'/'));
    if(client) {await client.navigate(url.href);await client.focus();}
    else await self.clients.openWindow(url.href);
  })());
});
