import {cityPresets, cityLandmarks, mountCitySearch} from './places.js?v=4';
import {mountOutingPanel} from './outing-panel.js?v=4';
import {walkShareText, shareWalk} from './share-walk.js?v=4';
import {getAdventureProgress} from './adventures.js?v=4';
import {renderAdventurePage, renderAdventureDetail, updateAdventureCard} from './adventure-ui.js?v=4';
const hosted = document.documentElement.dataset.mode === 'hosted';
const demoApi = hosted ? (await import('./demo.js?v=4')).demoApi : null;
const $ = selector => document.querySelector(selector);
const L = window.L;
const defaultCity = cityPresets[0];
const walkCities = cityPresets.filter(city=>city.samplePath?.length>1);
const routeCity = id => walkCities.find(city=>city.id===id) || walkCities[0];
const examples = [
  [46.2124,6.1584,'owned'],[46.2144,6.1595,'owned'],[46.2103,6.1573,'owned'],
  [46.2127,6.1551,'contested'],[46.2106,6.1537,'other'],[46.2085,6.1524,'other'],
  [46.2061,6.1617,'other'],[46.2082,6.1627,'other'],[46.2017,6.1373,'owned']
];
const pages={map:'Explorer',adventures:'Aventures',community:'Communauté',walk:'Promenade',sos:'SOS et entraide',dogs:'Mon chien',settings:'Paramètres'};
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
const timer = ms => Math.floor(Math.max(0,ms)/60_000)+':'+String(Math.floor(Math.max(0,ms)/1000)%60).padStart(2,'0');
const km = meters => fmt(meters/1000,2)+' km';

function pageFromHash() {
  const route=location.hash.slice(1);
  return Object.hasOwn(pages,route)?route:'map';
}

