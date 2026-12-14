const cacheName='woof-demo-shell-0.95.0';
const shell=[
  '/menu-art/trophies.webp','/menu-art/challenges.webp','/menu-art/shop.webp','/menu-art/experiences.webp','/menu-art/map.webp','/menu-art/services.webp','/menu-art/buddies.webp','/menu-art/find.webp',
  "/woof-panorama.webp","/friend-network.js?v=72","/icons/woof-nose.svg",
  "/daily-adventures.js?v=67","/daily-adventures.js?v=80","/territory-map.js?v=62","/icons/brush.svg","/icons/share.svg","/challenge-art/waiting.webp","/challenge-art/ready.webp","/challenge-art/claimed.webp",
  '/dog-decor/highlands.webp','/dog-decor/dawn.webp','/dog-decor/forest.webp','/dog-decor/night.webp','/dog-decor/paws.webp','/dog-decor/stars.webp',
  '/dog-cosmetics.js?v=74','/walk-trophies.js?v=61','/trophies/distance.webp','/trophies/outing.webp','/trophies/rhythm.webp','/trophies/night.webp','/trophies/territory.webp','/trophies/friends.webp','/trophies/memories.webp',
  '/','/app.js?v=95','/walk-park-open.webp','/walk-forest.webp','/walk-coast.webp','/walk-snow.webp','/walk-city.webp','/models/moka.webp','/demo.js?v=93','/vendor/h3.js','/places.js?v=62','/style.css?v=94',
  '/outings.js?v=48','/outings.js?v=79','/outing-panel.js?v=48','/outings.css?v=79','/walk.css?v=95','/share-walk.js?v=75','/share-studio.js?v=75','/story-map.js?v=75',
  '/woof-story-cover.webp?v=48','/woof-feed-cover.webp?v=48','/walk-replay.js?v=48',
  '/traced-outings.js?v=48','/footprint.js?v=48','/gps-session.js?v=48','/gps-session.js?v=77','/gps-session.js?v=95','/native-location.js?v=48','/data/outings/index.json?v=48',
  '/route-guide.js?v=48','/route-guide.js?v=93','/gpx.js?v=48','/gps-week.js?v=48','/field-challenges.js?v=48','/pilot.js?v=48',
  '/walk-links.js?v=48','/walk-storage.js?v=93','/outing-details.js?v=48','/outing-details.js?v=79','/vendor/qrcode.js?v=48',
  '/live-friends.js?v=58','/live-crypto.js?v=48','/map-explore.js?v=93','/map-discovery.js?v=76',
  '/experiences-ui.js?v=48','/experience-data.js?v=48','/experience-cards.js?v=48','/sensory-map.js?v=48',
  '/relay-ui.js?v=48','/refuge-walks.js?v=48','/experiences.css?v=48',
  '/backup.js?v=74','/backup-photos.js?v=48','/walk-history.js?v=48','/favorites.js?v=48',
  '/adventure-ui.js?v=94','/adventures.js?v=48','/adventures.css?v=95','/rewards.js?v=74','/rewards.js?v=81','/play-feedback.css?v=48',
  '/dogs-ui.js?v=82','/dog-friends.js?v=74','/dogs.css?v=90','/help-ui.js?v=86','/sos-alerts.js?v=48','/help.css?v=90',
  '/support-ui.js?v=91','/support.css?v=91','/solidarity.js?v=91',
  '/photos.css?v=48','/photo-store.js?v=48','/photo-ui.js?v=65','/photo-camera.js?v=48','/icons/camera.svg',
  '/directory.css?v=78','/directory.js?v=78','/data/lieux-utiles-france.json?v=48',
  '/launch.css?v=90','/launch.js?v=83','/release-update.js?v=89','/mascot-welcome.js?v=69','/seasonal-panorama.js?v=73',
  '/experience.css?v=90','/feedback.js?v=48','/sound-cues.js?v=48','/ambiance.mp3?v=48','/icons/volume-2.svg','/icons/volume-x.svg',
  '/map.css?v=92','/companion-map.js?v=93','/map-motion.js?v=92','/map-motion.js?v=95','/map-scenery.js?v=92',
  '/walk-relief.js?v=93','/relief-companion.js?v=93','/explore-fullscreen.js?v=48','/icons/user-round.svg','/icons/dog.svg',
  '/icons/calendar-days.svg','/icons/timer.svg','/icons/sparkles.svg','/icons/lock-keyhole.svg','/icons/circle-check.svg',
  '/icons/dog-paw.svg','/icons/footprints.svg','/icons/compass.svg','/icons/paw-print.svg',
  '/icons/chevron-down.svg','/icons/heart-handshake.svg','/icons/hexagon.svg','/icons/locate-fixed.svg',
  '/icons/map-pin.svg','/icons/map.svg','/icons/moon.svg','/icons/pause.svg','/icons/plus.svg','/icons/route.svg',
  '/icons/search.svg','/icons/settings.svg','/icons/shield.svg','/icons/square.svg','/icons/trees.svg',
  '/icons/users-round.svg','/icons/x.svg','/icons/star.svg','/icons/star-filled.svg','/icons/pencil.svg',
  '/woof-192.png?v=48','/woof-512.png?v=48','/woof-run-780.webp?v=48','/woof-run-1380.webp?v=48',
  '/woof-run-mobile-480.webp?v=48','/woof-run-mobile-900.webp?v=48','/walk-album-640.webp?v=48','/walk-album-1100.webp?v=48',
  '/vendor/leaflet/leaflet.js',
  '/vendor/leaflet/leaflet.css','/manifest.webmanifest?v=48','/fonts/Bricolage+Grotesque.woff2',
  '/fonts/DM+Sans.woff2'
];
self.addEventListener('install',event=>event.waitUntil((async()=>{
  const cache=await caches.open(cacheName);
  // A transient failure on a font or illustration must not block a release.
  await Promise.allSettled(shell.map(path=>cache.add(new Request(new URL(path,self.location.origin),{cache:'reload'}))));
  await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(
  caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('woof-demo-shell-')&&key!==cacheName).map(key=>caches.delete(key))))
    .then(()=>self.clients.claim())
));
self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin) return;
  if(url.searchParams.has('woof-reload')&&request.mode!=='navigate') {
    event.respondWith(fetch(request,{cache:'reload'}));
    return;
  }
  if(request.mode==='navigate') {
    event.respondWith((async()=>{
      try {
        const response=await fetch(request,{cache:'no-store',signal:AbortSignal.timeout?.(6000)});
        if(response.ok||response.status<500) return response;
      } catch {}
      const cache=await caches.open(cacheName);
      return (await cache.match('/'))??new Response('WOOF est indisponible. Actualise cette page quand la connexion revient.',{status:503,headers:{'Content-Type':'text/plain; charset=utf-8'}});
    })());
  } else if(shell.includes(url.pathname+url.search)) {
    event.respondWith(caches.open(cacheName).then(cache=>cache.match(request)).catch(()=>undefined).then(entry=>entry||fetch(request)));
  } else if(/^\/data\/outings\/-?\d{1,2}_-?\d{1,2}\.json$/.test(url.pathname)||/^\/panoramas\/(?:summer-dry|autumn|winter|fireflies|lanterns|aurora)\.webp$/.test(url.pathname)||
    /^\/trophies\/badges\/[a-z0-9-]+\.webp$/.test(url.pathname)||url.pathname.startsWith('/dog-decor/')||url.pathname==='/dog-figure.js'||['/models/moka-companion.glb','/models/moka.webp','/walk-companion.js'].includes(url.pathname)||/^\/vendor\/(?:three|maplibre)\//.test(url.pathname)) {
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
