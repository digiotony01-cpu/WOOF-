import {demoApi} from './demo.js';
const $ = selector => document.querySelector(selector);
const L = window.L;
const geneva = [46.2056, 6.1508];
const examples = [
  [46.2124,6.1584,'owned'],[46.2144,6.1595,'owned'],[46.2103,6.1573,'owned'],
  [46.2127,6.1551,'contested'],[46.2106,6.1537,'other'],[46.2085,6.1524,'other'],
  [46.2061,6.1617,'other'],[46.2082,6.1627,'other'],[46.2017,6.1373,'owned']
];
const landmarks = [
  [46.2172,6.1508,'Parc Mon Repos'],[46.2082,6.164,'Parc La Grange'],
  [46.2042,6.1601,'Jet d’eau'],[46.1987,6.1436,'Parc des Bastions']
];
const demoRoute = [
  [46.21625,6.1534],[46.21648,6.15367],[46.21665,6.15401],[46.21679,6.15435],
  [46.21702,6.15463],[46.21726,6.15482],[46.21755,6.15495],[46.2178,6.1551],
  [46.21806,6.15536],[46.21821,6.15568],[46.21833,6.15601],[46.21847,6.15632]
];
const pages={map:'Explorer',community:'Communauté',walk:'Promenade',sos:'SOS et entraide',dogs:'Mon chien',settings:'Paramètres'};
const icon = name => '<i data-icon="'+name+'" aria-hidden="true"></i>';
function icons(node=document) {
  for (const el of node.querySelectorAll('i[data-icon]:empty')) {
    const img=document.createElement('img');
    img.src='icons/'+el.dataset.icon+'.svg';
    img.alt='';
    el.append(img);
  }
}
const escape = value => String(value??'').replace(/[&<>"']/g, c=>({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[c]);
const id = () => crypto.randomUUID();
const fmt = (n, max=1) => new Intl.NumberFormat('fr-FR',{maximumFractionDigits:max}).format(n);
const date = n => new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short'}).format(n);
const timer = ms => Math.floor(ms/60_000)+':'+String(Math.floor(ms/1000)%60).padStart(2,'0');
const km = meters => fmt(meters/1000,2)+' km';

let me=null, page='map', layers={territories:true,landmarks:true}, draft=null, watch=null, last=null;
let tileError=false, noticeTimer, refreshVersion=0, highlighted, detailMap, markReplay, openingWalk;
const map=L.map('map',{zoomControl:false}).setView(geneva,14);
L.control.zoom({position:'topright'}).addTo(map);
const zones=L.layerGroup().addTo(map), poi=L.layerGroup().addTo(map), route=L.layerGroup().addTo(map);
function tiles(target) {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxZoom:19,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(target);
}
const base=tiles(map);
function setTheme(theme) {
  document.documentElement.dataset.theme=theme;
  localStorage.setItem('woof-theme',theme);
  mapStatus();
}
function mapStatus(){
  $('#map-status').textContent=tileError?'Fond indisponible':!me||me.demo?'Aperçu · données fictives':'Carte interactive';
}
base.on('tileerror',()=>{tileError=true;mapStatus();});
base.on('tileload',()=>{if(tileError){tileError=false;mapStatus();}});
setTheme(localStorage.getItem('woof-theme') || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
function drawLandmarks(){
  poi.clearLayers();
  if (!layers.landmarks) return;
  for (const [lat,lng,name] of landmarks) {
    L.circleMarker([lat,lng],{radius:7,color:'#fff',weight:2,fillColor:'#2d746d',fillOpacity:1}).bindTooltip(name)
      .bindPopup(name).addTo(poi);
  }
}
drawLandmarks();
function polygon(points,kind,label,cell) {
  const color={owned:'#3d7548',other:'#7650ba',contested:'#a85e1c'}[kind];
  L.polygon(points,{color,weight:2,fillOpacity:.28,dashArray:kind==='contested'?'4 3':null,className:cell&&cell===highlighted?'claim':''})
    .bindPopup(label).addTo(zones);
}
function sampleHex(lat,lng) {
  return Array.from({length:6},(_,i)=>{
    const angle=i*Math.PI/3;
    return [lat+Math.sin(angle)*.0011,lng+Math.cos(angle)*.0016];
  });
}
async function api(path,method='GET',data) {
  return demoApi(path,method,data);
}
async function territories() {
  const version=++refreshVersion;
  if (!layers.territories || (me&&!me.game)) {
    zones.clearLayers();
    $('#cell-count').textContent='0';
    return;
  }
  let records=[];
  if (me) {
    try {
      const b=map.getBounds();
      records=await api('territories?bounds='+[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()].join(','));
    } catch {
      if(version===refreshVersion) $('#map-status').textContent='Territoires indisponibles';
      return;
    }
  }
  if(version!==refreshVersion) return;
  zones.clearLayers();
  if (!me || me.demo) {
    for(const [lat,lng,kind] of examples) polygon(sampleHex(lat,lng),kind,'Zone fictive de présentation');
  }
  for (const record of records) {
    polygon(record.boundary,record.contested?'contested':record.mine?'owned':'other',
      (record.mine?'Votre zone':'Autre joueur')+(record.contested?' · Contestée':'')+' · '+record.score+' pts',record.cell);
  }
  $('#cell-count').textContent=records.filter(r=>r.mine).length;
}
map.on('moveend',territories);
setInterval(()=>{if(page==='map'&&me&&!document.hidden) territories();},12_000);

function notice(text) {
  clearTimeout(noticeTimer);
  $('#notice').textContent=text;
  noticeTimer=setTimeout(()=>$('#notice').textContent='',6500);
}
const action=(name,label,kind='outline',symbol='')=>'<button class="button '+kind+'" data-action="'+name+'">'+(symbol?icon(symbol):'')+label+'</button>';
function sync() {
  $('#account-label').textContent='Démo privée';
  $('#walk-count').textContent=me?.walks.length||0;
  $('#welcome-title').textContent=me?.demo?'Mode démonstration':me?'Votre espace privé':'Découvrir WOOF';
  $('#welcome-text').textContent=me?.demo?'Les parcours simulés sont enregistrés dans ce navigateur.':me?'Vos promenades sont visibles depuis votre compte.':'Essayez une promenade de démonstration à Genève.';
  $('#demo-button').textContent=me?'Voir les paramètres':'Essayer la démo';
  mapStatus();
  render();
  territories();
}
function nav(next) {
  page=next;
  render();
  window.scrollTo({top:0,behavior:'instant'});
}
function render() {
  for(const el of document.querySelectorAll('nav [data-page],.rail-settings')) {
    if(el.dataset.page===page) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
  }
  $('#crumb span').textContent=pages[page];
  $('#map-page').hidden=page!=='map';
  $('#detail-page').hidden=page==='map';
  if(detailMap){detailMap.remove();detailMap=null;}
  if(page==='map'){requestAnimationFrame(()=>map.invalidateSize());return;}
  const renderers={walk:walkPage,dogs:dogsPage,settings:settingsPage,
    community:()=>'<section class="panel"><h2>Le fil de la meute</h2><p class="muted">Le fil social, les rencontres et la messagerie sont prévus après le socle des promenades.</p></section>',
    sos:()=>'<section class="panel"><h2>Animaux perdus</h2><p class="muted">WOOF ne diffuse pas encore d’alertes. En France, utilisez le réseau Pet Alert. En Suisse, utilisez la Centrale suisse d’appels pour animaux.</p><div class="actions"><a class="button outline" href="https://www.petalert.fr/fr" target="_blank" rel="noopener">Pet Alert France</a><a class="button outline" href="https://www.stmz.ch/fr/" target="_blank" rel="noopener">Centrale suisse</a></div></section>'};
  $('#detail-page').innerHTML='<div class="detail-head"><h1>'+pages[page]+'<span>.</span></h1></div><div class="stack">'+renderers[page]()+'</div>';
  icons($('#detail-page'));
  tick();
}
function age(birth) {
  if(!birth) return '';
  const today=new Date().toISOString().slice(0,10);
  const years=Number(today.slice(0,4))-Number(birth.slice(0,4))-(today.slice(5)<birth.slice(5)?1:0);
  return years===0?'Moins d’un an':years+' an'+(years>1?'s':'');
}
function dogsPage() {
  if(!me) return guest('Ajoutez vos chiens pour choisir qui vous accompagne en promenade.');
  const dogs=me.dogs.map(d=>'<article class="panel"><div class="avatar '+d.avatar+'"><img src="icons/dog.svg" alt=""></div><h2>'+escape(d.name)+'</h2><p class="muted">'+escape([d.breed,age(d.birth)].filter(Boolean).join(' · ')||'Profil canin')+'</p></article>').join('');
  return '<div class="actions">'+action('dog-add','Ajouter un chien','primary','plus')+'</div>'+
    (dogs?'<div class="dog-grid">'+dogs+'</div>':'<div class="panel">Aucun chien enregistré.</div>');
}
function guest(message) {
  return '<section class="panel"><p>'+message+'</p><div class="actions">'+action('demo','Essayer la démo','primary')+'</div></section>';
}
function settingsPage() {
  return '<section class="panel"><h2>Apparence</h2><div class="actions">'+
    action('theme',document.documentElement.dataset.theme==='dark'?'Passer en mode clair':'Passer en mode sombre','outline','moon')+
    '</div></section>'+(me?'<section class="panel"><h2>Jeu et confidentialité</h2><p class="muted">'+
    (me.demo?'Compte de démonstration isolé.':'Les traces GPS restent privées. Le jeu partage des cellules approximatives et des scores, sans nom de chien ni heure de passage.')+
    '</p><div class="actions">'+action('game',me.game?'Désactiver le jeu territorial':'Activer le jeu territorial','outline','hexagon')+
    (!me.demo?action('zone',me.hasPrivateZone?'Modifier ma zone privée':'Définir ma zone privée','outline','shield'):'')+
    (me.hasPrivateZone?action('zone-clear','Effacer ma zone privée'):'')+'</div></section>'+
    '<section class="panel"><h2>Compte</h2><p class="muted">'+escape('Démo privée · stockage dans ce navigateur')+'</p><div class="actions">'+
    action('export','Exporter ma démo')+action('logout',me.demo?'Quitter et effacer la démo':'Se déconnecter')+
    action('delete','Supprimer le compte','outline danger')+'</div></section>':guest('Connectez-vous pour gérer votre compte et vos préférences de jeu.'));
}
function walkPage() {
  if(!me) return guest('Enregistrez votre parcours ou testez la promenade sans GPS.');
  const history=me.walks.map(w=>'<button class="button outline" data-action="history" data-id="'+w.id+'">'+
    escape(date(w.started))+' · '+escape(me.dogs.find(d=>d.id===w.dog)?.name||'Chien')+' · '+km(w.meters)+'</button>').join('');
  const controls=draft ? '<div class="recording"><div><strong id="clock"></strong><small>Durée</small></div><div><strong id="meters"></strong><small>Distance</small></div><div><strong id="fix-count"></strong><small>Points GPS</small></div></div>'+
    '<p class="muted inline-status" id="gps-status"></p><div class="actions">'+
    (draft.ended?action('finish','Réessayer la sauvegarde','primary'):
      (me.demo?action('demo-step','Avancer dans la démo','primary','footprints'):
        action('pause',draft.paused?'Reprendre':'Mettre en pause','outline','pause'))+
      (me.game&&!draft.paused?action('mark','Poser une empreinte','primary','hexagon'):'')+
      action('finish','Terminer et enregistrer','outline','square')+
      '<button class="button outline" data-page="map">Voir la carte</button>')+'</div>':
    me.dogs.length?'<p class="muted">'+(me.demo?'Parcours simulé à Genève.':'Localisation au premier plan, après votre accord.')+'</p><div class="actions"><label>Chien<select id="walk-dog">'+
      me.dogs.map(d=>'<option value="'+d.id+'">'+escape(d.name)+'</option>').join('')+'</select></label>'+action('start','Commencer','primary','footprints')+'</div>':
      '<p>Ajoutez un chien pour enregistrer votre première promenade.</p><button class="button primary" data-page="dogs">Mes chiens</button>';
  return '<section class="panel"><h2>'+(!draft?'Nouvelle promenade':draft.ended?'Sauvegarde en attente':'Promenade en cours')+'</h2>'+controls+'</section>'+
    '<section class="panel"><h2>Historique privé</h2><div class="history">'+(history||'<p class="muted">Vos sorties enregistrées apparaîtront ici.</p>')+'</div><div id="walk-detail" hidden></div></section>';
}
function modal(title,html) {
  const el=$('#dialog');
  el.innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+title+'</h2><button class="icon-button" aria-label="Fermer" data-action="close">'+icon('x')+'</button></div>'+html;
  icons(el);
  if(!el.open) el.showModal();
}
function auth(mode='login') {
  const create=mode==='register';
  modal(create?'Créer un compte':'Connexion','<form data-form="'+mode+'"><label>Adresse e-mail<input name="email" type="email" maxlength="254" autocomplete="email" required></label>'+
    '<label>Mot de passe<input name="password" type="password" minlength="12" maxlength="128" autocomplete="'+(create?'new-password':'current-password')+'" required></label>'+
    '<p class="muted">Au moins 12 caractères.</p><p class="form-error" role="alert"></p>'+
    '<button class="button primary">'+(create?'Créer mon compte':'Se connecter')+'</button></form><div class="actions" style="margin-top:10px">'+
    action(create?'login':'register',create?'J’ai déjà un compte':'Créer un compte')+'</div>');
}
function dogForm() {
  modal('Ajouter un chien','<form data-form="dog"><label>Prénom<input name="name" required maxlength="40"></label>'+
    '<label>Race ou croisement<input name="breed" maxlength="60"></label><label>Naissance<input name="birth" type="date" max="'+new Date().toISOString().slice(0,10)+'"></label>'+
    '<label>Avatar<select name="avatar"><option value="sun">Soleil</option><option value="moss">Mousse</option><option value="lilac">Lilas</option></select></label>'+
    '<p class="form-error" role="alert"></p><button class="button primary">Enregistrer le chien</button></form>');
}
const gpsError = error => ({1:'Localisation refusée. Autorisez-la dans le navigateur pour réessayer.',
  2:'Position indisponible. Essayez dans un endroit dégagé.',3:'Le GPS met trop de temps à répondre.'})[error.code]||'Localisation indisponible.';
const gpsOptions={enableHighAccuracy:true,timeout:12_000,maximumAge:0};
function oneFix() {
  if(!navigator.geolocation) return Promise.reject(new Error('Localisation disponible sur HTTPS ou localhost.'));
  return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,e=>reject(new Error(gpsError(e))),gpsOptions));
}
const fix = p => ({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,t:Math.round(p.timestamp)});
function center(p) {
  map.setView([p.lat,p.lng],16);
  $('#area').textContent=me?.demo?'Genève · Démonstration':'Votre position';
}
function drawRoute() {
  route.clearLayers();
  const groups=splitTrack(draft?.points||[]);
  for(const group of groups) L.polyline(group,{color:'#18766c',weight:5}).addTo(route);
  if(last) L.circleMarker([last.lat,last.lng],{radius:7,color:'#fff',fillColor:'#16766c',fillOpacity:1}).addTo(route);
}
function splitTrack(points) {
  const groups=[];
  for(const p of points) {
    if(!groups.length||p.gap) groups.push([]);
    groups.at(-1).push([p.lat,p.lng]);
  }
  return groups;
}
function meters(a,b) {
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  return 12_742_000*Math.asin(Math.sqrt(Math.min(1,h)));
}
function addPoint(p) {
  if(!draft||draft.paused||draft.ended||draft.points.length>=5000||p.t<draft.started) return;
  if(p.accuracy>50){draft.status='Précision GPS faible. En attente d’une meilleure position.';tick();return;}
  const prev=draft.points.at(-1);
  if(prev&&p.t<=prev.t) return;
  const gap=draft.gap || (prev&&p.t-prev.t>=120_000);
  if(prev&&!gap) {
    const delta=meters(prev,p);
    if(delta/((p.t-prev.t)/1000)>8){draft.status='Position incohérente, point ignoré.';tick();return;}
    if(delta<8){last=p;tick();return;}
    draft.meters+=delta;
  }
  last=p;
  if(!prev) center(p);
  draft.points.push({lat:p.lat,lng:p.lng,t:p.t,gap:!!gap});
  draft.gap=false;
  draft.status=me.demo?'GPS simulé · Genève':'GPS actif au premier plan';
  drawRoute();
  tick();
  if(draft.points.length>=5000) {
    stopWatch();
    draft.status='Limite de points atteinte. Enregistrez cette promenade.';
  }
}
function stopWatch() {
  if(watch!==null) navigator.geolocation.clearWatch(watch);
  watch=null;
}
function watchGPS() {
  if(!navigator.geolocation) {draft.status='GPS indisponible. Ouvrez WOOF sur HTTPS ou localhost.';return;}
  watch=navigator.geolocation.watchPosition(p=>addPoint(fix(p)),e=>{
    if(draft){draft.status=gpsError(e);tick();}
  },gpsOptions);
}
function demoStep() {
  const next=demoRoute[draft.demoIndex];
  if(!next){notice('Fin du parcours de démonstration. Vous pouvez enregistrer la sortie.');return;}
  draft.demoIndex++;
  addPoint({lat:next[0],lng:next[1],accuracy:10,t:draft.started+(draft.demoIndex-1)*10_000});
}
async function start() {
  if (draft) return;
  const dog=Number($('#walk-dog').value);
  if(openingWalk?.dog!==dog) openingWalk={id:id(),dog};
  const opening=openingWalk, account=me.email;
  await api('walks/start','POST',opening);
  if(draft||me?.email!==account||opening!==openingWalk) return;
  draft={...opening,started:Date.now(),points:[],meters:0,demoIndex:0,status:'Recherche du signal GPS…'};
  openingWalk=null;
  if(me.demo){draft.started-=demoRoute.length*10_000;demoStep();} else watchGPS();
  render();
}
function pause() {
  if(draft.paused) {
    draft.paused=false;
    draft.gap=true;
    draft.status='Recherche du signal GPS…';
    watchGPS();
  } else {
    draft.paused=true;
    draft.status='Promenade en pause';
    stopWatch();
  }
  render();
}
function tick() {
  if(!draft||page!=='walk'||!$('#clock')) return;
  $('#clock').textContent=me.demo?timer(Math.max(0,draft.demoIndex-1)*10_000):timer((draft.ended||Date.now())-draft.started);
  $('#meters').textContent=km(draft.meters);
  $('#fix-count').textContent=draft.points.length;
  $('#gps-status').textContent=draft.status||'';
}
setInterval(tick,1000);
async function finish() {
  stopWatch();
  draft.ended ||= me.demo?(draft.points.at(-1)?.t||draft.started):Date.now();
  try {
    me=await api('walks','POST',draft);
  } catch(error) {
    render();
    throw error;
  }
  draft=null;
  last=null;
  markReplay=null;
  drawRoute();
  sync();
  notice('Promenade enregistrée.');
}
async function mark() {
  if(!draft||draft.paused||draft.ended) throw new Error('Démarrez une promenade pour poser une empreinte.');
  const active=draft;
  if(!markReplay) markReplay={id:id(),dog:draft.dog,walk:draft.id,...(me.demo?last:fix(await oneFix()))};
  if(draft!==active||active.paused||active.ended){markReplay=null;return;}
  if(me.demo&&!last){markReplay=null;throw new Error('Avancez sur le parcours de démonstration.');}
  let result;
  try {result=await api('marks','POST',markReplay);}
  catch(error) {
    if(!error.message.startsWith('Connexion indisponible')) markReplay=null;
    throw error;
  }
  markReplay=null;
  highlighted=result.cell;
  await territories();
  notice({conquis:'Zone conquise ! +10 points d’influence',renforcé:'Zone renforcée.',contesté:'Empreinte ajoutée. La zone est contestée.'}[result.kind]);
}
async function showHistory(walkId) {
  const result=await api('walks/'+walkId);
  if(page!=='walk') return;
  if(detailMap) detailMap.remove();
  const box=$('#walk-detail');
  box.hidden=false;
  box.innerHTML='<h2 style="margin-top:16px">Parcours enregistré</h2><p class="muted">'+escape(date(result.started))+' · '+km(result.meters)+'</p>';
  if(!result.points.length){box.insertAdjacentHTML('beforeend','<p class="muted">Aucun point GPS enregistré.</p>');return;}
  box.insertAdjacentHTML('beforeend','<div class="detail-map" aria-label="Itinéraire privé"></div>');
  detailMap=L.map(box.querySelector('.detail-map'));
  tiles(detailMap);
  const lines=L.featureGroup().addTo(detailMap);
  for(const group of splitTrack(result.points)) {
    L.polyline(group,{color:'#18766c',weight:5}).addTo(lines);
    if(group.length===1) L.circleMarker(group[0],{radius:6}).addTo(lines);
  }
  detailMap.fitBounds(lines.getBounds(),{padding:[20,20],maxZoom:17});
}
async function newDemo() {
  if(me){nav('settings');return;}
  me=await api('auth/demo','POST');
  sync();
  nav('walk');
}
async function clearSession(remove) {
  if(draft&&!remove) throw new Error('Enregistrez la promenade en cours avant de quitter.');
  await api(remove?'me':'logout',remove?'DELETE':'POST');
  stopWatch();
  draft=null;
  last=null;
  me=null;
  openingWalk=null;
  markReplay=null;
  drawRoute();
  $('#dialog').close();
  map.setView(geneva,14);
  $('#area').textContent='Genève · Pays de Gex';
  sync();
  nav('map');
}
const handlers={
  account:()=>me?nav('settings'):newDemo(),
  close:()=>$('#dialog').close(),
  register:()=>auth('register'),
  login:()=>auth(),
  demo:newDemo,
  locate:()=>center({lat:geneva[0],lng:geneva[1]}),
  territories:button=>toggleLayer('territories',button,territories),
  landmarks:button=>toggleLayer('landmarks',button,drawLandmarks),
  'dog-add':dogForm, start,pause,'demo-step':demoStep,finish,mark,
  history:button=>showHistory(button.dataset.id),
  theme:()=>{setTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');render();},
  game:async()=>{
    if(me.game) {
      modal('Désactiver le jeu','<p>Cette action retire votre influence des territoires. Vos promenades restent accessibles.</p>'+action('game-off','Désactiver et retirer mon influence','primary'));
      return;
    }
    me=await api('settings','PATCH',{game:true});
    sync();
  },
  'game-off':async()=>{me=await api('settings','PATCH',{game:false});$('#dialog').close();sync();},
  zone:()=>modal('Définir la zone privée','<p>Les nouvelles empreintes sont bloquées dans un rayon de 650 m autour de cette position, mesuré au centre de la cellule. Les influences existantes dans ce périmètre sont retirées. Le centre est accessible depuis votre compte.</p>'+action('zone-save','Utiliser ma position actuelle','primary')),
  'zone-save':async()=>{
    const zone=fix(await oneFix());
    me=await api('settings','PATCH',{zone});
    $('#dialog').close();
    sync();
    notice('Zone privée enregistrée.');
  },
  'zone-clear':async()=>{me=await api('settings','PATCH',{zone:null});sync();},
  export:async()=>{
    const file=new Blob([JSON.stringify(await api('export'),null,2)],{type:'application/json'});
    const href=URL.createObjectURL(file), link=document.createElement('a');
    link.href=href;link.download='woof-demo.json';link.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
  },
  logout:()=>clearSession(false),
  delete:()=>modal('Supprimer le compte','<p>Cette action efface vos chiens, vos promenades et votre influence du navigateur.</p>'+action('delete-confirm','Supprimer définitivement','outline danger')),
  'delete-confirm':()=>clearSession(true)
};
function toggleLayer(layer,button,draw) {
  layers[layer]=!layers[layer];
  button.setAttribute('aria-pressed',layers[layer]);
  button.classList.toggle('selected',layers[layer]);
  return draw();
}
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-page],button[data-action]');
  if(!button||button.disabled) return;
  if(button.dataset.page){nav(button.dataset.page);return;}
  button.disabled=true;
  try {await handlers[button.dataset.action]?.(button);}
  catch(error){notice(error.message);}
  finally{button.disabled=false;}
});
document.addEventListener('submit',async event=>{
  const form=event.target;
  if(!form.dataset.form)return;
  event.preventDefault();
  const button=form.querySelector('button');
  button.disabled=true;
  const data=Object.fromEntries(new FormData(form));
  try {
    const mode=form.dataset.form;
    me=await api(mode==='dog'?'dogs':'auth/'+mode,'POST',data);
    $('#dialog').close();
    sync();
    if(mode==='register') nav('dogs');
  } catch(error) {form.querySelector('.form-error').textContent=error.message;}
  finally {button.disabled=false;}
});
window.addEventListener('beforeunload',event=>{
  if(draft){event.preventDefault();event.returnValue='';}
});
icons();
render();
territories();
api('me').then(profile=>{me=profile;sync();}).catch(error=>{
  if(error.message!=='Connexion requise.') notice(error.message);
});
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
