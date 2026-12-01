import {mountPhotos} from './photo-ui.js?v=17';
import {photoAccountKey,clearPhotos} from './photo-store.js?v=17';
import {cityPresets, cityLandmarks, mountCitySearch} from './places.js?v=17';
import {mountOutingPanel} from './outing-panel.js?v=17';
import {outingGpx,outingTrack} from './traced-outings.js?v=17';
import {canShareData,progressReport,renderReport,walkReport} from './share-walk.js?v=17';
import {getAdventureProgress,getExpeditionProgress} from './adventures.js?v=17';
import {renderAdventurePage, renderAdventureDetail, updateAdventureCard} from './adventure-ui.js?v=17';
import {dogForm as renderDogForm,friendCard,publicDog,renderDogs,renderFriends} from './dogs-ui.js?v=17';
import {friendFromHash,friendFromLink,friendLink} from './dog-friends.js?v=17';
import {renderHelp, bindHelp} from './help-ui.js?v=17';
import {createMapCompanion,companionAccuracyText} from './companion-map.js?v=17';
import {motionAllowed,musicEnabled,playCue,reveal,setMusicEnabled,setSoundsEnabled,soundAvailable,soundsEnabled} from './feedback.js?v=17';
import {mountWalkReplay} from './walk-replay.js?v=17';
import {bindInstallCard} from './launch.js?v=17';
import {mountDirectory} from './directory.js?v=17';
import {rewardGain,rewardProgress} from './rewards.js?v=17';
import {footprintStatus,minSpacingMeters,minWalkMeters,pointDistance as meters,validPosition} from './footprint.js?v=17';
const hosted = document.documentElement.dataset.mode === 'hosted';
const demoApi = hosted ? (await import('./demo.js?v=17')).demoApi : null;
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
const pages={map:'Explorer',adventures:'Aventures',album:'Album',community:'Amis',walk:'Promenade',sos:'SOS et entraide',dogs:'Mon chien',settings:'Paramètres'};
const pageIcons={map:'compass',adventures:'sparkles',album:'camera',community:'users-round',
  walk:'footprints',sos:'heart-handshake',dogs:'dog',settings:'settings'};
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
  if(hosted&&route.startsWith('ami=')) return 'community';
  return Object.hasOwn(pages,route)?route:'map';
}

