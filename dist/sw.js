const cacheName='woof-demo-shell-0.46.0';
const shell=[
  '/','/app.js?v=46','/demo.js?v=46','/vendor/h3.js','/places.js?v=46','/style.css?v=46',
  '/outings.js?v=46','/outing-panel.js?v=46','/outings.css?v=46','/walk.css?v=46','/share-walk.js?v=46','/share-studio.js?v=46',
  '/woof-story-cover.webp?v=46','/woof-feed-cover.webp?v=46','/walk-replay.js?v=46',
  '/traced-outings.js?v=46','/footprint.js?v=46','/gps-session.js?v=46','/native-location.js?v=46','/data/outings/index.json?v=46',
  '/route-guide.js?v=46','/gpx.js?v=46','/gps-week.js?v=46','/field-challenges.js?v=46','/pilot.js?v=46',
  '/walk-links.js?v=46','/walk-storage.js?v=46','/outing-details.js?v=46','/vendor/qrcode.js?v=46',
  '/live-friends.js?v=46','/live-crypto.js?v=46','/map-explore.js?v=46','/map-discovery.js?v=46',
  '/experiences-ui.js?v=46','/experience-data.js?v=46','/experience-cards.js?v=46','/sensory-map.js?v=46',
  '/relay-ui.js?v=46','/refuge-walks.js?v=46','/experiences.css?v=46',
  '/backup.js?v=46','/backup-photos.js?v=46','/walk-history.js?v=46','/favorites.js?v=46',
  '/adventure-ui.js?v=46','/adventures.js?v=46','/adventures.css?v=46','/rewards.js?v=46','/play-feedback.css?v=46',
  '/dogs-ui.js?v=46','/dog-friends.js?v=46','/dogs.css?v=46','/help-ui.js?v=46','/sos-alerts.js?v=46','/help.css?v=46',
  '/photos.css?v=46','/photo-store.js?v=46','/photo-ui.js?v=46','/photo-camera.js?v=46','/icons/camera.svg',
  '/directory.css?v=46','/directory.js?v=46','/data/lieux-utiles-france.json?v=46',
  '/launch.css?v=46','/launch.js?v=46',
  '/experience.css?v=46','/feedback.js?v=46','/sound-cues.js?v=46','/ambiance.mp3?v=46','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=46','/companion-map.js?v=46','/map-motion.js?v=46','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=46','/woof-512.png?v=46','/woof-run-780.webp?v=46','/woof-run-1380.webp?v=46',
  '/woof-run-mobile-480.webp?v=46','/woof-run-mobile-900.webp?v=46','/walk-album-640.webp?v=46','/walk-album-1100.webp?v=46',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=46','/fonts/Bricolage+Grotesque.woff2',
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
  } else if(/^\/data\/outings\/-?\d{1,2}_-?\d{1,2}\.json$/.test(url.pathname)||
    url.pathname==='/dog-figure.js'||url.pathname.startsWith('/vendor/three/')) {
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
