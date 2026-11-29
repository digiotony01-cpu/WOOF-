const cacheName='woof-demo-shell-0.1.0';
const shell=['/','/app.js','/demo.js','/vendor/h3.js','/style.css','/woof-192.png','/woof-512.png','/dog.jpg','/vendor/leaflet/leaflet.js','/vendor/leaflet/leaflet.css','/manifest.webmanifest'];
self.addEventListener('install',event=>event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(shell))));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('woof-shell-')&&key!==cacheName).map(key=>caches.delete(key))))));
self.addEventListener('fetch',event=>{
  const {request}=event;
  const url=new URL(request.url);
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/')) return;
  if(request.mode==='navigate') {
    event.respondWith(fetch(request).catch(()=>caches.match('/')));
    return;
  }
  if(shell.includes(url.pathname)) event.respondWith(caches.match(request).then(entry=>entry||fetch(request)));
});