let me=null, page=pageFromHash(), layers={territories:true,landmarks:true}, draft=null, watch=null, last=null;
let incomingFriend=hosted?friendFromHash(location.hash):undefined;
let tileError=false, noticeTimer, refreshVersion=0, activeMap, activeLayer, markReplay, openingWalk;
let selectedCity=defaultCity;
let localOutingOrigin=null;
let selectedRoute=routeCity(localStorage.getItem('woof-walk-city')).id;
let selectedDog=null, savingWalk=false, currentRecap=null, lastCelebratedMark=null;
let demoPlayback=false, demoTimer=null;
let gpsFix=null, walkCompanion=null;
const demoCompanion={name:'Moka',avatar:'sun',color:'sun'};
let mapStyle=localStorage.getItem('woof-map-style')==='plan'?'plan':'terrain';
let avatarMode=localStorage.getItem('woof-map-avatar')==='person'?'person':'dog';
const map=L.map('map',{zoomControl:false}).setView(cityView(defaultCity),defaultCity.zoom);
const cityDialog=$('#city-dialog');
const citySearch=cityDialog ? mountCitySearch(cityDialog,{onSelect:selectCity}) : null;
L.control.zoom({position:'topright',zoomInTitle:'Agrandir la carte',zoomOutTitle:'Réduire la carte'}).addTo(map);
L.control.scale({imperial:false,position:'bottomright'}).addTo(map);
const mapCompanion=createMapCompanion(map,{leaflet:L});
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
  $('meta[name="theme-color"]').content=theme==='dark'?'#1b2756':'#fffefa';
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
mapStatus();
function drawLandmarks(){
  poi.clearLayers();
  if (!layers.landmarks) return;
  for (const [lat,lng,name] of cityLandmarks[selectedCity.id]||[]) {
    L.circleMarker([lat,lng],{radius:7,color:'#fff',weight:2,fillColor:'#c15337',fillOpacity:1}).bindTooltip(name)
      .bindPopup(name).addTo(poi);
  }
}
drawLandmarks();
function polygon(points,kind,label) {
  const color={owned:'#2d50d8',other:'#228c7f',contested:'#ca462b'}[kind];
  L.polygon(points,{color,weight:2.4,fillOpacity:.33,dashArray:kind==='contested'?'4 3':null,
    className:'map-territory map-territory--'+kind})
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
  if(next===page) return;
  const quietNavigation=next==='sos'||page==='sos';
  if(updateUrl) history.pushState(null,'',next==='map'?location.pathname+location.search:'#'+next);
  page=next;
  render();
  if(updateUrl&&!quietNavigation) playCue('select');
  if(page==='map') {
    reveal($('.map-heading'));
  } else {
    reveal($('.detail-head'));
    if(page==='walk') {
      reveal($('.walk-session-head'),{delay:35});
    } else if(page==='sos') {
      reveal($('.help-services'),{delay:25,distance:3});
    } else if(page==='adventures') {
      const cards=document.querySelectorAll('.expedition-card');
      cards.forEach((card,index)=>reveal(card,{delay:45+index*35}));
    } else {
      reveal($('.stack > :first-child'),{delay:30});
    }
  }
  window.scrollTo({top:0,behavior:'instant'});
  const title=$(page==='map'?'#map-page h1':'#detail-page h1');
  if(title) {
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
}
function updateAdventureTeaser() {
  updateAdventureCard(getExpeditionProgress(me));
}
let disposePhotos, disposeRecap, disposeHelp, historyVersion=0;
function render() {
  disposePhotos?.();
  disposePhotos=null;
  disposeHelp?.();
  disposeHelp=null;
  clearRecap();
  updateAdventureTeaser();
  for(const el of document.querySelectorAll('nav [data-page],.rail-settings')) {
    if(el.dataset.page===page) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
  }
  $('#crumb').innerHTML=icon(pageIcons[page])+'<span>'+pages[page]+'</span>';
  icons($('#crumb'));
  $('#map-page').hidden=page!=='map';
  $('#detail-page').hidden=page==='map';
  document.body.toggleAttribute('data-walk-active',page==='walk'&&!!draft);
  if(page!=='walk') stopDemoPlayback();
  if(activeMap){walkCompanion?.destroy();walkCompanion=null;activeMap.remove();activeMap=null;activeLayer=null;}
  updateActiveWalk();
  applyMapStyle();
  updateCompanions(false);
  if(page==='map'){requestAnimationFrame(()=>map.invalidateSize());return;}
  $('#detail-page').dataset.section=page;
  const renderers={album:()=>'<div class="album-cover album-feature"><h2>Les balades<br>en images<span>.</span></h2></div>'+
    (me?'<section class="panel photo-panel" id="photos-album"></section>':guest('Ouvre ta démo ou ton compte pour créer ton album.')),walk:walkPage,dogs:dogsPage,settings:settingsPage,
    adventures:()=>renderAdventurePage(getAdventureProgress(me),getExpeditionProgress(me),hosted?rewardProgress(me?.rewards):undefined)+progressPanel(),
    community:()=>hosted?renderFriends(me,incomingFriend):'<section class="panel"><h2>Les amis de ton chien</h2><p class="muted">Le carnet d’amis est disponible dans la démo.</p></section>',
    sos:renderHelp};
  $('#detail-page').innerHTML='<div class="detail-head"><h1>'+pages[page]+'<span>.</span></h1></div><div class="stack">'+renderers[page]()+'</div>';
  icons($('#detail-page'));
  if(page==='settings') {
    syncSounds();
    bindInstallCard($('#install-card'));
  }
  if(me) {
    const scope=photoAccountKey(me,{hosted});
    if(page==='album') disposePhotos=mountPhotos($('#photos-album'),{scope,album:true});
    if(page==='dogs') {
      const dog=me.dogs.find(d=>d.id===selectedDog)||me.dogs[0];
      const profile=$('.dog-profile');
      if(dog&&profile) {
        const section=document.createElement('section');
        section.className='photo-panel portrait-panel';
        profile.append(section);
        disposePhotos=mountPhotos(section,{scope,dogId:dog.id,portrait:true});
      }
    }
    if(page==='walk'&&draft) {
      const section=document.createElement('section');
      section.className='photo-panel walk-photo-panel';
      $('.walk-panel').append(section);
      disposePhotos=mountPhotos(section,{scope,dogId:draft.dog,walkId:draft.id});
    }
  }
  if(page==='sos') disposeHelp=bindHelp($('#detail-page'));
  mountWalkMap();
  tick();
}
function dogsPage() {
  if(!me) return '<section class="panel dog-empty"><span class="dog-emblem dog-color-sun">'+icon('dog')+'</span>'+
    '<h2>Votre premier compagnon</h2><p class="muted">Crée sa fiche pour retrouver ses sorties, ses photos et ses aventures.</p>'+
    '<div class="actions">'+(hosted?'':action('account','Connexion','outline'))+action('demo','Essayer la démo','primary')+'</div></section>';
  return renderDogs(me,{selectedDogId:selectedDog,social:hosted});
}
function guest(message) {
  return '<section class="panel"><p>'+message+'</p><div class="actions">'+(hosted?'':action('account','Connexion','outline'))+action('demo','Essayer la démo','primary')+'</div></section>';
}
function syncSounds() {
  for(const button of document.querySelectorAll('[data-action="sounds"]')) {
    button.hidden=!soundAvailable;
    button.setAttribute('aria-pressed',String(soundsEnabled()));
    button.title=soundsEnabled()?'Sons activés':'Sons coupés';
    const label=button.querySelector('.sound-state');
    if(label) label.textContent=soundsEnabled()?'Activés':'Coupés';
  }
  for(const button of document.querySelectorAll('[data-action="music"]')) {
    button.setAttribute('aria-pressed',String(musicEnabled()));
    button.querySelector('.sound-state').textContent=musicEnabled()?'Activée':'Coupée';
  }
}
function settingsPage() {
  const sounds=soundAvailable?'<section class="panel sound-settings"><div><h2>Sons</h2>'+
    '<p class="muted">Des sons doux accompagnent certains gestes. Ce choix est mémorisé sur cet appareil.</p></div>'+
    '<div class="actions">'+
    '<button type="button" class="button outline sound-toggle" data-action="sounds" aria-label="Sons de WOOF">'+
    '<span class="sound-glyph-on">'+icon('volume-2')+'</span><span class="sound-glyph-off">'+icon('volume-x')+'</span>'+
    '<span>Sons de WOOF</span><span class="sound-state" aria-hidden="true"></span></button>'+
    '<button type="button" class="button outline" data-action="sound-preview">Écouter le clic</button></div></section>':'';
  const music=soundAvailable?'<section class="panel sound-settings"><div><h2>Musique d’ambiance</h2>'+
    '<p class="muted">Une composition instrumentale douce. Elle se met en pause quand tu quittes WOOF.</p></div>'+
    '<button type="button" class="button outline sound-toggle" data-action="music" aria-label="Musique d’ambiance">'+
    icon('volume-2')+' Musique <span class="sound-state" aria-hidden="true"></span></button></section>':'';
  const install='<section class="panel install-card" id="install-card" hidden>'+
    '<img src="woof-192.png?v=17" width="44" height="44" alt=""><div><h2>Sur ton écran d’accueil</h2>'+
    '<p class="muted">Ouvre WOOF comme une application.</p></div>'+
    '<button type="button" class="button primary" data-install hidden>Installer WOOF</button>'+
    '<p class="muted install-instructions">Dans le menu du navigateur, choisis « Installer l’application » ou « Ajouter à l’écran d’accueil ».</p></section>';
  return sounds+music+install+'<section class="panel"><h2>Apparence</h2><div class="actions">'+
    action('theme',document.documentElement.dataset.theme==='dark'?'Passer en mode clair':'Passer en mode sombre','outline','moon')+
    '<p class="muted settings-release">WOOF 0.17.0</p></div></section>'+(me?'<section class="panel"><h2>Jeu et confidentialité</h2><p class="muted">'+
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
  const canTryMark=me.game&&!draft.paused&&!draft.ended;
  const controls=draft.ended
    ? '<div class="walk-dock-actions">'+(savingWalk?'<button class="button primary" type="button" disabled>Enregistrement…</button>':action('finish','Réessayer la sauvegarde','primary'))+'</div>'
    : (canAdvance?'<div class="walk-dock-main">'+action('demo-step','Avancer','primary','footprints')+
        '<button type="button" class="button outline" data-action="demo-autoplay" aria-label="Avance automatique de la simulation" aria-pressed="'+demoPlayback+'">'+
        (demoPlayback?'Arrêter':'Avance auto')+'</button></div>':'')+
      '<div class="walk-dock-actions">'+
      action('pause',draft.paused?'Reprendre':'Pause',draft.paused?'primary':'outline','pause')+
      (canTryMark?'<button class="button outline" data-action="mark" aria-describedby="footprint-status" aria-label="Poser une empreinte">'+icon('hexagon')+' Empreinte</button>':'')+
      action('finish','Terminer',!canAdvance&&me.demo&&!draft.paused?'primary':'outline','square')+'</div>';
  return '<section class="walk-dock" aria-label="Commandes de promenade">'+controls+
    (canTryMark?'<p id="footprint-status" class="footprint-status" role="status"></p>':'')+'</section>';
}
function walkTitle() {
  if(savingWalk) return 'Enregistrement…';
  if(draft?.ended) return 'Sauvegarde en attente';
  if(draft?.paused) return 'Promenade en pause';
  return draft?'Promenade en cours':'Nouvelle promenade';
}
function walkState() {
  if(!draft||draft.ended) return 'idle';
  return draft.paused?'paused':'recording';
}
function walkPage() {
  if(!me) return '<section class="panel walk-panel walk-setup"><header class="walk-session-head">'+
    '<div class="walk-session-glyph">'+icon('footprints')+'</div><div><p class="walk-session-tag">Sans géolocalisation</p>'+
    '<h2>Une promenade d’essai</h2><p>Suivez un parcours simulé avec Moka.</p></div></header>'+
    '<div class="walk-session-body"><div class="actions walk-entry">'+
    action('demo','Essayer la démo','primary','footprints')+
    (hosted?'':action('account','Connexion','outline'))+'</div></div></section>';
  const dogName = dog => escape(me.dogs.find(item=>item.id===dog)?.name||'Chien');
  const duration = walk => timer(walk.elapsed ?? walk.ended-walk.started);
  const history=me.walks.map(w=>'<button class="button outline history-row" data-action="history" data-id="'+escape(w.id)+'" aria-expanded="false" aria-controls="walk-detail">'+
    '<span class="history-icon">'+icon('route')+'</span><span><strong>'+dogName(w.dog)+
    (w.city?' · '+escape(routeCity(w.city).name):'')+'</strong><small class="history-meta">'+escape(date(w.started))+' · '+duration(w)+'</small></span>'+
    '<b>'+km(w.meters)+'</b></button>').join('');
  const mode=me.demo?'Simulation':'GPS au premier plan';
  const context=draft?dogName(draft.dog)+(me.demo?' · '+escape(routeCity(draft.city).name):''):
    me.demo?'Testez les commandes sur un trajet fictif.':'Gardez le tracé et les chiffres de votre sortie.';
  const heading='<header class="walk-session-head"><div class="walk-session-glyph">'+icon('footprints')+'</div><div>'+
    '<p class="walk-session-tag">'+mode+'</p><h2>'+walkTitle()+'</h2><p>'+context+'</p></div></header>';
  let controls;
  if(draft) {
    const demo=me.demo;
    const max=demo?routeCity(draft.city).samplePath.length-1:0;
    const position=Math.max(0,Math.min(draft.demoIndex-1,max));
    const metrics='<div class="recording walk-recording"><div><strong id="clock"></strong><small>Durée</small></div><div><strong id="meters"></strong><small>Distance</small></div>'+
      (me.game?'<div><strong id="fix-count"></strong><small>Empreintes</small></div>':'')+'</div>';
    controls=metrics+'<div class="walk-signal"><span aria-hidden="true"></span><p id="gps-status" role="status"></p></div>'+
      (demo?'<div class="walk-mission"><div><strong>Progression du parcours</strong><span id="walk-progress-count"></span></div>'+
        '<div class="walk-progress-track" style="--walk-progress:'+(max?position/max:0)+'">'+
        '<span class="walk-progress-fill" aria-hidden="true"></span>'+
        '<progress class="visually-hidden" id="walk-progress" max="'+max+'" value="'+position+'" aria-label="Avancement du parcours"></progress></div></div>':'')+
      '<figure class="walk-map-frame"><figcaption><strong>'+icon('map')+' '+(demo?'Parcours d’essai':'Votre trajet')+'</strong>'+
      '<span>'+(demo?'Simulation':'Privé')+'</span></figcaption>'+
      '<div id="live-walk-map" class="detail-map walk-map" aria-label="Carte de la promenade"></div><p id="walk-location-status" class="map-location-status" hidden></p></figure>'+walkDock();
  } else if(me.dogs.length) {
    controls='<div class="actions walk-controls walk-entry"><label>Chien<select id="walk-dog">'+me.dogs.map(d=>
        '<option value="'+d.id+'"'+(d.id===selectedDog?' selected':'')+'>'+escape(d.name)+'</option>').join('')+'</select></label>'+
      (me.demo?'<label>Parcours simulé<select id="walk-city">'+walkCities.map(city=>
        '<option value="'+escape(city.id)+'"'+(city.id===selectedRoute?' selected':'')+'>'+escape(city.name)+'</option>').join('')+'</select></label>':'')+
      action('start','Commencer','primary','footprints')+'</div>'+
      '<div class="walk-mission walk-setup-note">'+icon(me.game?'hexagon':'shield')+'<div><strong>'+
      (me.game?'Jeu territorial actif':'Historique privé')+'</strong><p>'+
      (me.game?'Une empreinte est facultative. Continuez la sortie à votre rythme.':'Le trajet et les chiffres sont enregistrés dans votre historique.')+'</p></div></div>';
  } else {
    controls='<p>Ajoutez un chien pour enregistrer votre première promenade.</p><button class="button primary" data-page="dogs">Mes chiens</button>';
  }
  return '<section class="panel walk-panel '+(draft?'walk-session':'walk-setup')+'" data-walk-state="'+walkState()+'">'+heading+
    '<div class="walk-session-body">'+controls+'</div></section>'+
    '<section class="panel walk-history"><h2>Historique privé</h2><section id="walk-detail" class="walk-summary" aria-labelledby="walk-recap-title" hidden></section><div class="history">'+(history||'<p class="muted">Vos sorties enregistrées apparaîtront ici.</p>')+'</div></section>'+progressPanel();
}

function progressPanel() {
  if(!me?.walks.length) return '';
  const {metrics}=accountProgress();
  return '<section class="panel progress-panel"><h2>Depuis le début</h2><dl class="progress-metrics">'+
    metrics.map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('')+
    '</dl>'+action('progress-share','Partager ma progression','outline')+'</section>';
}

function accountProgress() {
  return progressReport(me.walks,hosted?rewardProgress(me.rewards):undefined,me.demo);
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
function openDogForm(dog) {
  modal(dog?'Modifier la fiche':'Ajouter un chien',renderDogForm(dog,{social:hosted}));
}

function shareDog(dog) {
  const profile=dog&&publicDog(dog);
  if(!profile) return;
  const data={title:'Fiche de '+profile.name,url:friendLink(profile)};
  modal('Partager la fiche',friendCard(profile)+'<p class="muted">Toute personne qui reçoit ce lien peut lire et transmettre cette fiche.</p>'+
    '<label>Lien à partager<input data-dog-link readonly></label><div class="actions friend-share-actions">'+
    '<button class="button primary" type="button" data-dog-native>Partager le lien</button>'+
    '<button class="button outline" type="button" data-dog-copy>Copier le lien</button></div><p class="muted" data-dog-share-status role="status"></p>');
  const field=$('[data-dog-link]'), share=$('[data-dog-native]'), status=$('[data-dog-share-status]');
  field.value=data.url;
  share.hidden=!canShareData(data);
  share.addEventListener('click',async()=>{
    try { await navigator.share(data); }
    catch(error) {if(error.name!=='AbortError') status.textContent='Tu peux copier le lien pour l’envoyer.';}
  });
  $('[data-dog-copy]').addEventListener('click',async()=>{
    try { await navigator.clipboard.writeText(data.url);status.textContent='Lien copié.'; }
    catch {field.focus();field.select();status.textContent='Le lien est sélectionné pour être copié.';}
  });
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
function cityView(city) {
  const start=city.samplePath?.[0];
  return start&&(hosted||me?.demo)&&!draft ? [(city.lat+start[0])/2,(city.lng+start[1])/2] : [city.lat,city.lng];
}
function selectCity(city) {
  localOutingOrigin=null;
  outingMarkers.clearLayers();
  selectedCity=city;
  directory.setCity(city);
  if(city.samplePath?.length>1 && !draft) selectedRoute=city.id;
  updateArea(city.name);
  drawLandmarks();
  mapStatus();
  map.setView(cityView(city),city.zoom||14,motionAllowed()?{}:{animate:false});
  territories();
  updateCompanions(false);
  outingPanel.cityChanged();
}
function center(p) {
  map.setView([p.lat,p.lng],16,motionAllowed()?{}:{animate:false});
  updateArea(me?.demo?routeCity(draft?.city).name:'Votre position');
}
function showOuting(outing) {
  outingMarkers.clearLayers();
  const popup=document.createElement('div');
  const title=document.createElement('strong');
  title.textContent=outing.name;
  const label=document.createElement('p');
  label.textContent=[outing.duration.label,outing.summary?.length<60?outing.summary:''].filter(Boolean).join(' · ');
  const start=document.createElement('a');
  start.href='https://www.google.com/maps/dir/?'+new URLSearchParams({api:'1',destination:outing.center.join(',')});
  start.className='button primary';
  start.textContent='Aller au départ';
  start.target='_blank';
  start.rel='noopener noreferrer';
  const actions=document.createElement('div');
  actions.className='actions';
  actions.append(start);
  popup.append(title,label,actions);
  const path=outingTrack(outing);
  if(path.length>1) {
    L.polyline(path,{color:'#fff',weight:9,interactive:false}).addTo(outingMarkers);
    L.polyline(path,{color:'#2845c4',weight:5,interactive:false}).addTo(outingMarkers);
    map.fitBounds(path,{padding:[25,25],maxZoom:17,animate:false});
    const gpx=document.createElement('button');
    gpx.type='button';
    gpx.className='button outline';
    gpx.textContent='Télécharger GPX';
    gpx.addEventListener('click',()=>{
      const file=new Blob([outingGpx(outing,path)],{type:'application/gpx+xml'});
      const url=URL.createObjectURL(file);
      const download=document.createElement('a');
      download.href=url;
      download.download='woof-balade.gpx';
      download.click();
      setTimeout(()=>URL.revokeObjectURL(url),2000);
    });
    actions.append(gpx);
  } else {
    map.setView(outing.center,16,{animate:false});
  }
  const marker=L.circleMarker(outing.center,{radius:11,color:'#fff',weight:3,fillColor:'#552780',fillOpacity:1})
    .addTo(outingMarkers).bindPopup(popup);
  marker.openPopup();
  playCue('saved');
  $('#map').scrollIntoView({block:'nearest',behavior:'instant'});
  start.focus({preventScroll:true});
}
function applyMapStyle() {
  $('.map-wrap').dataset.mapStyle=mapStyle;
  const walkMap=$('#live-walk-map');
  if(walkMap) walkMap.dataset.mapStyle=mapStyle;
  for(const button of document.querySelectorAll('[data-action="map-style"]')) {
    button.setAttribute('aria-pressed',String(button.dataset.style===mapStyle));
  }
  for(const button of document.querySelectorAll('[data-action="map-avatar"]')) {
    button.setAttribute('aria-pressed',String(button.dataset.avatar===avatarMode));
  }
}
function simulatedStart() {
  const point=selectedCity.samplePath?.[0];
  return point?{lat:point[0],lng:point[1]}:null;
}
function updateCompanions(animate=true) {
  const simulation=Boolean(hosted||me?.demo);
  const preview=simulation&&!last;
  const point=simulation?(last||simulatedStart()):gpsFix;
  const dog=me?.dogs.find(item=>item.id===(draft?.dog??selectedDog))||me?.dogs[0]||(simulation?demoCompanion:null);
  const badge=hosted&&me?.rewards?rewardProgress(me.rewards).equipped:undefined;
  const settings={dog,badge,mode:avatarMode,simulated:simulation,animate};
  mapCompanion.update(point,settings);
  walkCompanion?.update(draft?point:null,settings);
  const status=$('#map-location-status');
  const walkStatus=$('#walk-location-status');
  const accuracy=point&&!simulation?companionAccuracyText(point.accuracy):'';
  const watching=draft&&!draft.paused&&!draft.ended;
  const gps=accuracy?(watching?'GPS estimé ':'Dernier point GPS ')+accuracy:'Précision GPS indisponible';
  const label=point?(simulation?(preview?'Aperçu simulé · départ':'Position simulée'):gps):'';
  for(const element of [status,walkStatus]) {
    if(!element) continue;
    element.hidden=!label;
    if(element.textContent!==label) element.textContent=label;
  }
}
function drawRoute() {
  const groups=splitTrack(draft?.points||[]);
  for(const layer of [route,activeLayer]) {
    if(!layer) continue;
    layer.clearLayers();
    for(const group of groups) L.polyline(group,{color:'#2a52d4',weight:5}).addTo(layer);
  }
  updateCompanions();
  if(activeMap&&last&&!activeMap.getBounds().pad(-0.2).contains([last.lat,last.lng])) activeMap.panTo([last.lat,last.lng],{animate:motionAllowed()});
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
  walkCompanion=createMapCompanion(activeMap,{leaflet:L});
  el.dataset.mapStyle=mapStyle;
  tiles(activeMap);
  L.control.scale({imperial:false,position:'bottomright'}).addTo(activeMap);
  if(me.demo) {
    L.polyline(city.samplePath,{color:'#58776c',weight:4,dashArray:'7 6',opacity:.65,interactive:false}).addTo(activeMap);
    activeMap.fitBounds(city.samplePath,{padding:[20,20],maxZoom:17});
  }
  drawRoute();
}
function splitTrack(points) {
  const groups=[];
  let startGroup=true;
  for(const point of points) {
    if(!Number.isFinite(point?.lat)||!Number.isFinite(point?.lng)||
      Math.abs(point.lat)>90||Math.abs(point.lng)>180) {
      startGroup=true;
      continue;
    }
    if(startGroup||point.gap) groups.push([]);
    groups.at(-1).push([point.lat,point.lng]);
    startGroup=false;
  }
  return groups;
}
function addPoint(p) {
  if(!draft||draft.paused||draft.ended||draft.points.length>=5000||p.t<draft.started) return;
  if(!me.demo&&gpsFix&&p.t<=gpsFix.t) return;
  if(p.accuracy>50) {
    if(!me.demo) gpsFix=p;
    draft.status='Précision GPS faible. En attente d’une meilleure position.';
    updateCompanions();
    tick();
    return;
  }
  const prev=draft.points.at(-1);
  if(prev&&p.t<=prev.t) return;
  const gap=draft.gap || (prev&&p.t-prev.t>=120_000);
  if(prev&&!gap) {
    const delta=meters(prev,p);
    if(delta/((p.t-prev.t)/1000)>8){draft.status='Position incohérente, point ignoré.';tick();return;}
    if(delta<8){
      last=p;
      if(!me.demo) gpsFix=p;
      updateCompanions();
      tick();
      return;
    }
    draft.meters+=delta;
  }
  last={...p,gap:!!gap};
  if(!me.demo) gpsFix=last;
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
function updateDemoPlaybackControl() {
  const button=$('[data-action="demo-autoplay"]');
  if(!button) return;
  button.setAttribute('aria-pressed',String(demoPlayback));
  button.textContent=demoPlayback?'Arrêter':'Avance auto';
}
function stopDemoPlayback() {
  clearTimeout(demoTimer);
  demoTimer=null;
  if(!demoPlayback) return;
  demoPlayback=false;
  updateDemoPlaybackControl();
}
function scheduleDemoStep() {
  demoTimer=setTimeout(async()=>{
    if(!demoPlayback||page!=='walk'||document.hidden||!draft||draft.ended||draft.paused) {
      stopDemoPlayback();
      return;
    }
    try {await demoStep();}
    catch(error) {stopDemoPlayback();notice(error.message);}
    if(demoPlayback) scheduleDemoStep();
  }, 1400);
}
function toggleDemoPlayback() {
  if(demoPlayback) {stopDemoPlayback();return;}
  if(!me?.demo||!draft||draft.paused||draft.ended||draft.demoIndex>=routeCity(draft.city).samplePath.length) return;
  demoPlayback=true;
  updateDemoPlaybackControl();
  scheduleDemoStep();
}
async function demoStep(manual=false) {
  if(!draft||!me?.demo) return;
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
  if(manual&&page==='walk') playCue(draft?.demoIndex===path.length?'saved':'step');
  if(draft?.demoIndex===path.length) {
    stopDemoPlayback();
    const stepControls=$('.walk-dock-main');
    const finishButton=$('[data-action="finish"]');
    if(stepControls&&finishButton) {
      const wasFocused=stepControls.contains(document.activeElement);
      stepControls.hidden=true;
      finishButton.classList.replace('outline','primary');
      if(wasFocused) finishButton.focus({preventScroll:true});
    }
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
  if(page==='walk') {
    playCue('open');
    reveal($('.walk-session-head'));
    $('[data-action="demo-step"],[data-action="pause"]')?.focus({preventScroll:true});
  }
}
async function pause() {
  stopDemoPlayback();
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
  const active=draft;
  try {
    await saveProgress();
    if(draft===active&&page==='walk') playCue(active.paused?'pause':'open');
  } finally {
    if(draft===active) {
      updateActiveWalk();
      const session=page==='walk'&&$('.walk-session');
      if(session) {
        session.dataset.walkState=walkState();
        session.querySelector('h2').textContent=walkTitle();
        session.querySelector('.walk-dock').outerHTML=walkDock();
        icons(session.querySelector('.walk-dock'));
        tick();
        $('[data-action="pause"]')?.focus({preventScroll:true});
      }
    }
  }
}
function activeElapsed() {
  if(me.demo||draft.ended) return draft.elapsed||0;
  return Math.max(0,(draft.pausedAt??Date.now())-draft.started-(draft.pausedMs||0));
}
function markStatus(position) {
  const cell=validPosition(position)?window.h3.latLngToCell(position.lat,position.lng,9):null;
  return footprintStatus(draft,position,me?.markLog,cell);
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
  const markHelp=$('#footprint-status');
  if(markHelp) {
    const blocked=markStatus(me.demo?draft.points.at(-1):gpsFix);
    const summary=blocked||'Une empreinte est disponible ici.';
    if(markHelp.textContent!==summary) markHelp.textContent=summary;
    const button=$('[data-action="mark"]');
    button?.classList.toggle('outline',Boolean(blocked));
    button?.classList.toggle('primary',!blocked);
  }
  const progress=$('#walk-progress');
  if(progress) {
    const value=Math.max(0,draft.demoIndex-1);
    if(progress.value!==value) {
      progress.value=value;
      progress.parentElement.style.setProperty('--walk-progress',progress.position);
    }
    const count=$('#walk-progress-count');
    const label=progress.value+' / '+progress.max;
    if(count.textContent!==label) count.textContent=label;
  }
}
setInterval(tick,1000);
function confirmFinish() {
  if(!draft||savingWalk) return;
  stopDemoPlayback();
  if(draft.ended) return finish();
  modal('Terminer la promenade','<p>Enregistrer '+escape(km(draft.meters))+' dans votre historique privé&nbsp;?</p>'+
    (!me.demo&&!draft.points.length?'<p class="muted">Cette sortie ne contient aucun point GPS.</p>':'')+
    '<div class="actions walk-confirm-actions">'+action('close','Revenir à la sortie')+
      action('finish-confirm','Enregistrer','primary','square')+'</div>');
}
async function finish() {
  if(!draft||savingWalk) return;
  stopDemoPlayback();
  $('#dialog').close();
  stopWatch();
  if(!draft.ended) {
    draft.elapsed=activeElapsed();
    draft.ended=me.demo?(draft.points.at(-1)?.t||draft.started):Date.now();
  }
  const completed=draft;
  const before=me;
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
  const earned=newAdventures(getAdventureProgress(before),getAdventureProgress(me));
  const missions=newExpeditionMissions(before,me);
  const rewards=rewardGain(before?.rewards,me.rewards);
  if(page==='walk') renderWalkRecap({...completed,...saved},earned,missions,rewards);
  playCue(earned.length||missions.length?'badge':'saved');
  if(earned.length||missions.length) {
    notice('Promenade enregistrée',{
      tone:'adventure',icon:'footprints',detail:progressFeedback(earned,missions,rewards),
    });
  } else notice('Promenade enregistrée.');
}
function newAdventures(before,after) {
  return after.filter(item=>item.unlocked&&!before.some(old=>old.id===item.id&&old.unlocked));
}
function adventureUnlockText(earned) {
  return (earned.length===1?'Badge obtenu : ':'Badges obtenus : ')+earned.map(item=>item.label).join(', ')+'.';
}
function newExpeditionMissions(before,after,recent) {
  const now=Date.now();
  return newAdventures(getExpeditionProgress(before,{},now).missions,getExpeditionProgress(after,recent||{},now).missions);
}
function rewardText({points,badges,trophies}) {
  return ['+'+points+' pts d’aventure', trophies.length?'Trophée obtenu · '+trophies.map(trophy=>trophy.label).join(', '):'',
    badges.length?'Écusson débloqué · '+badges.map(badge=>badge.label).join(', '):''].filter(Boolean).join(' · ');
}
function progressFeedback(earned,missions,rewards) {
  if(rewards.points) return rewardText(rewards);
  const missionText=missions.length?(missions.length===1?'Mission de la semaine terminée : ':'Missions de la semaine terminées : ')+
    missions.map(item=>item.label).join(', ')+'.':'';
  return [earned.length?adventureUnlockText(earned):'',missionText].filter(Boolean).join(' ');
}
async function mark() {
  if(!draft||draft.paused||draft.ended) throw new Error('Démarrez une promenade pour poser une empreinte.');
  stopDemoPlayback();
  const active=draft;
  if(!markReplay) {
    const position=me.demo?active.points.at(-1):fix(await oneFix());
    if(draft!==active||active.paused||active.ended) return;
    const blocked=markStatus(position);
    if(blocked) throw new Error(blocked);
    markReplay={id:id(),dog:draft.dog,walk:draft.id,...position};
  }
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
  if(draft===active) draft.marks=result.marks??((draft.marks||0)+1);
  const before=me;
  if(result.adventureStats) me={...me,adventureStats:result.adventureStats,expeditionStats:result.expeditionStats??me.expeditionStats};
  else if(hosted) {
    const {rewards,...entry}=result;
    const markLog=me.markLog||[];
    me={...me,rewards,markLog:markLog.some(mark=>mark.id===entry.id)?markLog:[...markLog,entry]};
  }
  tick();
  const earned=newAdventures(getAdventureProgress(before),getAdventureProgress(me,{marks:[result]}));
  const missions=newExpeditionMissions(before,me,{marks:[result]});
  const rewards=rewardGain(before?.rewards,me.rewards);
  updateAdventureTeaser();
  const feedback={
    conquis:{title:'Zone conquise', tone:'conquest',detail:'Votre empreinte prend le contrôle de cette zone.'},
    renforcé:{title:'Zone renforcée', tone:'reinforce',detail:'Votre empreinte consolide votre influence.'},
    contesté:{title:'Zone contestée', tone:'challenge',detail:'Votre empreinte contribue au défi.'},
  }[result.kind] || {title:'Empreinte enregistrée',tone:'reinforce',detail:'Votre action a été ajoutée à la carte.'};
  if(earned.length||missions.length) feedback.detail+=' '+progressFeedback(earned,missions,rewards);
  if(!rewards.points&&hosted) feedback.detail+=' Les points d’aventure récompensent les missions.';
  notice(feedback.title,feedback);
  showCapturePulse([request.lat,request.lng],feedback.tone);
  playCue(earned.length||missions.length||result.kind==='conquis'?'badge':'saved');
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(35);
  territories();
}
function clearRecap() {
  historyVersion++;
  disposeRecap?.();
  disposeRecap=null;
  currentRecap=null;
}
function closeRecap() {
  const row=$('.history-row[aria-expanded="true"]');
  const box=$('#walk-detail');
  clearRecap();
  box.hidden=true;
  box.replaceChildren();
  row?.setAttribute('aria-expanded','false');
  requestAnimationFrame(()=>{
    if(box.hidden&&row?.isConnected) row.focus();
  });
}
async function showHistory(walkId) {
  if(currentRecap?.id===walkId) {
    closeRecap();
    return;
  }
  const requested=++historyVersion;
  let result;
  try {
    result=await api('walks/'+encodeURIComponent(walkId));
  } catch(error) {
    if(requested===historyVersion) throw error;
    return;
  }
  if(requested===historyVersion) renderWalkRecap(result);
}
function renderWalkRecap(walk,earned=[],missions=[],rewards=null) {
  const box=$('#walk-detail');
  if(!box) return;
  clearRecap();
  currentRecap=walk;
  for(const row of box.closest('.walk-history').querySelectorAll('.history-row')) row.setAttribute('aria-expanded',String(row.dataset.id===walk.id));
  box.hidden=false;
  const dog=me.dogs.find(item=>item.id===walk.dog);
  const unlock=earned.length?'<div class="walk-recap-progress"><span class="play-feedback-icon">'+icon('footprints')+'</span><div><strong>'+
    escape(earned.map(item=>item.label).join(' · '))+'</strong><small>'+
    (earned.length===1?'Badge ajouté à votre collection.':'Badges ajoutés à votre collection.')+'</small></div></div>':'';
  const expedition=missions.length?'<div class="walk-recap-progress walk-recap-expedition"><span class="play-feedback-icon">'+icon('compass')+'</span><div><strong>'+
    escape(missions.map(item=>item.label).join(' · '))+'</strong><small>'+
    (missions.length===1?'Mission de la semaine terminée.':'Missions de la semaine terminées.')+'</small></div></div>':'';
  const reward=rewards?.points?'<div class="walk-recap-progress walk-recap-expedition reward-earned"><span class="play-feedback-icon">'+icon('sparkles')+
    '</span><div><strong>'+escape(rewardText(rewards))+'</strong><button class="button outline" data-action="trophies">Voir mes récompenses</button></div></div>':'';
  box.innerHTML='<header class="walk-recap-head"><div><h3 id="walk-recap-title" tabindex="-1">Sortie enregistrée</h3><p>'+
      escape([dog?.name,date(walk.started),walk.city&&routeCity(walk.city).name].filter(Boolean).join(' · '))+'</p></div>'+
      '<button type="button" class="icon-button" data-action="recap-close" aria-label="Fermer le récapitulatif">'+icon('x')+'</button></header>'+
    '<dl class="walk-recap-metrics"><div><dt>'+icon('route')+' Distance</dt><dd>'+km(walk.meters)+'</dd></div>'+
      '<div><dt>'+icon('timer')+' Durée</dt><dd>'+timer(walk.elapsed??walk.ended-walk.started)+'</dd></div></dl>'+reward+unlock+expedition+
    '<div class="walk-recap-route"></div><section class="photo-panel walk-photo-panel"></section>'+
    '<div class="actions walk-recap-actions">'+action('history-share','Partager cette balade','primary')+
      '<button class="button outline danger" data-action="history-delete" data-id="'+escape(walk.id)+'">Supprimer la sortie</button></div>';
  const route=box.querySelector('.walk-recap-route');
  const cleanRoute=renderRecapRoute(route,splitTrack(Array.isArray(walk.points)?walk.points:[]));
  const cleanPhotos=mountPhotos(box.querySelector('.walk-photo-panel'),{
    scope:photoAccountKey(me,{hosted}),dogId:walk.dog,walkId:walk.id,
  });
  disposeRecap=()=>{cleanRoute?.();cleanPhotos();};
  icons(box);
  const title=box.querySelector('h3');
  reveal(title);
  title.focus();
}
function renderRecapRoute(root,groups) {
  if(!groups.length) {
    root.innerHTML='<p class="muted">Aucun tracé enregistré pour cette sortie.</p>';
    return;
  }
  root.innerHTML='<div class="recap-route-head"><h4>Le trajet</h4>'+
    '<button type="button" class="button outline replay-reset">Vue d’ensemble</button></div>'+
    '<div class="detail-map walk-map" aria-label="Itinéraire privé enregistré"></div>'+
    '<div class="replay-controls" hidden><button type="button" class="button primary replay-play">Revoir le trajet</button>'+
    '<div class="replay-slider"><label for="walk-replay-position">Position sur le trajet</label>'+
    '<input id="walk-replay-position" type="range" min="0" max="100" value="0">'+
    '<span class="replay-position" aria-hidden="true">Départ</span></div></div>';
  const detailMap=L.map(root.querySelector('.detail-map'),{scrollWheelZoom:false,zoomAnimation:motionAllowed()});
  const bounds=L.latLngBounds(groups.flat());
  const fit=()=>detailMap.fitBounds(bounds,{padding:[25,25],maxZoom:17,animate:false});
  try {
    fit();
    tiles(detailMap);
    for(const group of groups) {
      if(group.length>1) L.polyline(group,{color:'#2e6148',weight:5,interactive:false}).addTo(detailMap);
      else L.circleMarker(group[0],{radius:4,color:'#2e6148',fillOpacity:1,interactive:false}).addTo(detailMap);
    }
    const first=groups[0][0], last=groups.at(-1).at(-1);
    L.circleMarker(first,{radius:6,color:'#254832',fillColor:'#fff8e8',fillOpacity:1}).addTo(detailMap).bindTooltip('Départ');
    if(first[0]!==last[0]||first[1]!==last[1]) {
      L.circleMarker(last,{radius:6,color:'#254832',fillColor:'#f2947b',fillOpacity:1}).addTo(detailMap).bindTooltip('Arrivée');
    }
    root.querySelector('.replay-reset').addEventListener('click',fit);
    const cleanReplay=mountWalkReplay(root.querySelector('.replay-controls'),detailMap,groups,L);
    return ()=>{cleanReplay?.();detailMap.remove();};
  } catch(error) {
    console.warn('Carte du récapitulatif indisponible',error);
    detailMap.remove();
    root.innerHTML='<p class="muted">Le trajet ne peut pas s’afficher pour le moment.</p>';
  }
}
async function openReport(report) {
  const styles=hosted?rewardProgress(me?.rewards).styles:[];
  modal('Partager '+(report.filename.includes('balade')?'ma balade':'ma progression'),
    '<div class="share-report">'+(styles.length>1?'<label>Style de carte<select data-report-style>'+styles.map(style=>
      '<option value="'+style.id+'">'+escape(style.label)+'</option>').join('')+'</select></label>':'')+
    '<img class="share-card-image" alt="Aperçu de la carte WOOF" hidden>'+
    '<div class="actions"><button class="button primary" type="button" data-share-card hidden>Partager l’image</button>'+
    '<a class="button outline" data-download-card download hidden>Télécharger l’image</a>'+
    '<button class="button outline" type="button" data-copy-report>Copier le texte</button></div>'+
    '<label>Texte à partager<textarea class="walk-share-preview" rows="3" readonly>'+escape(report.text)+'</textarea></label>'+
    '<p class="muted" data-share-status role="status">Préparation de l’image…</p></div>');
  const dialog=$('#dialog'), panel=dialog.querySelector('.share-report');
  const status=panel.querySelector('[data-share-status]');
  panel.querySelector('[data-copy-report]').addEventListener('click',async()=>{
    try { await navigator.clipboard.writeText(report.text);status.textContent='Résumé copié.'; }
    catch {
      const field=panel.querySelector('textarea');
      field.focus();field.select();
      status.textContent='Le texte est sélectionné pour être copié.';
    }
  });
  const img=panel.querySelector('img'), download=panel.querySelector('[data-download-card]');
  const share=panel.querySelector('[data-share-card]'), picker=panel.querySelector('[data-report-style]');
  let url, data, revision=0;
  async function updateImage(style) {
    const request=++revision;
    if(url) URL.revokeObjectURL(url);
    url=undefined;
    data=undefined;
    img.hidden=download.hidden=share.hidden=true;
    status.textContent='Préparation de l’image…';
    try {
      const file=await renderReport(report,style);
      if(request!==revision||!panel.isConnected||!dialog.open) return;
      url=URL.createObjectURL(file);
      img.src=download.href=url;
      download.download=file.name;
      img.hidden=download.hidden=false;
      data={files:[file]};
      share.hidden=!canShareData(data);
      status.textContent='';
    } catch { if(request===revision) status.textContent='Tu peux partager les résultats en copiant le texte.'; }
  }
  dialog.addEventListener('close',()=>{revision++;if(url) URL.revokeObjectURL(url);},{once:true});
  picker?.addEventListener('change',()=>updateImage(styles.find(style=>style.id===picker.value)));
  share.addEventListener('click',async()=>{
    if(!data) return;
    try { await navigator.share(data); }
    catch(error) {if(error.name!=='AbortError') status.textContent='Tu peux télécharger l’image pour l’envoyer.';}
  });
  await updateImage(styles[0]);
}
async function newDemo() {
  if(me){nav('walk');return;}
  me=await api('auth/demo','POST');
  sync();
  nav('walk');
}
async function clearSession(remove) {
  if(draft&&!remove) throw new Error('Enregistrez la promenade en cours avant de quitter.');
  const photoScope=photoAccountKey(me,{hosted});
  await api(remove?'me':'logout',remove?'DELETE':'POST');
  if(remove&&photoScope) {
    try {await clearPhotos(photoScope);} catch {notice('Compte effacé. Le navigateur n’a pas pu effacer les photos locales.');}
  }
  stopWatch();
  stopDemoPlayback();
  draft=null;
  last=null;
  gpsFix=null;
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
    const position=draft&&gpsFix?gpsFix:fix(await oneFix());
    gpsFix=position;
    localOutingOrigin={name:'votre position',lat:position.lat,lng:position.lng};
    last=position;
    center(position);
    drawRoute();
  },
  'city-picker':()=>citySearch?.open(),
  'directory-toggle':()=>directory.toggle(),
  'directory-refuges':()=>{
    nav('map');
    directory.open('shelter');
  },
  'map-style':button=>{
    if(mapStyle===button.dataset.style) return;
    playCue('select');
    mapStyle=button.dataset.style==='plan'?'plan':'terrain';
    localStorage.setItem('woof-map-style',mapStyle);
    applyMapStyle();
  },
  'map-avatar':button=>{
    if(avatarMode===button.dataset.avatar) return;
    playCue('select');
    avatarMode=button.dataset.avatar==='person'?'person':'dog';
    localStorage.setItem('woof-map-avatar',avatarMode);
    applyMapStyle();
    updateCompanions(false);
  },
  'map-rules':()=>modal('Les territoires',
    '<section class="map-rules"><p>Pose une empreinte pendant une balade. Une zone libre devient la tienne. Une zone occupée peut être renforcée ou contestée.</p>'+
    '<p>Parcours au moins '+minWalkMeters+' m avant ta première empreinte. Pour les suivantes, change de zone et éloigne-toi d’au moins '+minSpacingMeters+
    ' m des empreintes récentes. Limite de quatre empreintes sur 24 h et d’une par zone sur 20 h.</p>'+
    '<p>Les points de territoire servent à la carte. Les trophées avancent avec les points d’aventure des missions.</p>'+
    '<p>Les territoires sont une option. Les tracés de tes sorties restent privés.</p>'+
    '<div class="actions">'+action('adventure-start','Aller en promenade','primary','footprints')+'</div></section>'),
  'adventure-detail':button=>{
    const mission=getAdventureProgress(me).find(item=>item.id===button.dataset.id);
    if(mission) {
      modal(mission.label,renderAdventureDetail(mission,me?.game,hosted));
      playCue('open');
    }
  },
  'adventure-start':button=>{
    $('#dialog').close();
    nav(button.dataset.destination==='settings'?'settings':'walk');
  },
  trophies:()=>{
    nav('adventures');
    const title=$('#trophy-title');
    title?.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});
    title?.focus({preventScroll:true});
  },
  'equip-reward':async button=>{
    if(!hosted||!me) return;
    const badge=rewardProgress(me.rewards).unlocked.find(item=>item.id===button.dataset.id);
    if(!badge) return;
    button.disabled=true;
    const equipped=badge.id===me.rewards?.equipped;
    try { me=await api('rewards/equip','PATCH',{id:equipped?null:badge.id}); }
    finally { button.disabled=false; }
    render();
    $('[data-action="equip-reward"][data-id="'+badge.id+'"]')?.focus();
    reveal(document.querySelector('.reward-card:focus-within .reward-art'),{distance:5});
    playCue(equipped?'select':'badge');
    notice(equipped?'Écusson retiré.':'Écusson équipé · '+badge.label);
  },
  territories:button=>toggleLayer('territories',button,territories),
  landmarks:button=>toggleLayer('landmarks',button,drawLandmarks),
  'add-dog':()=>openDogForm(),
  'share-dog':button=>shareDog(me?.dogs.find(dog=>dog.id===Number(button.dataset.dogId))),
  'add-friend':async button=>{
    if(!incomingFriend) return;
    button.disabled=true;
    const friend=incomingFriend;
    const chosen=$('#friend-dog')?.value;
    try {
      me??=await api('auth/demo','POST');
      me=await api('friends','POST',{friend,dogId:chosen??me.dogs[0]?.id});
    } finally { button.disabled=false; }
    incomingFriend=undefined;
    history.replaceState(null,'','#community');
    sync();
    notice(friend.name+' fait maintenant partie du carnet.');
  },
  'view-friend':button=>{
    const entry=me?.friends?.find(item=>item.dogId===Number(button.dataset.dogId)&&item.friend.id===button.dataset.id);
    if(!entry) return;
    modal('Fiche d’un ami',friendCard(entry.friend)+'<div class="actions friend-share-actions">'+
      '<button class="button outline" data-action="remove-friend" data-id="'+entry.friend.id+'" data-dog-id="'+entry.dogId+'">Retirer du carnet</button></div>');
  },
  'remove-friend':async button=>{
    me=await api('friends','DELETE',{dogId:button.dataset.dogId,id:button.dataset.id});
    $('#dialog').close();
    sync();
    notice('Fiche retirée du carnet.');
  },
  'edit-dog':button=>{
    const dog=me?.dogs.find(item=>item.id===Number(button.dataset.dogId));
    if(dog) openDogForm(dog);
  },
  'select-dog':button=>{
    const dog=me?.dogs.find(item=>item.id===Number(button.dataset.dogId));
    if(!dog||button.getAttribute('aria-pressed')==='true') return;
    selectedDog=dog.id;
    render();
    reveal($('.dog-profile-avatar'),{distance:4});
    playCue('open');
    document.querySelector('[data-action="select-dog"][data-dog-id="'+dog.id+'"]')?.focus({preventScroll:true});
  },
  start,pause,
  'demo-step':()=>{stopDemoPlayback();return demoStep(true);},'demo-autoplay':toggleDemoPlayback,
  finish:confirmFinish,'finish-confirm':finish,mark,
  history:button=>showHistory(button.dataset.id),
  'recap-close':closeRecap,
  'history-share':()=>currentRecap&&openReport(walkReport(currentRecap,me.demo)),
  'progress-share':()=>me?.walks.length&&openReport(accountProgress()),
  'history-delete':button=>modal('Supprimer cette sortie','<p>La sortie et son tracé seront retirés de votre historique.</p>'+
    '<button class="button outline danger" data-action="history-confirm" data-id="'+escape(button.dataset.id)+'">Supprimer la sortie</button>'),
  'history-confirm':async button=>{
    me=await api('walks/'+button.dataset.id,'DELETE');
    $('#dialog').close();
    sync();
    $('[data-action="history"], [data-action="start"]')?.focus({preventScroll:true});
    notice('Sortie supprimée.');
  },
  sounds:()=>{setSoundsEnabled(!soundsEnabled());syncSounds();},
  'sound-preview':()=>playCue('select',true),
  music:()=>{setMusicEnabled(!musicEnabled());syncSounds();},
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
    '<p>Cette action efface aussi les photos conservées dans ce navigateur. Elle efface vos chiens, vos promenades et vos empreintes '+(hosted?'du navigateur.':'de ce serveur.')+'</p>'+
    action('delete-confirm','Supprimer définitivement','outline danger')),
  'delete-confirm':()=>clearSession(true)
};
function toggleLayer(layer,button,draw) {
  playCue('select');
  layers[layer]=!layers[layer];
  button.setAttribute('aria-pressed',layers[layer]);
  button.classList.toggle('selected',layers[layer]);
  mapStatus();
  return draw();
}
document.addEventListener('visibilitychange',()=>{if(document.hidden) stopDemoPlayback();});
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
    if(mode==='friend-link') {
      const friend=friendFromLink(data.url);
      if(!friend) throw new Error('Ce lien ne contient pas de fiche WOOF valide.');
      incomingFriend=friend;
      render();
      $('.friend-incoming button')?.focus();
      return;
    }
    if(mode==='dog-edit') {
      const {id,...fields}=data;
      me=await api('dogs/'+encodeURIComponent(id),'PATCH',fields);
      selectedDog=Number(id);
    } else if(mode==='dog') {
      me=await api('dogs','POST',data);
      selectedDog=me.dogs.at(-1).id;
    } else {
      me=await api('auth/'+mode,'POST',data);
    }
    $('#dialog').close();
    sync();
    if(mode==='register') nav('dogs');
    if(mode==='dog'||mode==='dog-edit') {
      playCue('saved');
      notice('Fiche enregistrée.');
    }
  } catch(error) {form.querySelector('.form-error').textContent=error.message;}
  finally {button.disabled=false;}
});
window.addEventListener('popstate',()=>{
  if(hosted&&location.hash.startsWith('#ami=')) incomingFriend=friendFromHash(location.hash);
  const next=pageFromHash();
  if(next!==page&&location.hash!=='#content') nav(next,false);
  else if(next==='community') render();
});
window.addEventListener('beforeunload',event=>{
  if(draft&&!hosted){event.preventDefault();event.returnValue='';}
});
const directory=mountDirectory({map,leaflet:L,initialCity:defaultCity,
  locate:async()=>fix(await oneFix()),chooseCity:()=>citySearch?.open()});
const outingPanel=mountOutingPanel({getCity:()=>localOutingOrigin||selectedCity,onShow:showOuting,onChooseCity:()=>citySearch.open(),
  onLocate:async()=>fix(await oneFix())});
icons();
syncSounds();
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
