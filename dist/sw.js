const cacheName='woof-demo-shell-0.44.0';
const shell=[
  '/','/app.js?v=44','/demo.js?v=43','/vendor/h3.js','/places.js?v=40','/style.css?v=40',
  '/outings.js?v=40','/outing-panel.js?v=40','/outings.css?v=40','/walk.css?v=43','/share-walk.js?v=40','/share-studio.js?v=40',
  '/woof-story-cover.webp?v=40','/woof-feed-cover.webp?v=40','/walk-replay.js?v=40',
  '/traced-outings.js?v=40','/footprint.js?v=40','/gps-session.js?v=40','/native-location.js?v=40','/data/outings/index.json?v=40',
  '/route-guide.js?v=40','/gpx.js?v=40','/gps-week.js?v=41','/field-challenges.js?v=40','/pilot.js?v=40',
  '/walk-links.js?v=40','/walk-storage.js?v=43','/outing-details.js?v=40','/vendor/qrcode.js?v=40',
  '/live-friends.js?v=40','/live-crypto.js?v=40','/map-explore.js?v=40','/map-discovery.js?v=40',
  '/experiences-ui.js?v=40','/experience-data.js?v=40','/experience-cards.js?v=40','/sensory-map.js?v=40',
  '/relay-ui.js?v=40','/refuge-walks.js?v=40','/experiences.css?v=40',
  '/backup.js?v=43','/backup-photos.js?v=40','/walk-history.js?v=41','/favorites.js?v=40',
  '/adventure-ui.js?v=41','/adventures.js?v=40','/adventures.css?v=40','/rewards.js?v=41','/play-feedback.css?v=40',
  '/dogs-ui.js?v=41','/dog-friends.js?v=40','/dogs.css?v=40','/help-ui.js?v=44','/sos-alerts.js?v=44','/help.css?v=44',
  '/photos.css?v=40','/photo-store.js?v=40','/photo-ui.js?v=40','/photo-camera.js?v=40','/icons/camera.svg',
  '/directory.css?v=40','/directory.js?v=40','/data/lieux-utiles-france.json?v=40',
  '/launch.css?v=40','/launch.js?v=40',
  '/experience.css?v=40','/feedback.js?v=40','/sound-cues.js?v=40','/ambiance.mp3?v=40','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=40','/companion-map.js?v=40','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=40','/woof-512.png?v=40','/woof-run-780.webp?v=40','/woof-run-1380.webp?v=40',
  '/woof-run-mobile-480.webp?v=40','/woof-run-mobile-900.webp?v=40','/walk-album-640.webp?v=40','/walk-album-1100.webp?v=40',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=40','/fonts/Bricolage+Grotesque.woff2',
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