let me=null, page=pageFromHash(), layers={territories:true,landmarks:true}, draft=null, watch=null, last=null;
let tileError=false, noticeTimer, refreshVersion=0, detailMap, activeMap, activeLayer, markReplay, openingWalk;
let selectedCity=defaultCity;
let localOutingOrigin=null;
let selectedRoute=routeCity(localStorage.getItem('woof-walk-city')).id;
let selectedDog=null, savingWalk=false, currentRecap=null, lastCelebratedMark=null;
const map=L.map('map',{zoomControl:false}).setView([defaultCity.lat,defaultCity.lng],defaultCity.zoom);
const cityDialog=$('#city-dialog');
const citySearch=cityDialog ? mountCitySearch(cityDialog,{onSelect:selectCity}) : null;
L.control.zoom({position:'topright'}).addTo(map);
const zones=L.layerGroup().addTo(map), poi=L.layerGroup().addTo(map), route=L.layerGroup().addTo(map);
const outingMarkers=L.layerGroup().addTo(map);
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
  const count=cityLandmarks[selectedCity.id]?.length||0;
  const detail=layers.landmarks?(count?count+' repères sélectionnés':'Aucun repère WOOF dans cette commune'):'';
  const mode=(!me||me.demo)?'Zones de démonstration':'Carte interactive';
  $('#map-status').textContent=tileError?'Fond de carte indisponible':[mode,detail].filter(Boolean).join(' · ');
}
base.on('tileerror',()=>{tileError=true;mapStatus();});
base.on('tileload',()=>{if(tileError){tileError=false;mapStatus();}});
setTheme(localStorage.getItem('woof-theme') || (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
function drawLandmarks(){
  poi.clearLayers();
  if (!layers.landmarks) return;
  for (const [lat,lng,name] of cityLandmarks[selectedCity.id]||[]) {
    L.circleMarker([lat,lng],{radius:7,color:'#fff',weight:2,fillColor:'#9b4a83',fillOpacity:1}).bindTooltip(name)
      .bindPopup(name).addTo(poi);
  }
}
drawLandmarks();
function polygon(points,kind,label) {
  const color={owned:'#663ac4',other:'#247e8c',contested:'#c15323'}[kind];
  L.polygon(points,{color,weight:2.4,fillOpacity:.33,dashArray:kind==='contested'?'4 3':null})
    .bindPopup(label).addTo(zones);
}
function sampleHex(lat,lng) {
  return Array.from({length:6},(_,i)=>{
    const angle=i*Math.PI/3;
    return [lat+Math.sin(angle)*.0011,lng+Math.cos(angle)*.0016];
  });
}
async function api(path,method='GET',data) {
  if (hosted) return demoApi(path,method,data);
  let response;
  try {
    response=await fetch('api/'+path,{method,
      headers:method==='GET'?{}:{'Content-Type':'application/json'},
      body:method==='GET'?undefined:JSON.stringify(data??{})});
  } catch {throw new Error('Connexion indisponible. Réessayez quand le réseau revient.');}
  const json=await response.json().catch(()=>({}));
  if(!response.ok) throw new Error(json.error||'Service momentanément indisponible.');
  return json;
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
  if ((!me || me.demo)&&selectedCity.id===defaultCity.id) {
    for(const [lat,lng,kind] of examples) polygon(sampleHex(lat,lng),kind,'Zone fictive de présentation');
  }
  for (const record of records) {
    polygon(record.boundary,record.contested?'contested':record.mine?'owned':'other',
      (record.mine?'Votre zone':'Autre joueur')+(record.contested?' · Contestée':'')+' · '+record.score+' pts');
  }
  $('#cell-count').textContent=records.filter(r=>r.mine).length;
}
map.on('moveend',territories);
setInterval(()=>{if(page==='map'&&me&&!document.hidden) territories();},12_000);

function notice(text,feedback) {
  clearTimeout(noticeTimer);
  const container=$('#notice');
  container.classList.toggle('play-feedback',Boolean(feedback));
  if(feedback) {
    container.dataset.tone=feedback.tone;
    const glyph=document.createElement('span');
    glyph.className='play-feedback-icon';
    glyph.innerHTML=icon(feedback.icon||'hexagon');
    icons(glyph);
    const message=document.createElement('span');
    const title=document.createElement('strong');
    title.textContent=text;
    const detail=document.createElement('small');
    detail.textContent=feedback.detail;
    message.append(title,detail);
    container.replaceChildren(glyph,message);
  } else {
    container.textContent=text;
  }
  noticeTimer=setTimeout(()=>container.replaceChildren(),6500);
}
const action=(name,label,kind='outline',symbol='')=>'<button class="button '+kind+'" data-action="'+name+'">'+(symbol?icon(symbol):'')+label+'</button>';
function sync() {
  $('#account-label').textContent=hosted?'Démo privée':me?.demo?'Démo':me?'Mon compte':'Connexion';
  $('#walk-count').textContent=me?.adventureStats?.walkCount??me?.walks.length??0;
  $('#welcome-title').textContent=me?.demo?'Votre démo':me?'Votre espace privé':'Découvrir WOOF';
  $('#welcome-text').textContent=me?.demo?(hosted?'Vos sorties de démonstration sont enregistrées dans ce navigateur.':'Vos sorties de démonstration restent isolées des comptes réels.'):me?'Vos promenades et leurs tracés restent privés.':'Explorez la carte et essayez une promenade simulée.';
  $('#demo-button').textContent=me?'Voir mes promenades':'Essayer la démo';
  mapStatus();
  render();
  territories();
}
function nav(next,updateUrl=true) {
  if(updateUrl&&next!==page) history.pushState(null,'',next==='map'?location.pathname+location.search:'#'+next);
  page=next;
  render();
  window.scrollTo({top:0,behavior:'instant'});
  const title=$(page==='map'?'#map-page h1':'#detail-page h1');
  if(title) {
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
}
function updateAdventureTeaser() {
  updateAdventureCard(getAdventureProgress(me));
}
function render() {
  updateAdventureTeaser();
  for(const el of document.querySelectorAll('nav [data-page],.rail-settings')) {
    if(el.dataset.page===page) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
  }
  $('#crumb span').textContent=pages[page];
  $('#map-page').hidden=page!=='map';
  $('#detail-page').hidden=page==='map';
  document.body.toggleAttribute('data-walk-active',page==='walk'&&!!draft);
  currentRecap=null;
  if(detailMap){detailMap.remove();detailMap=null;}
  if(activeMap){activeMap.remove();activeMap=null;activeLayer=null;}
  updateActiveWalk();
  if(page==='map'){requestAnimationFrame(()=>map.invalidateSize());return;}
  const renderers={walk:walkPage,dogs:dogsPage,settings:settingsPage,
    adventures:()=>renderAdventurePage(getAdventureProgress(me)),
    community:()=>'<section class="panel"><h2>Le fil de la meute</h2><p class="muted">Le fil social, les rencontres et la messagerie sont prévus après le socle des promenades.</p></section>',
    sos:()=>'<section class="panel"><h2>Animaux perdus</h2><p class="muted">WOOF ne diffuse pas encore d’alertes. En France, utilisez le réseau Pet Alert. En Suisse, utilisez la Centrale suisse d’appels pour animaux.</p><div class="actions"><a class="button outline" href="https://www.petalert.fr/fr" target="_blank" rel="noopener">Pet Alert France</a><a class="button outline" href="https://www.stmz.ch/fr/" target="_blank" rel="noopener">Centrale suisse</a></div></section>'};
  $('#detail-page').innerHTML='<div class="detail-head"><h1>'+pages[page]+'<span>.</span></h1></div><div class="stack">'+renderers[page]()+'</div>';
  icons($('#detail-page'));
  mountWalkMap();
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
  return '<section class="panel"><p>'+message+'</p><div class="actions">'+(hosted?'':action('account','Connexion','outline'))+action('demo','Essayer la démo','primary')+'</div></section>';
}
function settingsPage() {
  return '<section class="panel"><h2>Apparence</h2><div class="actions">'+
    action('theme',document.documentElement.dataset.theme==='dark'?'Passer en mode clair':'Passer en mode sombre','outline','moon')+
    '</div></section>'+(me?'<section class="panel"><h2>Jeu et confidentialité</h2><p class="muted">'+
    (me.demo?'Compte de démonstration isolé.':'Les traces GPS restent privées. Le jeu partage des cellules approximatives et des scores, sans nom de chien ni heure de passage.')+
    '</p><div class="actions">'+action('game',me.game?'Désactiver le jeu territorial':'Activer le jeu territorial','outline','hexagon')+
    (!me.demo?action('zone',me.hasPrivateZone?'Modifier ma zone privée':'Définir ma zone privée','outline','shield'):'')+
    (me.hasPrivateZone?action('zone-clear','Effacer ma zone privée'):'')+'</div></section>'+
    '<section class="panel"><h2>Compte</h2><p class="muted">'+escape(hosted?'Démo privée · stockage dans ce navigateur':me.demo?'Compte de démonstration':me.email)+'</p><div class="actions">'+
    (hosted?action('export','Exporter ma démo'):'<a class="button outline" href="api/export">Exporter mes données</a>')+
    (!hosted&&!me.demo?action('logout','Se déconnecter'):'')+
    action('delete',me.demo?'Effacer ma démo':'Supprimer le compte','outline danger')+'</div></section>':guest(hosted?'Lancez la démo pour gérer vos données et vos préférences de jeu.':'Connectez-vous pour gérer votre compte et vos préférences de jeu.'));
}
function walkDock() {
  const canAdvance=me.demo&&!draft.paused&&draft.demoIndex<routeCity(draft.city).samplePath.length;
  const controls=draft.ended
    ? '<div class="walk-dock-actions">'+(savingWalk?'<button class="button primary" type="button" disabled>Enregistrement…</button>':action('finish','Réessayer la sauvegarde','primary'))+'</div>'
    : (canAdvance?action('demo-step','Avancer sur le parcours','primary walk-dock-main','footprints'):'')+
      '<div class="walk-dock-actions">'+
      action('pause',draft.paused?'Reprendre':'Pause',draft.paused?'primary':'outline','pause')+
      (me.game&&!draft.paused?'<button class="button '+(me.demo?'outline':'primary')+'" data-action="mark" aria-label="Poser une empreinte">'+icon('hexagon')+' Empreinte</button>':'')+
      action('finish','Terminer',!canAdvance&&me.demo&&!draft.paused?'primary':'outline','square')+'</div>';
  return '<section class="walk-dock" aria-label="Commandes de promenade">'+controls+'</section>';
}
function walkPage() {
  if(!me) return guest('Choisissez un chien et essayez un parcours simulé.');
  const dogName = dog => escape(me.dogs.find(item=>item.id===dog)?.name||'Chien');
  const duration = walk => timer(walk.elapsed ?? walk.ended-walk.started);
  const history=me.walks.map(w=>'<button class="button outline history-row" data-action="history" data-id="'+escape(w.id)+'" aria-expanded="false" aria-controls="walk-detail">'+
    '<span class="history-icon">'+icon('route')+'</span><span><strong>'+dogName(w.dog)+
    (w.city?' · '+escape(routeCity(w.city).name):'')+'</strong><small class="history-meta">'+escape(date(w.started))+' · '+duration(w)+'</small></span>'+
    '<b>'+km(w.meters)+'</b></button>').join('');
  let controls;
  if(draft) {
    const demo=me.demo;
    const max=demo?routeCity(draft.city).samplePath.length-1:0;
    const position=Math.max(0,Math.min(draft.demoIndex-1,max));
    const metrics='<div class="recording"><div><strong id="clock"></strong><small>Durée</small></div><div><strong id="meters"></strong><small>Distance</small></div>'+
      (me.game?'<div><strong id="fix-count"></strong><small>Empreintes</small></div>':'')+'</div>';
    controls='<p class="muted walk-byline">'+dogName(draft.dog)+(demo?' · '+escape(routeCity(draft.city).name)+' · Parcours simulé':'')+'</p>'+
      metrics+(demo?'<progress class="walk-progress" id="walk-progress" max="'+max+'" value="'+position+'" aria-label="Avancement du parcours"></progress>':'')+
      '<p class="muted inline-status" id="gps-status" role="status"></p>'+walkDock()+
      '<div id="live-walk-map" class="detail-map walk-map" aria-label="Carte de la promenade"></div>';
  } else if(me.dogs.length) {
    controls=(me.demo?'':'<p class="muted">WOOF enregistre votre position au premier plan pendant la sortie.</p>')+
      '<div class="actions walk-controls"><label>Chien<select id="walk-dog">'+me.dogs.map(d=>
        '<option value="'+d.id+'"'+(d.id===selectedDog?' selected':'')+'>'+escape(d.name)+'</option>').join('')+'</select></label>'+
      (me.demo?'<label>Parcours simulé<select id="walk-city">'+walkCities.map(city=>
        '<option value="'+escape(city.id)+'"'+(city.id===selectedRoute?' selected':'')+'>'+escape(city.name)+'</option>').join('')+'</select></label>':'')+
      action('start','Commencer','primary','footprints')+'</div>';
  } else {
    controls='<p>Ajoutez un chien pour enregistrer votre première promenade.</p><button class="button primary" data-page="dogs">Mes chiens</button>';
  }
  const title=savingWalk?'Enregistrement…':draft?.ended?'Sauvegarde en attente':draft?.paused?'Promenade en pause':draft?'Promenade en cours':'Nouvelle promenade';
  return '<section class="panel walk-panel"><h2>'+title+'</h2>'+controls+'</section>'+
    '<section class="panel walk-history"><h2>Historique privé</h2><div id="walk-detail" class="walk-summary" hidden></div><div class="history">'+(history||'<p class="muted">Vos sorties enregistrées apparaîtront ici.</p>')+'</div></section>';
}
function updateActiveWalk() {
  const row=$('#active-walk');
  if(!row) return;
  row.hidden=!draft;
  if(!draft) {row.replaceChildren();return;}
  row.innerHTML='<button class="button outline" data-page="walk">'+icon('footprints')+
    (draft.paused?'Promenade en pause':'Promenade en cours')+' · '+km(draft.meters)+'</button>';
  icons(row);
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
function updateArea(name) {
  $('#area').textContent=name;
  $('[data-action="city-picker"]')?.setAttribute('aria-label','Choisir une ville. Ville sélectionnée : '+name);
}
function selectCity(city) {
  localOutingOrigin=null;
  outingMarkers.clearLayers();
  selectedCity=city;
  if(city.samplePath?.length>1 && !draft) selectedRoute=city.id;
  updateArea(city.name);
  drawLandmarks();
  mapStatus();
  map.setView([city.lat,city.lng],city.zoom||14);
  territories();
}
function center(p) {
  map.setView([p.lat,p.lng],16);
  updateArea(me?.demo?routeCity(draft?.city).name:'Votre position');
}
function showOuting(outing) {
  outingMarkers.clearLayers();
  const popup=document.createElement('div');
  const title=document.createElement('strong');
  title.textContent=outing.name;
  const label=document.createElement('p');
  label.textContent=outing.city+' · '+outing.duration.label;
  const start=document.createElement('button');
  start.type='button';
  start.className='button primary';
  start.textContent='Préparer une promenade';
  start.addEventListener('click',()=>nav('walk'));
  popup.append(title,label,start);
  const marker=L.circleMarker(outing.center,{radius:11,color:'#fff',weight:3,fillColor:'#552780',fillOpacity:1})
    .addTo(outingMarkers).bindPopup(popup);
  map.setView(outing.center,16,{animate:false});
  marker.openPopup();
  $('#map').scrollIntoView({block:'nearest',behavior:'instant'});
  start.focus({preventScroll:true});
}
function drawRoute() {
  const groups=splitTrack(draft?.points||[]);
  for(const layer of [route,activeLayer]) {
    if(!layer) continue;
    layer.clearLayers();
    for(const group of groups) L.polyline(group,{color:'#743dd5',weight:5}).addTo(layer);
    if(last) L.circleMarker([last.lat,last.lng],{radius:7,color:'#fff',fillColor:'#6e36d4',fillOpacity:1}).addTo(layer);
  }
  if(activeMap&&last&&!activeMap.getBounds().pad(-0.2).contains([last.lat,last.lng])) activeMap.panTo([last.lat,last.lng]);
}
function showCapturePulse(position,tone) {
  const visibleMap=page==='walk'?activeMap:page==='map'?map:null;
  if(!visibleMap||!visibleMap.getBounds().contains(position)||matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const pulse=L.marker(position,{
    interactive:false,
    keyboard:false,
    icon:L.divIcon({
      className:'capture-map-pulse capture-map-pulse--'+tone,
      html:'<span aria-hidden="true"></span>',
      iconSize:[24,24],
      iconAnchor:[12,12],
    }),
  }).addTo(visibleMap);
  setTimeout(()=>pulse.remove(),760);
}
function mountWalkMap() {
  const el=$('#live-walk-map');
  if(!el||!draft) return;
  const city=routeCity(draft.city);
  const start=last?[last.lat,last.lng]:[selectedCity.lat,selectedCity.lng];
  activeMap=L.map(el,{scrollWheelZoom:false}).setView(start,16);
  activeLayer=L.layerGroup().addTo(activeMap);
  tiles(activeMap);
  if(me.demo) {
    L.polyline(city.samplePath,{color:'#58776c',weight:4,dashArray:'7 6',opacity:.65,interactive:false}).addTo(activeMap);
    activeMap.fitBounds(city.samplePath,{padding:[20,20],maxZoom:17});
  }
  drawRoute();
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
  draft.status=me.demo?'Parcours en cours':'GPS actif au premier plan';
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
async function saveProgress() {
  if(hosted&&me?.demo) me=await api('walks/progress','PATCH',draft);
}
async function demoStep() {
  const path=routeCity(draft.city).samplePath;
  const next=path[draft.demoIndex];
  if(!next||draft.paused||draft.ended) return;
  const prior=draft.points.at(-1);
  const point={lat:next[0],lng:next[1],accuracy:10};
  const elapsed=prior?Math.max(4000,Math.round(meters(prior,point)*650)):0;
  point.t=(prior?.t||draft.started)+elapsed;
  draft.elapsed=(draft.elapsed||0)+elapsed;
  draft.demoIndex++;
  addPoint(point);
  draft.status=draft.demoIndex===path.length?'Parcours terminé. Vous pouvez enregistrer la sortie.':'Parcours simulé en cours';
  await saveProgress();
  tick();
  const stepButton=$('[data-action="demo-step"]');
  if(stepButton&&draft.demoIndex===path.length) {
    stepButton.hidden=true;
    const finishButton=$('[data-action="finish"]');
    finishButton.classList.replace('outline','primary');
    finishButton.focus({preventScroll:true});
  }
  updateActiveWalk();
}
async function start() {
  if (draft) return;
  const dog=Number($('#walk-dog').value);
  const city=me.demo?routeCity($('#walk-city').value):null;
  selectedDog=dog;
  if(city) selectedRoute=city.id;
  if(openingWalk?.dog!==dog||openingWalk?.city!==city?.id) openingWalk={id:id(),dog,city:city?.id};
  const opening=openingWalk, account=me.email;
  const walk={...opening,started:Date.now(),points:[],meters:0,demoIndex:0,elapsed:0,marks:0,status:'Recherche du signal GPS…'};
  if(city&&!hosted) {
    const path=city.samplePath.map(([lat,lng])=>({lat,lng}));
    walk.started-=path.slice(1).reduce((total,point,index)=>total+Math.max(4000,Math.round(meters(path[index],point)*650)),0);
  }
  await api('walks/start','POST',hosted?walk:opening);
  if(draft||me?.email!==account||opening!==openingWalk) return;
  draft=walk;
  openingWalk=null;
  if(me.demo) {
    selectedCity=city;
    drawLandmarks();
    localStorage.setItem('woof-walk-city',city.id);
    await demoStep();
  } else watchGPS();
  render();
  $('[data-action="demo-step"],[data-action="pause"]')?.focus({preventScroll:true});
}
async function pause() {
  draft.paused=!draft.paused;
  if(draft.paused) {
    if(!me.demo) draft.pausedAt=Date.now();
    draft.status='Promenade en pause';
    stopWatch();
  } else if(me.demo) {
    draft.status='Parcours simulé en cours';
  } else {
    draft.pausedMs=(draft.pausedMs||0)+Math.max(0,Date.now()-draft.pausedAt);
    delete draft.pausedAt;
    draft.gap=true;
    draft.status='Recherche du signal GPS…';
    watchGPS();
  }
  await saveProgress();
  render();
  $('[data-action="pause"]')?.focus({preventScroll:true});
}
function activeElapsed() {
  if(me.demo||draft.ended) return draft.elapsed||0;
  return Math.max(0,(draft.pausedAt??Date.now())-draft.started-(draft.pausedMs||0));
}
function tick() {
  if(!draft||page!=='walk'||!$('#clock')) return;
  const items={
    '#clock':timer(activeElapsed()),
    '#meters':km(draft.meters),
    '#fix-count':String(draft.marks||0),
    '#gps-status':draft.status||'',
  };
  for(const [selector,value] of Object.entries(items)) {
    const el=$(selector);
    if(el&&el.textContent!==value) el.textContent=value;
  }
  if($('#walk-progress')) $('#walk-progress').value=Math.max(0,draft.demoIndex-1);
}
setInterval(tick,1000);
function confirmFinish() {
  if(!draft||savingWalk) return;
  if(draft.ended) return finish();
  modal('Terminer la promenade','<p>Enregistrer '+escape(km(draft.meters))+' dans votre historique privé&nbsp;?</p>'+
    (!me.demo&&!draft.points.length?'<p class="muted">Cette sortie ne contient aucun point GPS.</p>':'')+
    '<div class="actions walk-confirm-actions">'+action('close','Revenir à la sortie')+
      action('finish-confirm','Enregistrer','primary','square')+'</div>');
}
async function finish() {
  if(!draft||savingWalk) return;
  $('#dialog').close();
  stopWatch();
  if(!draft.ended) {
    draft.elapsed=activeElapsed();
    draft.ended=me.demo?(draft.points.at(-1)?.t||draft.started):Date.now();
  }
  const completed=draft;
  const before=getAdventureProgress(me);
  savingWalk=true;
  render();
  try {
    me=await api('walks','POST',completed);
  } catch(error) {
    savingWalk=false;
    render();
    $('[data-action="finish"]')?.focus({preventScroll:true});
    throw error;
  }
  savingWalk=false;
  draft=null;
  last=null;
  markReplay=null;
  drawRoute();
  sync();
  const saved=me.walks.find(walk=>walk.id===completed.id);
  const earned=newAdventures(before,getAdventureProgress(me));
  if(page==='walk') renderWalkRecap({...completed,...saved},earned);
  if(earned.length) {
    notice('Promenade enregistrée',{
      tone:'adventure',icon:'footprints',detail:adventureUnlockText(earned),
    });
  } else notice('Promenade enregistrée.');
}
function newAdventures(before,after) {
  return after.filter(item=>item.unlocked&&!before.some(old=>old.id===item.id&&old.unlocked));
}
function adventureUnlockText(earned) {
  return (earned.length===1?'Badge obtenu : ':'Badges obtenus : ')+earned.map(item=>item.label).join(', ')+'.';
}
async function mark() {
  if(!draft||draft.paused||draft.ended) throw new Error('Démarrez une promenade pour poser une empreinte.');
  const active=draft;
  if(!markReplay) markReplay={id:id(),dog:draft.dog,walk:draft.id,...(me.demo?last:fix(await oneFix()))};
  if(draft!==active||active.paused||active.ended){markReplay=null;return;}
  if(me.demo&&!last){markReplay=null;throw new Error('Avancez sur le parcours de démonstration.');}
  const request=markReplay;
  const account=me.email;
  let result;
  try {result=await api('marks','POST',request);}
  catch(error) {
    if(!error.message.startsWith('Connexion indisponible')) markReplay=null;
    throw error;
  }
  markReplay=null;
  if(me?.email!==account||lastCelebratedMark===request.id) return;
  lastCelebratedMark=request.id;
  if(draft===active) {
    draft.marks=result.marks??((draft.marks||0)+1);
    tick();
  }
  const before=getAdventureProgress(me);
  if(result.adventureStats) me={...me,adventureStats:result.adventureStats};
  else if(hosted) me={...me,markLog:[...(me.markLog||[]),result]};
  const earned=newAdventures(before,getAdventureProgress(me,{marks:[result]}));
  updateAdventureTeaser();
  const feedback={
    conquis:{title:'Zone conquise', tone:'conquest',detail:'Votre empreinte prend le contrôle de cette zone.'},
    renforcé:{title:'Zone renforcée', tone:'reinforce',detail:'Votre empreinte consolide votre influence.'},
    contesté:{title:'Zone contestée', tone:'challenge',detail:'Votre empreinte contribue au défi.'},
  }[result.kind] || {title:'Empreinte enregistrée',tone:'reinforce',detail:'Votre action a été ajoutée à la carte.'};
  if(earned.length) feedback.detail+=' '+adventureUnlockText(earned);
  notice(feedback.title,feedback);
  showCapturePulse([request.lat,request.lng],feedback.tone);
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(35);
  territories();
}
async function showHistory(walkId) {
  const result=await api('walks/'+walkId);
  if(page==='walk') renderWalkRecap(result);
}
function renderWalkRecap(walk,earned=[]) {
  const box=$('#walk-detail');
  if(!box) return;
  if(detailMap){detailMap.remove();detailMap=null;}
  currentRecap=walk;
  for(const row of box.closest('.walk-history').querySelectorAll('.history-row')) row.setAttribute('aria-expanded',String(row.dataset.id===walk.id));
  box.hidden=false;
  const dog=me.dogs.find(item=>item.id===walk.dog);
  const unlock=earned.length?'<div class="walk-recap-progress"><span class="play-feedback-icon">'+icon('footprints')+'</span><div><strong>'+
    escape(earned.map(item=>item.label).join(' · '))+'</strong><small>'+
    (earned.length===1?'Badge ajouté à votre collection.':'Badges ajoutés à votre collection.')+'</small></div></div>':'';
  box.innerHTML='<h3 tabindex="-1">Sortie enregistrée</h3><p class="muted">'+escape([dog?.name,date(walk.started),walk.city&&routeCity(walk.city).name].filter(Boolean).join(' · '))+'</p>'+
    '<dl class="walk-recap-metrics"><div><dt>Distance</dt><dd>'+km(walk.meters)+'</dd></div>'+
      '<div><dt>Durée</dt><dd>'+timer(walk.elapsed??walk.ended-walk.started)+'</dd></div></dl>'+unlock+
    '<div class="actions walk-recap-actions">'+action('history-share','Partager les chiffres','primary')+
      '<button class="button outline danger" data-action="history-delete" data-id="'+escape(walk.id)+'">Supprimer la sortie</button></div>';
  if(walk.points?.length) {
    box.insertAdjacentHTML('beforeend','<div class="detail-map walk-map" aria-label="Itinéraire privé enregistré"></div>');
    detailMap=L.map(box.querySelector('.detail-map'),{scrollWheelZoom:false});
    tiles(detailMap);
    const lines=L.featureGroup().addTo(detailMap);
    for(const group of splitTrack(walk.points)) {
      L.polyline(group,{color:'#743dd5',weight:5}).addTo(lines);
      if(group.length===1) L.circleMarker(group[0],{radius:6}).addTo(lines);
    }
    detailMap.fitBounds(lines.getBounds(),{padding:[20,20],maxZoom:17});
  } else box.insertAdjacentHTML('beforeend','<p class="muted">Aucun tracé enregistré.</p>');
  icons(box);
  box.querySelector('h3').focus();
}
function previewWalkShare() {
  if(!currentRecap) return;
  modal('Partager les chiffres','<p>Le message contient uniquement la durée et la distance.</p>'+
    '<label>Texte à partager<textarea class="walk-share-preview" rows="3" readonly>'+escape(walkShareText(currentRecap))+'</textarea></label>'+
    '<div class="actions walk-confirm-actions">'+action('close','Fermer')+
      action('history-share-confirm',navigator.share?'Partager':'Copier','primary')+'</div><p class="muted" id="share-feedback" role="status"></p>');
}
async function confirmWalkShare() {
  if(!currentRecap) return;
  try {
    const result=await shareWalk(currentRecap);
    if(result==='cancelled') return;
    $('#dialog').close();
    if(result==='copied') notice('Résumé copié.');
  } catch {
    const text=$('.walk-share-preview');
    text.focus();
    text.select();
    $('#share-feedback').textContent='Sélectionnez et copiez le texte pour le partager.';
  }
}
async function newDemo() {
  if(me){nav('walk');return;}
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
  selectCity(defaultCity);
  sync();
  nav('map');
}
const handlers={
  account:()=>me?nav('settings'):hosted?newDemo():auth(),
  close:()=>$('#dialog').close(),
  register:()=>auth('register'),
  login:()=>auth(),
  demo:newDemo,
  locate:async()=>{
    if(hosted||me?.demo) {
      if(draft&&last) center(last);else selectCity(selectedCity);
      return;
    }
    const position=draft&&last?last:fix(await oneFix());
    localOutingOrigin={name:'votre position',lat:position.lat,lng:position.lng};
    last=position;
    center(position);
    drawRoute();
  },
  'city-picker':()=>citySearch?.open(),
  'adventure-detail':button=>{
    const mission=getAdventureProgress(me).find(item=>item.id===button.dataset.id);
    if(mission) modal(mission.label,renderAdventureDetail(mission,me?.game));
  },
  'adventure-start':button=>{
    $('#dialog').close();
    nav(button.dataset.destination==='settings'?'settings':'walk');
  },
  territories:button=>toggleLayer('territories',button,territories),
  landmarks:button=>toggleLayer('landmarks',button,drawLandmarks),
  'dog-add':dogForm, start,pause,'demo-step':demoStep,finish:confirmFinish,'finish-confirm':finish,mark,
  history:button=>showHistory(button.dataset.id),
  'history-share':previewWalkShare,
  'history-share-confirm':confirmWalkShare,
  'history-delete':button=>modal('Supprimer cette sortie','<p>La sortie et son tracé seront retirés de votre historique.</p>'+
    '<button class="button outline danger" data-action="history-confirm" data-id="'+escape(button.dataset.id)+'">Supprimer la sortie</button>'),
  'history-confirm':async button=>{
    me=await api('walks/'+button.dataset.id,'DELETE');
    $('#dialog').close();
    sync();
    $('[data-action="history"], [data-action="start"]')?.focus({preventScroll:true});
    notice('Sortie supprimée.');
  },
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
  delete:()=>modal(me.demo?'Effacer la démo':'Supprimer le compte',
    '<p>Cette action efface vos chiens, vos promenades et vos empreintes '+(hosted?'du navigateur.':'de ce serveur.')+'</p>'+
    action('delete-confirm','Supprimer définitivement','outline danger')),
  'delete-confirm':()=>clearSession(true)
};
function toggleLayer(layer,button,draw) {
  layers[layer]=!layers[layer];
  button.setAttribute('aria-pressed',layers[layer]);
  button.classList.toggle('selected',layers[layer]);
  mapStatus();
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
window.addEventListener('popstate',()=>{
  const next=pageFromHash();
  if(next!==page&&location.hash!=='#content') nav(next,false);
});
window.addEventListener('beforeunload',event=>{
  if(draft&&!hosted){event.preventDefault();event.returnValue='';}
});
mountOutingPanel({getCity:()=>localOutingOrigin||selectedCity,onShow:showOuting,onChooseCity:()=>citySearch.open()});
icons();
render();
territories();
api('me').then(profile=>{
  me=profile;
  if(profile.demo&&profile.draft) {
    draft=profile.draft;
    selectedDog=draft.dog;
    selectedRoute=routeCity(draft.city).id;
    last=draft.points.at(-1)||null;
    selectCity(routeCity(draft.city));
    if(last) center(last);
    drawRoute();
  }
  sync();
}).catch(error=>{
  if(error.message!=='Connexion requise.') notice(error.message);
});
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
