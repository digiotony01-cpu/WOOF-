import {friendNetwork} from './friend-network.js?v=72';
import {adventureCalendar,dailyWalkGoal} from './daily-adventures.js?v=80';
import {bindRefugeWalks,refugeWalks} from './refuge-walks.js?v=48';
import {ownershipOrder,personalTerritories,territoryMap} from './territory-map.js?v=62';
import {dogCosmetics,dogShopItems,panoramaShopItems,shopItems} from './dog-cosmetics.js?v=74';
import {markedArea,walkTrophies} from './walk-trophies.js?v=61';
import {nativeLocation,publicWoofBase} from './native-location.js?v=48';
import {mountLiveFriends} from './live-friends.js?v=58';
import {mountMapExplore} from './map-explore.js?v=93';
import {mountExploreFullscreen} from './explore-fullscreen.js?v=48';
import {clearExperiences,experiencesState} from './experience-data.js?v=48';
import {mountSensoryMap} from './sensory-map.js?v=48';
import {fieldChallenges} from './field-challenges.js?v=48';
import {buildPilotReport,clearPilotMeasures,recordPilotMeasure} from './pilot.js?v=48';
import {reportOptions,mountShareStudio} from './share-studio.js?v=75';
import {mountPhotos} from './photo-ui.js?v=65';
import {addPhoto,createPhotoUrls,PHOTO_ACCEPT,photoAccountKey,clearPhotos,listPhotos,restorePhotos} from './photo-store.js?v=48';
import {cityPresets, cityLandmarks, mountCitySearch} from './places.js?v=62';
import {mountOutingPanel} from './outing-panel.js?v=48';
import {findOutings,getOuting,outingFilters} from './outings.js?v=79';
import {fetchOfficialOuting,outingAccessLabel,outingConditions,outingDirections,outingSourceLabel} from './outing-details.js?v=79';
import {loadSavedTrace,outingTrack} from './traced-outings.js?v=48';
import {downloadFile,downloadGpx,parseGpx} from './gpx.js?v=48';
import {parseBackup} from './backup.js?v=74';
import {includeBackupPhotos,matchBackupPhotos,maxBackupMB} from './backup-photos.js?v=48';
import {publicOutingId,readWalkLink,shortChallenge,shortWalkStats,walkLink} from './walk-links.js?v=48';
import {cleanWalkTitle,filterWalkHistory,historyPeriods,walkTitleLimit} from './walk-history.js?v=48';
import {createLiveTrack,followRoute,plannedRouteColor,plannedRouteWaypoints,prepareRoute,reusableRoutes,splitTrack} from './route-guide.js?v=93';
import {averageWalkSpeed,canShareData,duoReport,renderReport,formatWalkDistance as km,progressReport,walkReport} from './share-walk.js?v=75';
import {getAdventureProgress,getExpeditionProgress} from './adventures.js?v=48';
import {adventureRewardsPanel,dogRewardCollection,panoramaRewardCollection,renderAdventurePage,renderAdventureDetail,renderGpsWeek,rewardCollection,trophyGallery,updateAdventureCard} from './adventure-ui.js?v=94';
import {dogForm as renderDogForm,dogShopPreview,compareDogCards,friendCard,publicDog,renderDogCard,renderDogs,renderFriends} from './dogs-ui.js?v=82';
import {cleanFriend,dogTraits,friendFromHash,friendFromLink,friendLink,makeFriendPortrait} from './dog-friends.js?v=74';
import {renderHelp, bindHelp} from './help-ui.js?v=86';
import {bindSupport,supportCityPreferenceKey,supportPage} from './support-ui.js?v=91';
import {createMapCompanion,companionAccuracyText} from './companion-map.js?v=93';
import {followCameraOffset,locationFreshness,mapPose,walkCameraBias} from './map-motion.js?v=95';
import {motionAllowed,musicEnabled,playCue,reveal,setMusicEnabled,setSoundsEnabled,setSoundsVolume,soundAvailable,soundsEnabled,soundsVolume} from './feedback.js?v=48';
import {mountWalkReplay} from './walk-replay.js?v=48';
import {mountWalkRelief} from './walk-relief.js?v=93';
import {isInstalled,mascotWelcome,requestInstall} from './launch.js?v=83';
import {createAutomaticRelease,createReleaseCheck,releaseReloadUrl} from './release-update.js?v=89';
import {mountSeasonalPanorama} from './seasonal-panorama.js?v=73';
import {mountDirectory} from './directory.js?v=78';
import {reportStyles,rewardGain,rewardProgress} from './rewards.js?v=81';
import {footprintStatus,minSpacingMeters,minWalkMeters,pointDistance as meters,territoryDiameters,trackPointCount,validPosition} from './footprint.js?v=48';
import {gpsWeekGoal,gpsWeekProgress} from './gps-week.js?v=48';
import {canAutoResumeGps,classifyFix,gpsMode,isSimulatedWalk,pauseGps,recoverGps,simulationMode,walkElapsed} from './gps-session.js?v=95';
import {renderSosAlerts,mountSosAlerts,openSosReport} from './sos-alerts.js?v=48';
const hosted = document.documentElement.dataset.mode === 'hosted';
const {demoApi,localProfileKey} = hosted ? await import('./demo.js?v=93') : {};
const {localWalkApi} = hosted ? await import('./walk-storage.js?v=93') : {};
const $ = selector => document.querySelector(selector);
const L = window.L;
const appleMobile=/iPhone|iPad|iPod/i.test(navigator.userAgent)||
  (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const installLabel='Ajouter WOOF sur mon téléphone';
const defaultCity = cityPresets[0];
const pilotCity=new URLSearchParams(location.search).get('pilote')==='paris'?
  cityPresets.find(city=>city.id==='75056'):undefined;
const cityPreferenceKey='woof-home-sector';
function restoredCity() {
  try {
    const city=JSON.parse(localStorage.getItem(cityPreferenceKey));
    if(typeof city?.name==='string'&&city.name.length<=100&&validPosition(city)) {
      return cityPresets.find(preset=>preset.id===city.id)??city;
    }
  } catch {}
}
let homeCity=pilotCity??restoredCity();
const openingCity=homeCity??defaultCity;
const walkCities = cityPresets.filter(city=>city.samplePath?.length>1);
const routeCity = id => walkCities.find(city=>city.id===id) || walkCities[0];
const examples = [
  [46.2124,6.1584,'owned'],[46.2144,6.1595,'owned'],[46.2103,6.1573,'owned'],
  [46.2127,6.1551,'contested'],[46.2106,6.1537,'other'],[46.2085,6.1524,'other'],
  [46.2061,6.1617,'other'],[46.2082,6.1627,'other'],[46.2017,6.1373,'owned']
];
const pages={'walk-recap':'Récapitulatif de la balade',map:'Explorer',adventures:'Aventures',album:'Album',community:'Amis',walk:'Balade',sos:'SOS et entraide',dogs:'Mon chien',settings:'Paramètres',soutenir:'Dons et abonnements',experiences:'Expériences','test-3d':'Test 3D',mascotte:'Aperçu de l’accueil'};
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
const date = n => new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeStyle:'short'}).format(n);
const timer = ms => Math.floor(Math.max(0,ms)/60_000)+':'+String(Math.floor(Math.max(0,ms)/1000)%60).padStart(2,'0');

const adventureSections={
  trophies:['Trophées','shield','Retrouve les badges gagnés pendant tes balades.'],
  challenges:['Défis','compass','Gagne des points avec les missions et les sorties GPS.'],
  shop:['Boutique','sparkles','Essaie des titres, cadres et fonds sur la fiche de ton chien.'],
  experiences:['Expériences','paw-print','Découvre les promenades proposées par les refuges.'],
};
function adventureSection() {
  const match=location.hash.match(/^#adventures\/([a-z]+)$/);
  return match&&Object.hasOwn(adventureSections,match[1])?match[1]:null;
}
function exploreSection() {
  const match=location.hash.match(/^#map\/(territories|services|routes)$/);
  return match?.[1]??'menu';
}
function recapId() {
  return location.hash.match(/^#walk-recap\/([a-z0-9_-]+)$/i)?.[1];
}
let dogPhotosReturn='dogs';
function dogAlbumId() {return Number(location.hash.match(/^#dogs\/photos\/([1-9]\d*)$/)?.[1])||null;}
function fullHistory() {return location.hash==='#dogs/history';}
function friendsSection() {
  if(location.hash.startsWith('#ami=')) return 'find';
  return location.hash.match(/^#community\/(buddies|find)$/)?.[1];
}
function pageFromHash() {
  const route=location.hash.slice(1);
  if(adventureSection()) return 'adventures';
  if(friendsSection()) return 'community';
  if(recapId()) return 'walk-recap';
  if(fullHistory()||dogAlbumId()) return 'dogs';
  if(exploreSection()!=='menu') return 'map';
  if(hosted&&route.startsWith('ami=')) return 'community';
  if(hosted&&/^sos=[a-f0-9]{32}$/.test(route)) return 'sos';
  if(route.startsWith('relais=')) return 'experiences';
  if(route==='mascotte'&&new URLSearchParams(location.search).get('mascotte')!=='apercu') return 'walk';
  return Object.hasOwn(pages,route)?route:'walk';
}

let me=null, page=pageFromHash(), layers={territories:true,landmarks:true}, draft=null, watch=null, last=null;
let exploreGpsHidden=false,exploreGpsRequest;
let incomingFriend=hosted?friendFromHash(location.hash):undefined;
let tileError=false, noticeTimer, refreshVersion=0, activeMap, walkTrace, markReplay, openingWalk;
let selectedCity=openingCity;
let localOutingOrigin=null,homeFix=null;
let homeDuration='', homeQuiet=false, homeChoice, homePositionRequest;
let selectedRoute=routeCity(localStorage.getItem('woof-walk-city')).id;
let selectedDog=null, extraWalkDogs=[], choosingWalkDogs=false, savingWalk=false, currentRecap=null, lastCelebratedMark=null;
const releaseCheck=hosted&&!globalThis.Capacitor?.isNativePlatform?.()
  ?createReleaseCheck(document.documentElement.dataset.build??document.documentElement.dataset.release,{onChange:renderReleasePrompt}):null;
const scheduleAutomaticRelease=releaseCheck?createAutomaticRelease({
  current:document.documentElement.dataset.build??document.documentElement.dataset.release,state:()=>releaseCheck.state,
  canApply:automaticReleaseAllowed,reload:reloadRelease,
  startedFromUpdate:new URLSearchParams(location.search).has('woof-reload'),
}):()=>false;
let releaseReloading=false;
let demoPlayback=false, demoTimer=null;
let gpsFix=null,gpsSignal='searching',gpsIssue,walkCompanion=null,walkRelief,walkPose,shownPositionStale=false;
const plannedKey='woof-planned-outing';
const shopGoalKey='woof-shop-goal';
const nextPhotoWalkKey='woof-walk-photos-next';
let temporaryPhotoWalk;
const invitationKey='woof-invitation';
const ownResultKey='woof-invitation-result';
const friendResultKey='woof-invitation-friend';
let incomingWalkLink;
const pageOffsets=new Map();
if('scrollRestoration' in history) history.scrollRestoration='manual';
let latestRecap, historySearching=false;
let historyDog=null, historyPeriod='all', historyFavoritesOnly=false, historyQuery='';
let chosenMode=gpsMode, plannedOuting=hosted?readPlannedOuting():undefined, checkpointTimer, checkpointDelay, watchGeneration=0, nextGpsProbe=0;
const checkpointInterval=4000;
let walkTiles,walkTerritories,pendingTerritory,testTerritory,walkApproximate,walkHasLocation;
let guidePlan, guideGeometry, guideHint, followWalkCamera=true;
let keepScreenOn=false, screenLock, screenRequest, screenHoldFailed=false, gpsResumeTask, nativeTimer, nativeReadTask;
const screenPreferenceKey='woof-screen-hold';
let preferScreenOn=localStorage.getItem(screenPreferenceKey)==='yes';
const recorderId=hosted?id():undefined;
const isSimulation=walk=>isSimulatedWalk(walk,Boolean(me?.demo));
const localGps=()=>hosted&&draft?.mode===gpsMode;
const deviceGps=()=>localGps()&&draft.native&&nativeLocation;
const demoCompanion={name:hosted?'Shadow':'Moka',avatar:'sun',color:'sun'};
let mapStyle=localStorage.getItem('woof-map-style')==='plan'?'plan':'terrain';
let avatarMode=localStorage.getItem('woof-map-avatar')==='person'?'person':'dog';
const map=L.map('map',{zoomControl:false,zoomSnap:.5}).setView(cityView(selectedCity),selectedCity.zoom);
const cityDialog=$('#city-dialog');
const citySearch=cityDialog ? mountCitySearch(cityDialog,{onSelect:chooseHomeCity}) : null;
L.control.zoom({position:'topright',zoomInTitle:'Agrandir la carte',zoomOutTitle:'Réduire la carte'}).addTo(map);
L.control.scale({imperial:false,position:'bottomright'}).addTo(map);
const mapCompanion=createMapCompanion(map,{leaflet:L,figureModel:'moka'});
const zones=L.featureGroup().addTo(map), poi=L.featureGroup().addTo(map);
const mapTrace=createLiveTrack(L.layerGroup().addTo(map),L);
const outingMarkers=L.featureGroup().addTo(map), friendLayers=L.featureGroup().addTo(map);
const sensoryLayers=L.featureGroup().addTo(map);
let exploringMap=false;
const mapExplore=mountMapExplore({map,motionAllowed,playCue,
  groups:[{group:zones,kind:'zone'},{group:poi,kind:'place'},{group:outingMarkers,kind:'outing'},
    {group:friendLayers,kind:'friend'},{group:sensoryLayers,kind:'sense'}],
  onMode(active) {
    exploringMap=active;
    applyMapStyle();
    mapStatus();
    updateCompanions(false);
    if(!active) requestAnimationFrame(()=>{if(page==='map') map.invalidateSize({debounceMoveend:true});});
  },
  onOutingDetails:id=>openPublicOuting(id,{shownOnMap:true}).catch(error=>notice(error.message)),
});
const exploreFullscreen=mountExploreFullscreen({onResize:()=>{
  if(exploringMap) mapExplore.resize();
  else map.invalidateSize({debounceMoveend:true});
}});
function tiles(target) {
  const layer=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
    maxNativeZoom:19,maxZoom:20,updateWhenIdle:true,updateWhenZooming:false,
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  });
  return target?layer.addTo(target):layer;
}
const base=tiles();
function setTheme(theme) {
  document.documentElement.dataset.theme=theme;
  $('meta[name="theme-color"]').content=theme==='dark'?'#102722':'#f3f5ef';
  localStorage.setItem('woof-theme',theme);
  mapStatus();
}
function mapStatus(){
  const count=cityLandmarks[selectedCity.id]?.length||0;
  const detail=layers.landmarks?(count?count+' repères sélectionnés':'Aucun repère WOOF dans cette commune'):'';
  const mode=(!me||me.demo)?'Zones de démonstration':'Carte interactive';
  $('#map-status').textContent=tileError&&!exploringMap?'Fond de carte indisponible':[mode,detail].filter(Boolean).join(' · ');
}
base.on('tileerror',()=>{tileError=true;mapStatus();});
base.on('tileload',()=>{if(tileError){tileError=false;mapStatus();}});
mapStatus();
updateArea(homeCity||!hosted?selectedCity.name:'Secteur de démo · '+selectedCity.name);
function drawLandmarks(){
  poi.clearLayers();
  if (!layers.landmarks) return;
  for (const [lat,lng,name] of cityLandmarks[selectedCity.id]||[]) {
    L.circleMarker([lat,lng],{radius:7,color:'#fff',weight:2,fillColor:'#c15337',fillOpacity:1}).bindTooltip(name)
      .bindPopup(name).addTo(poi);
  }
}
drawLandmarks();
function territoryCircle(lat,lng,diameter,kind,label) {
  const color={owned:'#2d50d8',other:'#228c7f',contested:'#ca462b'}[kind];
  L.circle([lat,lng],{radius:diameter/2,color,weight:2,fillOpacity:.33,dashArray:kind==='contested'?'4 3':null,
    className:'map-territory map-territory--'+kind})
    .bindPopup(label).addTo(zones);
}
async function api(path,method='GET',data) {
  if (hosted) return localWalkApi(path,method,data);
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
let shownTerritories;
let explorerTerritories, sharedExplorerMarks=[], sharedWalkMarks=[];
function syncPrivateTerritories() {
  explorerTerritories??=territoryMap(map,L);
  const marks=layers.territories?personalTerritories([...(me?.walks??[]),draft]):[];
  explorerTerritories.update(ownershipOrder(marks,layers.territories&&me?.game?sharedExplorerMarks:[]));
}
async function territories() {
  const version=++refreshVersion;
  syncPrivateTerritories();
  if(page!=='map'||exploreSection()!=='territories') return;
  if (!layers.territories || (me&&!me.game)) {
    if(shownTerritories!==undefined) zones.clearLayers();
    shownTerritories=undefined;
    $('#cell-count').textContent='0';
    return;
  }
  let records=[];
  if (me) {
    try {
      const b=map.getBounds();
      if(!hosted) records=await api('territories?bounds='+[b.getSouth(),b.getWest(),b.getNorth(),b.getEast()].join(','));
      if(hosted&&map.getZoom()>=14) {
        const {lat,lng}=map.getCenter();
        const shared=await publicTerritoryRequest({lat,lng}).catch(()=>null);
        if(shared&&version===refreshVersion) sharedExplorerMarks=shared.marks;
      }
    } catch {
      if(version===refreshVersion) $('#map-status').textContent='Territoires indisponibles';
      return;
    }
  }
  if(version!==refreshVersion) return;
  syncPrivateTerritories();
  const showExamples=!hosted&&(!me||me.demo)&&selectedCity.id===defaultCity.id;
  const key=JSON.stringify([showExamples,records]);
  if(key===shownTerritories) return;
  shownTerritories=key;
  zones.clearLayers();
  if(showExamples) {
    for(const [lat,lng,kind] of examples) territoryCircle(lat,lng,10,kind,'Zone fictive · 10 m de diamètre');
  }
  for (const record of records) {
    let {lat,lng,diameter}=record;
    // Older servers provide a cell boundary and keep the original position private.
    if(!validPosition(record)&&record.boundary?.length) {
      const corners=record.boundary;
      lat=corners.reduce((sum,point)=>sum+point[0],0)/corners.length;
      lng=corners.reduce((sum,point)=>sum+point[1],0)/corners.length;
    }
    if(!validPosition({lat,lng})) continue;
    if(!Object.values(territoryDiameters).includes(diameter)) diameter=territoryDiameters.busy;
    territoryCircle(lat,lng,diameter,record.contested?'contested':record.mine?'owned':'other',
      (record.mine?'Votre zone':'Autre joueur')+(record.contested?' · Contestée':'')+
      (Number.isFinite(record.score)?' · '+record.score+' pts':'')+' · '+diameter+' m de diamètre');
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
function automaticReleaseAllowed() {
  return Boolean(me&&!document.hidden&&page==='walk'&&chosenMode===gpsMode&&!draft&&!savingWalk&&!currentRecap&&
    !choosingWalkDogs&&!$('dialog[open], [data-photo-saving], #live-banner:not([hidden])'));
}
function reloadRelease() {
  if(releaseReloading) return;
  releaseReloading=true;
  location.replace(releaseReloadUrl(location.href));
}
function renderReleasePrompt() {
  if(!releaseCheck) return;
  const {phase,available}=releaseCheck.state;
  const walkInProgress=Boolean(draft||savingWalk);
  const scheduled=scheduleAutomaticRelease();
  const banner=$('#release-banner');
  const message='Une mise à jour de WOOF est disponible.';
  if(banner) {
    banner.hidden=scheduled||!available||walkInProgress||['settings','sos','walk-recap'].includes(page);
    if(available&&banner.firstElementChild.textContent!==message) banner.firstElementChild.textContent=message;
  }
  const status=$('#release-status');
  if(!status) return;
  const statuses={
    checking:'Vérification en cours…',
    current:'WOOF est à jour.',
    unavailable:'Vérification indisponible. Réessaie avec une connexion.',
    available:walkInProgress?'Termine et sauvegarde ta balade pour mettre WOOF à jour.':message,
  };
  status.textContent=statuses[phase]??'';
  $('#release-check').disabled=phase==='checking';
  $('#release-apply').hidden=!available;
  $('#release-apply').disabled=phase==='checking'||walkInProgress;
}
async function applyRelease() {
  if(!releaseCheck?.state.available||draft||savingWalk||$('dialog[open]')) return;
  const {phase,available}=await releaseCheck.check(true);
  if(phase==='unavailable') {
    notice('La connexion est nécessaire pour mettre WOOF à jour.');
    return;
  }
  if(available&&!draft&&!savingWalk&&!$('dialog[open]')) reloadRelease();
}
function sync() {
  $('#account-label').textContent=hosted?'Mon espace':me?.demo?'Démo':me?'Mon compte':'Connexion';
  $('#walk-count').textContent=me?.adventureStats?.walkCount??me?.walks.length??0;
  mapStatus();
  render();
  territories();
}
function nav(next,{updateUrl=true,restore=false}={}) {
  if(next===page) {
    if(updateUrl&&next==='community'&&friendsSection()) openFriendsSection();
    if(updateUrl&&next==='dogs'&&(fullHistory()||dogAlbumId())) openDogHistory(false);
    if(updateUrl&&next==='map'&&exploreSection()!=='menu') openExploreSection('menu');
    if(updateUrl&&next==='adventures'&&adventureSection()) openAdventureSection();
    return;
  }
  if(page==='map') {
    exploreFullscreen.close({restoreFocus:false});
    mapExplore.close();
  }
  pageOffsets.set(page,window.scrollY||0);
  const quietNavigation=next==='sos'||page==='sos';
  if(updateUrl) history.pushState(null,'','#'+next);
  page=next;
  render();
  if(updateUrl&&!quietNavigation) {
    playCue('select');
    reveal($('nav button[aria-current="page"] > i'),{distance:3});
  }
  if(page==='map') {
    reveal($('.map-heading'));
  } else {
    reveal($('.detail-head'));
    if(page==='walk') {
      reveal($('.walk-start-button, .walk-session-head'),{delay:35});
    } else if(page==='sos') {
      reveal($('.help-services'),{delay:25,distance:3});
    } else if(page==='adventures') {
      const cards=document.querySelectorAll('.expedition-card');
      cards.forEach((card,index)=>reveal(card,{delay:45+index*35}));
    } else {
      reveal($('.stack > :first-child'),{delay:30});
    }
  }
  window.scrollTo({top:restore?pageOffsets.get(next)??0:0,behavior:'instant'});
  const title=$(page==='map'?'#map-page h1':'#detail-page h1');
  if(title) {
    title.tabIndex=-1;
    title.focus({preventScroll:true});
  }
}
function updateAdventureTeaser() {
  const week=hosted?gpsWeekProgress(me):undefined;
  const dog=week?.dogs.find(dog=>dog.id===(draft?.dog??selectedDog))??week?.dogs[0];
  if(hosted&&!dog) {
    $('#adventure-teaser-title').textContent='Ta première sortie';
    $('#adventure-next').textContent=me?.walks.some(walk=>walk.mode===gpsMode)?'Retrouve tes balades enregistrées.':'Une courte balade suffit pour commencer.';
    const link=$('#adventure-open'), progress=$('#adventure-progress');
    link.removeAttribute('data-action');
    link.dataset.page='walk';
    link.textContent='Mes balades';
    progress.value=0;
    progress.hidden=true;
    $('#adventure-total').hidden=true;
    return;
  }
  $('#adventure-progress').hidden=false;
  $('#adventure-total').hidden=false;
  updateAdventureCard(getExpeditionProgress(me),dog);
}
let disposePhotos, mountedWalkPhotos, disposeRecap, disposeHelp, disposeSupport, historyVersion=0;
let walkCompanionScene;
function render() {
  restorePanorama();
  renderReleasePrompt();
  const showCompanion=page==='test-3d';
  if(!showCompanion) {
    walkCompanionScene?.controller.abort();
    walkCompanionScene=undefined;
  }
  const scope=photoAccountKey(me,{hosted});
  const beforeWalk=page==='walk'&&hosted&&!draft&&chosenMode===gpsMode;
  const photoWalkId=page==='walk'&&scope?(draft?.id??(beforeWalk?photoWalkForNext(true):undefined)):undefined;
  const keepWalkPhotos=photoWalkId&&mountedWalkPhotos?.id===photoWalkId&&
    mountedWalkPhotos.scope===scope&&mountedWalkPhotos.beforeWalk===beforeWalk;
  if(!keepWalkPhotos) {
    disposePhotos?.();
    disposePhotos=null;
    mountedWalkPhotos=null;
  }
  disposeHelp?.();
  disposeHelp=null;
  disposeSupport?.();
  disposeSupport=null;
  clearRecap();
  if(page==='map') {
    mascotWelcome.mount(null);
    updateAdventureTeaser();
    renderHomeOuting();
  }
  for(const el of document.querySelectorAll('nav [data-page],.rail-settings,.top-actions [data-page]')) {
    if(el.dataset.page===page) el.setAttribute('aria-current','page'); else el.removeAttribute('aria-current');
  }
  document.body.dataset.woofPage=page;
  const panoramaIndex=panoramaPages.indexOf(page);
  document.body.toggleAttribute('data-panorama',panoramaIndex>=0&&(page!=='walk'||!draft));
  document.body.style.setProperty('--woof-pan-x',Math.max(0,panoramaIndex)*25+'%');
  $('#map-page').hidden=page!=='map';
  $('#detail-page').hidden=page==='map';
  if(page!=='map') directory.close();
  if((page!=='map'||exploreSection()!=='territories')&&map.hasLayer(base)) base.remove();
  document.body.toggleAttribute('data-walk-active',page==='walk'&&!!draft);
  document.body.toggleAttribute('data-walk-home',page==='walk'&&hosted&&!draft&&chosenMode===gpsMode);
  document.body.toggleAttribute('data-walk-fullscreen',page==='walk'&&localGps());
  if(page!=='walk') stopDemoPlayback();
  if(activeMap) {
    walkRelief?.close();
    walkRelief=undefined;
    cancelTerritory();
    walkCompanion?.destroy();
    activeMap.remove();
    walkCompanion=activeMap=walkTrace=null;
  }
  updateActiveWalk();
  applyMapStyle();
  if(page==='map') {
    const view=exploreSection();
    if(view!=='territories') mapExplore.close();
    document.body.dataset.exploreView=view;
    $('#explore-view-title').textContent={services:'Lieux utiles',routes:'Idées de balade',territories:'Explorer la carte'}[view]??'';
    $('#home-outing').closest('section').hidden=view!=='routes';
    $('#outing-panel').hidden=view!=='routes';
    const locationPrompt=$('#explore-gps-permission');
    if(locationPrompt) locationPrompt.hidden=view!=='territories'||exploreGpsHidden;
    if(view==='services') {
      if($('#directory-panel').hidden) directory.open();
    } else directory.close();
    if(view==='territories') requestAnimationFrame(()=>{
      if(page==='map'&&exploreSection()==='territories') {
        map.invalidateSize();
        if(!map.hasLayer(base)) base.addTo(map);
        territories();
      }
    });
    return;
  }
  delete document.body.dataset.exploreView;
  mapCompanion.clear();
  $('#detail-page').dataset.section=page;
  const renderers={album:()=>'<header class="album-cover album-feature"><img src="walk-album-1100.webp?v=48" srcset="walk-album-640.webp?v=48 640w, walk-album-1100.webp?v=48 1100w" sizes="(max-width: 690px) calc(100vw - 26px), 1050px" alt="" width="1100" height="733" decoding="async"><h1>Balades<br>en images<span>.</span></h1>'+
    (hosted?action('album-camera','Prendre une photo','bright','camera'):'')+'</header>'+
    (scope?'<section class="panel photo-panel" id="photos-album"></section>':guest('Ouvre ta démo ou ton compte pour créer ton album.')),walk:walkPage,'walk-recap':()=>'<section id="walk-detail" class="panel walk-summary standalone-recap" aria-labelledby="walk-recap-title"></section>',dogs:dogsPage,settings:settingsPage,'test-3d':walkCompanionPreview,
    adventures:adventurePage,
    experiences:refugeWalks,
    soutenir:()=>supportPage(Boolean(globalThis.Capacitor?.isNativePlatform?.())),
    community:()=>hosted?friendsPage():'<section class="panel"><h2>Les amis de ton chien</h2><p class="muted">Le carnet d’amis est disponible dans la démo.</p></section>',
    sos:()=>renderHelp(hosted?renderSosAlerts():''),mascotte:mascotPreviewPage};
  const heading=page==='album'||page==='walk-recap'||page==='walk'&&hosted&&(!draft&&chosenMode===gpsMode||localGps())?'':'<div class="detail-head"><h1>'+(page==='adventures'&&adventureSection()?adventureSections[adventureSection()][0]:pages[page])+'</h1></div>';
  $('#detail-page').innerHTML=heading+'<div class="stack">'+renderers[page]()+'</div>';
  icons($('#detail-page'));
  mascotWelcome.mount($('[data-mascot-welcome]'));
  if(page==='walk-recap'&&me) {
    const id=recapId();
    if(latestRecap?.walk.id===id) renderWalkRecap(latestRecap.walk,latestRecap.options);
    else if(id) void showHistory(id).catch(error=>notice(error.message));
  }
  if(page==='adventures'&&adventureSection()==='trophies'&&scope) {
    const gallery=$('.walk-trophy-gallery'), profile=me;
    void listPhotos(scope).then(photos=>{
      if(!gallery?.isConnected||profile!==me||!photos.some(photo=>photo.walkId)) return;
      const template=document.createElement('template');
      template.innerHTML=trophyGallery(walkTrophies(profile,photos),profile?.rewards?.awards);
      const replacement=template.content.firstElementChild;
      gallery.querySelectorAll('details').forEach((group,index)=>{
        replacement.querySelectorAll('details')[index].open=group.open;
      });
      gallery.replaceWith(replacement);
      icons(replacement);
    }).catch(()=>{});
  }
  const companionHost=$('.walk-companion-stage');
  if(companionHost&&walkCompanionScene) companionHost.replaceWith(walkCompanionScene.host);
  else if(companionHost) {
    const controller=new AbortController();
    walkCompanionScene={host:companionHost,controller};
    import('./walk-companion.js?v=93').then(({mountWalkCompanion})=>
      mountWalkCompanion(companionHost,controller.signal)).catch(()=>{});
  }
  if(page==='community') void refreshFriendNetwork();
  if(page==='settings') {
    syncSounds();
    renderReleasePrompt();
  }
  if(page==='album'&&scope) disposePhotos=mountPhotos($('#photos-album'),{scope,album:true,storyForPhoto});
  if(page==='dogs'&&me&&!fullHistory()&&!dogAlbumId()) {
    const dog=me.dogs.find(d=>d.id===selectedDog)||me.dogs[0];
    const profile=$('.dog-profile');
    if(dog&&profile&&hosted&&me.game) {
      const current=me;
      const centers=personalTerritories(me.walks).filter(mark=>mark.dogId===dog.id&&mark.publicId&&validPosition(mark));
      const coverage=[];
      for(const mark of centers.sort((a,b)=>b.at-a.at)) {
        if(coverage.every(center=>meters(mark,center)>2000)) coverage.push(mark);
        if(coverage.length===12) break;
      }
      void Promise.allSettled(coverage.map(({lat,lng})=>publicTerritoryRequest({lat,lng}))).then(results=>{
        if(me!==current||!profile.isConnected) return;
        const known=new Map(sharedExplorerMarks.map(mark=>[mark.id,mark]));
        for(const result of results) if(result.status==='fulfilled') {
          for(const mark of result.value.marks) known.set(mark.id,mark);
        }
        sharedExplorerMarks=[...known.values()];
        profile.querySelector('.dog-territory-area strong').textContent=
          new Intl.NumberFormat('fr-FR').format(measuredDogTerritory(dog.id))+' m²';
      });
    }
  }
  if(scope&&(page==='dogs'||page==='community')) {
    const buttons=[...document.querySelectorAll('.dog-portrait-trigger')];
    if(buttons.length) {
      const urls=createPhotoUrls();
      disposePhotos=()=>urls.clear();
      for(const button of buttons) {
        const dogId=Number(button.dataset.dogId);
        void listPhotos(scope,{dogId,walkId:null}).then(([photo])=>{
          if(!photo||!button.isConnected) return;
          const img=document.createElement('img');
          img.className='dog-portrait-image';
          img.alt='';
          img.src=urls.url(photo);
          button.append(img);
        }).catch(()=>{});
      }
    }
  }
  if(page==='dogs'&&scope&&dogAlbumId()&&$('#dog-album')) {
    const dogId=dogAlbumId();
    const walks=new Set(me.walks.filter(walk=>(walk.dogIds??[walk.dog]).includes(dogId)).map(walk=>walk.id));
    disposePhotos=mountPhotos($('#dog-album'),{scope,album:true,storyForPhoto,
      selectPhotos:photo=>photo.walkId!==null&&(photo.dogId===dogId||walks.has(photo.walkId))});
  }
  if(photoWalkId) {
    const section=keepWalkPhotos?mountedWalkPhotos.section:document.createElement('section');
    section.className='photo-panel walk-photo-panel'+(beforeWalk?' walk-next-photos':'');
    section.hidden=beforeWalk||localGps();
    $('.walk-panel').append(section);
    if(!keepWalkPhotos) {
      disposePhotos=mountPhotos(section,{scope,dogId:draft?.dog,walkId:photoWalkId,beforeWalk,
        onSaveMessage:message=>{if(section.hidden) notice(message);}});
      mountedWalkPhotos={section,id:photoWalkId,scope,beforeWalk};
    }
  }
  if(page==='sos') {
    const releaseHelp=bindHelp($('#detail-page'));
    const releaseSos=hosted?mountSosAlerts($('[data-sos-local]'),{modal}):undefined;
    disposeHelp=()=>{releaseHelp?.();releaseSos?.();};
  }
  if(page==='soutenir') disposeSupport=bindSupport($('#detail-page'),{
    isNative:Boolean(globalThis.Capacitor?.isNativePlatform?.()),
    city:homeCity,
    locate:async()=>fix(await oneFix()),
    openDirectory:openRefugeDirectory,
  });
  if(page==='experiences'||page==='adventures'&&adventureSection()==='experiences') bindRefugeWalks($('#detail-page'));
  mountWalkMap();
  if(localGps()) refreshScreenHold();
  tick();
}
function measuredDogTerritory(dogId) {
  const local=personalTerritories(me.walks);
  const known=new Map([...sharedExplorerMarks,...sharedWalkMarks].map(mark=>[mark.id,mark]));
  return markedArea(ownershipOrder(local,[...known.values()]),dogId);
}
function dogsPage() {
  if(!me) return '<section class="panel dog-empty"><span class="dog-emblem dog-color-sun">'+icon('dog')+'</span>'+
    '<h2>Votre premier compagnon</h2><p class="muted">Crée sa fiche pour retrouver ses sorties, ses photos et ses aventures.</p>'+
    '<div class="actions">'+(hosted?action('add-local-dog','Ajouter mon chien','primary','dog'):
      action('account','Connexion','outline')+action('demo','Essayer la démo','primary'))+'</div></section>';
  if(dogAlbumId()) {
    const albumDog=me.dogs.find(dog=>dog.id===dogAlbumId());
    return action('dog-photos-back','← Retour à la fiche')+(albumDog?
      '<section class="panel"><h2>Photos de '+escape(albumDog.name)+'</h2><div id="dog-album"></div></section>':
      '<p class="muted">Ce chien est introuvable.</p>');
  }
  const dog=me.dogs.find(dog=>dog.id===selectedDog)??me.dogs[0];
  const area=dog?measuredDogTerritory(dog.id):0;
  return fullHistory()?walkHistoryPanel()+progressPanel():renderDogs(me,{selectedDogId:selectedDog,social:hosted,territoryArea:area})+(hosted?walkHistoryPanel():'');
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
  for(const slider of document.querySelectorAll('[data-sound-volume]')) {
    const level=soundsVolume();
    slider.value=level;
    slider.setAttribute('aria-valuetext',level+' %');
    slider.closest('label').querySelector('output').textContent=level+' %';
  }
}
function showInstallGuide() {
  const chromeIos=appleMobile&&/CriOS\//i.test(navigator.userAgent);
  const android=/Android/i.test(navigator.userAgent);
  const steps=appleMobile?[
    chromeIos?'Dans <strong>Chrome</strong>, touche <strong>Partager</strong> à droite de la barre d’adresse.':
      'Touche <strong>Partager</strong> dans la barre du navigateur. Dans Safari, ouvre le menu <strong>…</strong> si le bouton est masqué.',
    'Fais défiler le menu et choisis <strong>'+(chromeIos?'Ajouter à l’écran d’accueil':'Sur l’écran d’accueil')+'</strong>.',
    'Si tu vois <strong>Ouvrir comme app web</strong>, laisse cette option activée. Puis touche <strong>Ajouter</strong>.',
  ]:android?[
    'Dans <strong>Chrome</strong>, touche le menu <strong>⋮</strong> près de la barre d’adresse.',
    'Choisis <strong>Installer</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.',
    'Confirme l’ajout.',
  ]:null;
  const help=steps?'<details><summary>Je ne vois pas l’option</summary>'+
    (appleMobile?'<p>Depuis une story ou une messagerie, copie le lien et ouvre-le dans Chrome ou Safari. Dans Safari, fais défiler le menu Partager jusqu’à <strong>Modifier les actions</strong> pour afficher <strong>Sur l’écran d’accueil</strong>.</p>':
      '<p>Si tu es dans une story ou une messagerie, copie le lien et ouvre-le dans Chrome.</p>')+
    '<button class="button outline" type="button" data-action="install-copy">Copier le lien</button><p id="install-copy-status" role="status"></p></details>':'';
  modal(appleMobile?'Ajouter WOOF à l’écran d’accueil':'Installer WOOF',
    '<div class="install-guide"><img src="woof-192.png?v=48" width="56" height="56" alt="">'+
    '<div><p>Confirme l’ajout dans le menu de ton navigateur pour retrouver ce logo à côté de tes applis.</p>'+
    (steps?'<ol>'+steps.map(step=>'<li>'+step+'</li>').join('')+'</ol>':
      '<p>Ouvre ce lien sur ton téléphone, puis touche le bouton WOOF sur l’accueil.</p>')+
    '</div>'+help+'</div>');
}
function renderSoundControls(volumeId='sound-volume') {
  return '<div class="sound-controls"><div class="sound-channel">'+
    '<button type="button" class="button outline sound-toggle" data-action="sounds" aria-label="Sons de WOOF">'+
    '<span class="sound-glyph-on">'+icon('volume-2')+'</span><span class="sound-glyph-off">'+icon('volume-x')+'</span>'+
    '<span>Sons de WOOF</span><span class="sound-state" aria-hidden="true"></span></button>'+
    '<label class="sound-volume" for="'+volumeId+'"><span>Volume des sons</span><output for="'+volumeId+'" aria-hidden="true"></output>'+
    '<input type="range" id="'+volumeId+'" min="0" max="100" step="5" data-sound-volume></label>'+
    '<div class="sound-previews" role="group" aria-label="Écouter les sons">'+
    [['launch','Ouverture'],['select','Clic'],['ready','GPS prêt'],['badge','Trophée']].map(([cue,label])=>
      '<button type="button" class="button outline" data-action="preview-sound" data-sound-preview="'+cue+'" '+
      'aria-label="Écouter · '+label+'">'+label+'</button>').join('')+'</div></div>'+
    '<div class="sound-channel"><button type="button" class="button outline sound-toggle" data-action="music" aria-label="Musique d’ambiance">'+
    icon('volume-2')+' Musique <span class="sound-state" aria-hidden="true"></span></button>'+
    '<p class="muted">L’ambiance s’efface sous les sons de confirmation et se met en pause quand tu quittes WOOF.</p></div></div>';
}
function settingsPage() {
  const opened=new Set([...document.querySelectorAll('details[data-settings-group][open]')].map(section=>section.dataset.settingsGroup));
  const group=(id,title,subtitle,symbol,content)=>'<details class="panel settings-group" data-settings-group="'+id+'"'+
    (opened.has(id)?' open':'')+'><summary><span class="settings-group-icon">'+icon(symbol)+'</span><span><strong>'+title+
    '</strong><small>'+subtitle+'</small></span><span class="settings-group-chevron">'+icon('chevron-down')+'</span></summary>'+
    '<div class="settings-group-content">'+content+'</div></details>';
  const sounds=soundAvailable?'<section class="panel sound-settings" aria-labelledby="sound-title"><header class="sound-title">'+
    '<span class="sound-emblem" aria-hidden="true">'+icon('volume-2')+'</span><div><h2 id="sound-title">Sons et ambiance</h2>'+
    '<p class="muted">Règle les sons de WOOF et la musique séparément.</p></div></header>'+
    renderSoundControls()+'</section>':'';
  const install='<section class="panel install-card" data-woof-install>'+
    '<img src="woof-192.png?v=48" width="44" height="44" alt=""><div><h2>Sur ton écran d’accueil</h2>'+
    '<p class="muted">Ouvre WOOF comme une application.</p></div>'+
    '<button type="button" class="button primary" data-action="install-help" aria-haspopup="dialog">'+installLabel+'</button></section>';
  const backup=hosted?'<section class="panel backup-settings"><h2>Sauvegarde du carnet</h2>'+
    '<p class="muted">Transfère tes chiens, tes balades terminées, tes amis, tes favoris et ta progression vers un autre navigateur. Tu peux inclure tes portraits et tes photos de balade.</p>'+
    '<div class="actions">'+action('transfer-backup','Transférer sur un autre appareil','primary')+
    action('export-photos','Télécharger avec photos','outline','camera')+
    action('export','Télécharger le carnet seul','outline')+
    action('open-backup','Importer une sauvegarde','outline')+'</div></section>':'';
  const trust=hosted?'<section class="panel"><h2>Confidentialité et données</h2>'+
    '<p class="muted">Tes balades et leurs photos restent dans ce navigateur. Tu peux les exporter ou effacer ton espace depuis ces paramètres.</p>'+
    '<details><summary>Crédits de la carte</summary><p>© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">Les contributeurs OpenStreetMap</a> · Données sous licence ODbL.</p></details>'+
    '<p class="muted">La recherche d’une commune transmet le nom ou le code postal à l’API Géo. Le partage transmet le fichier au service que tu choisis.</p>'+
    '</section>':'';
  const pilotTools=hosted?'<section class="panel"><h2>Aider à tester WOOF</h2><p class="muted">Consulte ou exporte les compteurs de test conservés sur cet appareil.</p>'+
    '<div class="actions">'+action('pilot-export','Télécharger mon bilan de test')+
    action('pilot-clear','Effacer les compteurs de test')+'</div></section>':'';
  const walkOptions=hosted&&!nativeLocation&&canKeepScreenLit()?'<section class="panel"><h2>Options de promenade</h2>'+
    '<label class="walk-screen-preference"><input type="checkbox" id="prefer-screen-on"'+
    (preferScreenOn?' checked':'')+'><span>Garder l’écran allumé pendant la balade</span></label></section>':'';
  const version=escape(document.documentElement.dataset.release);
  const release='<section class="panel release-settings"><h2>Version de WOOF</h2>'+
    '<p class="muted settings-release">WOOF '+version+'</p>'+
    (releaseCheck?'<p class="muted" id="release-status" role="status"></p><div class="actions">'+
      '<button class="button outline" id="release-check" type="button" data-action="release-check">Vérifier les mises à jour</button>'+
      '<button class="button primary" id="release-apply" type="button" data-action="release-apply" hidden>Mettre à jour</button></div>':'')+
    '</section>';
  const appearance='<section class="panel"><h2>Apparence</h2><div class="actions">'+
    action('theme',document.documentElement.dataset.theme==='dark'?'Passer en mode clair':'Passer en mode sombre','outline','moon')+
    '</div></section>';
  const game=me?'<section class="panel"><h2>Jeu territorial</h2><p class="muted">'+
    (hosted?'Les trajets GPS sont conservés dans ce navigateur. Les zones de pipi des balades GPS restent privées sur cet appareil.':me.demo?'Compte de démonstration isolé.':'Les traces GPS restent privées. Le jeu partage des cellules approximatives et des scores, sans nom de chien ni heure de passage.')+
    '</p><div class="actions">'+action('game',me.game?'Désactiver le jeu territorial':'Activer le jeu territorial','outline','hexagon')+
    (!me.demo?action('zone',me.hasPrivateZone?'Modifier ma zone privée':'Définir ma zone privée','outline','shield'):'')+
    (me.hasPrivateZone?action('zone-clear','Effacer ma zone privée'):'')+'</div></section>':'';
  const account=me?
    '<section class="panel"><h2>'+ (hosted?'Espace local':'Compte') +'</h2><p class="muted">'+escape(hosted?'Les données sont associées à ce navigateur.':me.demo?'Compte de démonstration':me.email)+'</p><div class="actions">'+
    (hosted?'':'<a class="button outline" href="api/export">Exporter mes données</a>')+
    (!hosted&&!me.demo?action('logout','Se déconnecter'):'')+
    action('delete',hosted?'Effacer mon espace':me.demo?'Effacer ma démo':'Supprimer le compte','outline danger')+'</div></section>':
    guest(hosted?'Prépare une promenade pour créer ton espace sur cet appareil.':'Connectez-vous pour gérer votre compte et vos préférences de jeu.');
  return '<div class="settings-groups">'+
    group('appearance','Sons et apparence','Musique, volume et thème','volume-2',sounds+appearance)+
    group('walk','Promenade et confidentialité','Écran, territoire et données','footprints',walkOptions+game+trust)+
    group('backup','Carnet et compte','Sauvegarde et transfert','user-round',backup+account)+
    group('version','Version et installation','WOOF '+version,'settings',release+install+pilotTools)+
    '</div>';
}
function gpsWalkDock() {
  const territory='<button class="walk-territory-button" type="button" data-action="place-territory"'+
    (draft.paused?' disabled':'')+'>'+icon('paw-print')+'<span>Marquer le territoire</span></button>';
  const pauseLabel=draft.paused?'Reprendre':'Pause';
  const secondary=(name,label,symbol)=>'<button class="walk-small-control" type="button" data-action="'+name+'">'+
    icon(symbol)+'<span>'+label+'</span></button>';
  const controls=savingWalk?'<button class="button primary" type="button" disabled>Enregistrement…</button>':
    draft.ended?action('finish','Réessayer la sauvegarde','primary'):
    '<div class="gps-walk-actions"><div>'+secondary('pause',pauseLabel,'pause')+'</div>'+territory+
    '<div>'+secondary('walk-camera','Photo','camera')+secondary('finish','Terminer','square')+'</div></div>';
  return '<section class="walk-dock" aria-label="Commandes de promenade">'+walkRecovery()+controls+'</section>';
}
function walkRecovery() {
  if(savingWalk) return '';
  const ended=draft.ended!==undefined;
  const storage=draft.pauseReason==='storage';
  const recovered=draft.paused&&(draft.pauseReason==='recovered'||draft.recorder!==recorderId);
  if(!ended&&!storage&&!recovered) return '';
  const message=ended?'Balade terminée. Réessaie pour l’ajouter à ton historique.':
    storage?'Sauvegarde locale interrompue. Garde cet onglet ouvert pour conserver les dernières mesures.':
    'Balade retrouvée. Tu peux reprendre le GPS ou enregistrer le trajet déjà parcouru.';
  const canExport=splitTrack(draft.points).some(segment=>segment.length>1);
  return '<aside class="walk-recovery" aria-label="Récupération de la balade"><p>'+message+'</p>'+
    (canExport?action('recovery-gpx','Exporter le trajet GPX','outline','route'):'')+'</aside>';
}
function walkDock() {
  if(localGps()) return gpsWalkDock();
  const demo=isSimulation(draft);
  const canAdvance=demo&&!draft.paused&&draft.demoIndex<routeCity(draft.city).samplePath.length;
  const canTryMark=me.game&&(!hosted||demo)&&!draft.paused&&!draft.ended&&!savingWalk;
  const controls=savingWalk||draft.ended
    ? '<div class="walk-dock-actions">'+(savingWalk?'<button class="button primary" type="button" disabled>Enregistrement…</button>':action('finish','Réessayer la sauvegarde','primary'))+'</div>'
    : (canAdvance?'<div class="walk-dock-main">'+action('demo-step','Avancer','primary','footprints')+
        '<button type="button" class="button outline" data-action="demo-autoplay" aria-label="Avance automatique de la simulation" aria-pressed="'+demoPlayback+'">'+
        (demoPlayback?'Arrêter':'Avance auto')+'</button></div>':'')+
      '<div class="walk-dock-actions">'+
      action('pause',draft.paused?'Reprendre':'Pause',draft.paused?'primary':'outline','pause')+
      (canTryMark?'<button class="button outline" data-action="mark" aria-describedby="footprint-status" aria-label="Poser une empreinte">'+icon('hexagon')+' Empreinte</button>':'')+
      action('finish','Terminer',!canAdvance&&demo&&!draft.paused?'primary':'outline','square')+
      '<button class="button outline walk-camera" type="button" data-action="walk-camera" aria-label="Prendre une photo" title="Prendre une photo">'+icon('camera')+'<span>Photo</span></button></div>';
  return '<section class="walk-dock" aria-label="Commandes de promenade">'+controls+
    (canTryMark?'<p id="footprint-status" class="footprint-status" role="status"></p>':'')+'</section>';
}
function walkTitle() {
  if(savingWalk) return 'Enregistrement…';
  if(draft?.ended) return 'Sauvegarde en attente';
  if(draft?.paused) return 'Promenade en pause';
  return draft?'Promenade en cours':'Nouvelle balade';
}
function walkState() {
  if(!draft||draft.ended) return 'idle';
  return draft.paused?'paused':'recording';
}
function photoWalkForNext(create=false) {
  let saved;
  try {saved=localStorage.getItem(nextPhotoWalkKey);} catch {}
  const pending=saved||temporaryPhotoWalk;
  if(pending&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(pending)&&
    draft?.id!==pending&&!me?.walks.some(walk=>walk.id===pending)) return pending;
  if(!create) return;
  const fresh=id();
  try {localStorage.setItem(nextPhotoWalkKey,fresh);temporaryPhotoWalk=undefined;}
  catch {temporaryPhotoWalk=fresh;}
  return fresh;
}
function consumePhotoWalk(walkId) {
  if(temporaryPhotoWalk===walkId) temporaryPhotoWalk=undefined;
  try {if(localStorage.getItem(nextPhotoWalkKey)===walkId) localStorage.removeItem(nextPhotoWalkKey);} catch {}
}
function readPlannedOuting() {
  try {
    const plan=JSON.parse(localStorage.getItem(plannedKey));
    const center=plan?.path?.[0]??plan?.center;
    if(typeof plan?.name==='string'&&typeof plan.duration==='string'&&validPosition({lat:center?.[0],lng:center?.[1]})&&
      Array.isArray(plan.path)&&(plan.path.length===0||prepareRoute(plan.path))) {
      return {name:plan.name.slice(0,160),duration:plan.duration.slice(0,65),path:plan.path,center,
        ...(publicOutingId(plan.outingId)?{outingId:plan.outingId}:{})};
    }
  } catch {}
}
function keepPlannedOuting(plan) {
  plannedOuting=plan;
  try {
    if(plan) localStorage.setItem(plannedKey,JSON.stringify(plan));
    else localStorage.removeItem(plannedKey);
  } catch {}
}
function outingPlan(outing,path=outingTrack(outing)) {
  return {name:outing.name,duration:outing.duration.label,path,center:path[0]??outing.center,outingId:publicOutingId(outing.id)};
}

function offerLink(title,url,description) {
  modal(escape(title),'<p>'+escape(description)+'</p><label>Lien à partager<input data-public-link readonly></label>'+
    '<div class="actions"><button type="button" class="button primary" data-public-share>Partager le lien</button>'+
    '<button type="button" class="button outline" data-public-copy>Copier le lien</button></div><p role="status" data-link-status></p>');
  const field=$('[data-public-link]'), share=$('[data-public-share]'), status=$('[data-link-status]');
  field.value=url;
  const data={title,url};
  share.hidden=!canShareData(data);
  share.addEventListener('click',async()=>{
    try {await navigator.share(data);}
    catch(error) {if(error.name!=='AbortError') status.textContent='Tu peux copier le lien pour l’envoyer.';}
  });
  $('[data-public-copy]').addEventListener('click',async()=>{
    try {await navigator.clipboard.writeText(url);status.textContent='Lien copié.';}
    catch {field.focus();field.select();status.textContent='Le lien est sélectionné.';}
  });
}

async function openPublicOuting(id,{shownOnMap=false}={}) {
  const outing=getOuting(id)??await loadSavedTrace(id);
  if(!outing) throw new Error('Ce parcours est indisponible. Recherche une autre balade dans ton secteur.');
  const path=outingTrack(outing);
  const source=outing.source;
  const button=(name,label,kind='outline')=>'<button type="button" class="button '+kind+'" data-public-action="'+name+'">'+label+'</button>';
  const details=[outing.city,outing.duration.label,outing.distanceKm?km(outing.distanceKm*1000):''].filter(Boolean).join(' · ');
  const directions=outingDirections(outing);
  const accessLabel=outingAccessLabel(outing);
  const kind=path.length>1?'Tracé simplifié · durée estimée':outing.referencePoint?'Repère pour une balade libre':'Départ proposé · balade libre';
  const conditions=outingConditions(outing).map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('');
  modal(escape(outing.name),'<p class="home-outing-meta">'+escape(details)+'</p>'+
    '<section class="outing-access-detail" data-documented="'+Boolean(outing.dogAccessDocumented)+'">'+
    '<h3>'+escape(accessLabel)+'</h3><p>'+escape(outing.access)+'</p>'+
    '<a href="'+escape(source.url)+'" target="_blank" rel="noopener noreferrer">'+escape(outingSourceLabel(source))+'</a></section>'+
    '<section class="outing-conditions" aria-label="Conditions sur place"><dl>'+conditions+'</dl>'+
    (outing.caution?'<p>'+escape(outing.caution)+'</p>':'')+'</section>'+
    '<section class="outing-route-info"><h3>'+kind+'</h3>'+
    (outing.start?'<p>'+escape(outing.start)+'</p>':'')+
    (outing.summary?'<p>'+escape(outing.summary)+'</p>':'')+
    (source.routeUrl?'<div class="outing-official">'+button('official','Voir le tracé officiel complet')+
    (outing.officialDuration?'<small>'+escape(outing.officialDuration.label)+'</small>':'')+
    '<p role="status" data-official-status></p></div>':'')+'</section>'+
    '<div class="actions">'+(!draft?button('prepare',path.length?'Préparer et garder le tracé':
      outing.referencePoint?'Préparer avec ce repère':'Préparer le départ','primary'):'')+
    (shownOnMap?'':button('map','Voir sur la carte'))+'<a class="button outline" href="'+escape(directions.href)+'" target="_blank" rel="noopener noreferrer">'+escape(directions.label)+'</a></div>'+
    '<div class="actions outing-sheet-actions">'+(hosted?'<button class="button outline" type="button" data-public-action="favorite"></button>':'')+
    button('share','Partager le parcours')+button('feedback','Signaler un souci')+'</div>');
  const keep=$('[data-public-action="favorite"]');
  if(keep) {
    const showSaved=()=>{
      const saved=demoApi('saved-outings','GET').includes(id);
      keep.textContent=saved?'Retirer de mes balades':'Garder pour plus tard';
      keep.setAttribute('aria-pressed',String(saved));
    };
    showSaved();
    keep.addEventListener('click',()=>{
      try {
        const ids=demoApi('saved-outings','GET');
        demoApi('saved-outings','PATCH',{ids:ids.includes(id)?ids.filter(item=>item!==id):[...ids,id]});
        showSaved();
        renderHomeShortcuts();
      } catch {notice('Cet appareil ne peut pas conserver la balade pour le moment.');}
    });
  }
  $('[data-public-action="prepare"]')?.addEventListener('click',async()=>{
    $('#dialog').close();
    keepPlannedOuting(outingPlan(outing,path));
    try {await prepareGps();} catch(error){notice(error.message);}
  });
  $('[data-public-action="map"]')?.addEventListener('click',()=>{
    $('#dialog').close();
    showOuting(outing,path);
  });
  const official=$('[data-public-action="official"]');
  official?.addEventListener('click',async()=>{
    const dialog=$('#dialog');
    const status=$('[data-official-status]');
    const request=new AbortController();
    const cancel=()=>request.abort();
    const timeout=setTimeout(cancel,6500);
    dialog.addEventListener('close',cancel,{once:true});
    official.disabled=true;
    status.textContent='Chargement du GPX de l’office de tourisme…';
    try {
      const loaded=await fetchOfficialOuting(outing,request.signal);
      if(!official.isConnected||!dialog.open) return;
      dialog.close();
      showOuting(loaded.outing,loaded.path);
    } catch {
      if(official.isConnected&&dialog.open) status.textContent='Le tracé officiel est indisponible. Tu peux toujours afficher le départ.';
    } finally {
      clearTimeout(timeout);
      dialog.removeEventListener('close',cancel);
      official.disabled=false;
    }
  });
  $('[data-public-action="share"]').addEventListener('click',()=>{
    offerLink(outing.name,walkLink('sortie',id),'Ce lien ouvre la fiche publique du parcours.');
  });
  $('[data-public-action="feedback"]').addEventListener('click',()=>previewRouteFeedback(outing));
}

function challengeWeek() {
  const end=new Date(Date.now());
  end.setHours(0,0,0,0);
  end.setDate(end.getDate()+7-(end.getDay()+6)%7);
  return end.getTime();
}
function challengeState() {
  try {
    const [week,value]=(localStorage.getItem(invitationKey)??'').split('/');
    return Number(week)===challengeWeek()&&['active','done'].includes(value)?value:undefined;
  } catch {}
}
function setChallengeState(value) {
  localStorage.setItem(invitationKey,challengeWeek()+'/'+value);
}

function savedChallengeResult(key) {
  try {
    const [week,value]=(localStorage.getItem(key)??'').split('/');
    return Number(week)===challengeWeek()&&shortWalkStats(value)?value:undefined;
  } catch {}
}

function showShortChallenge() {
  const status=challengeState();
  const own=savedChallengeResult(ownResultKey), friend=savedChallengeResult(friendResultKey);
  modal('Une petite balade cette semaine','<p>Fais une sortie GPS de 5 à 25 minutes près de chez toi, au rythme de ton chien.</p>'+
    '<p class="muted">'+(status==='done'?'Tu as terminé ce défi.':'Ta progression apparaîtra dans Aventures.')+'</p>'+
    '<div class="actions">'+(!status?action('accept-invitation','Relever le défi','primary','footprints'):'')+
    (own?action('share-challenge-result','Envoyer mon résultat','outline'):'')+
    (own&&friend?action('share-duo-card','Créer notre carte','primary'):'')+
    action('share-invitation','Inviter quelqu’un','outline')+'</div>');
}

function showReceivedResult(value) {
  const result=shortWalkStats(value);
  modal('Une balade reçue','<p>'+escape(km(result.meters))+' en '+timer(result.elapsed)+'.</p>'+
    '<p class="muted">Garde ce résultat pour créer une carte commune avec ta balade de la semaine. Le lien contient la durée et la distance.</p>'+
    '<div class="actions"><button type="button" class="button primary" data-keep-result>Garder le résultat</button></div>');
  $('[data-keep-result]').addEventListener('click',()=>{
    try {
      localStorage.setItem(friendResultKey,challengeWeek()+'/'+value);
      showShortChallenge();
    } catch {notice('Ce résultat est indisponible dans le stockage de cet appareil.');}
  });
}

function openIncomingWalkLink() {
  const link=readWalkLink(location.hash);
  if(!hosted||!link||incomingWalkLink===location.hash) return;
  incomingWalkLink=location.hash;
  recordPilotMeasure('walkLinksOpened');
  if(link.kind==='defi') showShortChallenge();
  else if(link.kind==='duo') showReceivedResult(link.value);
  else openPublicOuting(link.value).catch(error=>notice(error.message));
}
function routeGuideCard(live=false) {
  const traced=draft.routePlan.path.length>1;
  const name=escape(draft.routePlan.name);
  const fitLabel=traced?'Voir le parcours entier':'Voir le repère de départ';
  return '<section class="route-guide'+(live?' route-guide--live':'')+'" aria-labelledby="route-guide-title">'+
    '<div class="route-guide-head"><div><h3 id="route-guide-title" title="'+name+'">'+name+'</h3>'+
    (live?'':'<p>'+(traced?'Parcours prévu en pointillés':'Repère de départ · balade libre')+'</p>')+
    '</div>'+(live?'<button class="icon-button" type="button" data-action="fit-walk-map" aria-label="'+fitLabel+'" title="'+fitLabel+'">'+icon('map')+'</button>':
      '<span class="route-guide-icon">'+icon('route')+'</span>')+'</div>'+
    '<div class="route-guide-readout"><p id="route-guide-status" role="status">GPS en attente</p><p id="route-guide-detail" hidden></p></div>'+
    '<progress id="route-guide-progress" aria-label="Position sur le parcours" max="100" value="0" hidden></progress></section>';
}
function modeButton(mode,label,symbol,selected) {
  return '<button type="button" class="button outline" data-action="walk-mode" data-mode="'+mode+'" aria-pressed="'+selected+'">'+icon(symbol)+' '+label+'</button>';
}
function adventurePage() {
  const progress=getAdventureProgress(me);
  const expedition=getExpeditionProgress(me);
  if(!hosted) return renderAdventurePage(progress,expedition);
  const section=adventureSection();
  if(!section) return '<nav class="adventure-menu" aria-label="Rubriques des aventures">'+
    Object.entries(adventureSections).map(([id,[label,,description]])=>
      '<button class="adventure-menu-entry" type="button" data-action="adventure-section" data-id="'+id+'"><img class="menu-art" alt="" src="menu-art/'+id+'.webp">'+
      '<span><strong>'+label+'</strong><small>'+description+'</small></span><b aria-hidden="true">›</b></button>').join('')+'</nav>'+rewardOverview();
  const back='<button class="button outline adventure-back" type="button" data-action="adventure-back"><span aria-hidden="true">←</span> Retour à Aventures</button>';
  if(section==='trophies') return back+trophyGallery(walkTrophies(me),me?.rewards?.awards);
  if(section==='shop') {
    const rewards=rewardProgress(me?.rewards);
    return back+dogRewardCollection(rewards)+panoramaRewardCollection(rewards)+rewardCollection(rewards);
  }
  if(section==='experiences') return back+refugeWalks();
  shownChallengeDate=new Date().toDateString();
  const {days,challenges,dailyChallenges}=adventureCalendar(me);
  const claim=(key,caption,extra='')=>'<button class="button outline '+extra+'" type="button" data-action="adventure-claim" data-id="'+key+'">'+caption+'</button>';
  const grid=days.map(day=>{
    const state=day.claimed?'claimed':day.ready?'ready':'waiting';
    const art='<img src="challenge-art/'+state+'.webp" width="32" height="32" alt="" aria-hidden="true">';
    const label=day.claimed?'25 points reçus':day.ready?'Valider 25 points':'Balade à faire';
    const content='<span>'+escape(day.label)+'</span>'+art+'<span class="visually-hidden">'+label+'</span>';
    return day.ready&&!day.claimed?claim(day.key,content,'daily-day'):
      '<div class="daily-day" data-daily-state="'+state+'">'+content+'</div>';
  }).join('');
  const list=items=>items.map(item=>
    '<article class="panel adventure-challenge"><div><h3>'+escape(item.label)+'</h3><p class="challenge-description">'+
    escape(item.today===false?item.dayLabel+' · '+item.description.replaceAll('aujourd’hui','ce jour-là'):item.description)+'</p><progress max="'+item.goal+
    '" value="'+Math.min(item.goal,item.value)+'" aria-label="'+escape(item.label)+'"></progress></div>'+
    (item.ready&&!item.claimed?claim(item.key,'Valider · +'+item.points+' pts d’aventure'):'<span>'+
      (item.claimed?'Validé':(item.unit==='distance'?km(Math.min(item.goal,item.value))+' / '+km(item.goal):
        Math.min(item.goal,item.value)+' / '+item.goal)+' · '+item.points+' pts d’aventure')+'</span>')+'</article>').join('');
  return back+'<section class="panel daily-adventure"><h2>Balade quotidienne</h2><p>25 points par jour. Après ta balade, valide la case du jour ici.</p>'+
    '<div class="daily-grid">'+grid+'</div></section>'+
    '<section class="adventure-challenges"><h2>Le Woofie du jour</h2>'+list(dailyChallenges.filter(item=>item.today))+'</section>'+
    (dailyChallenges.some(item=>!item.today&&item.ready&&!item.claimed)?
      '<section class="adventure-challenges"><h2>Woofies à valider</h2>'+list(dailyChallenges.filter(item=>!item.today&&item.ready&&!item.claimed))+'</section>':'')+
    '<section class="adventure-challenges"><h2>Les Woofies de la semaine</h2>'+list(challenges.filter(item=>item.weekly))+'</section>'+
    '<section class="adventure-challenges"><h2>Les Woofies du mois</h2>'+list(challenges.filter(item=>!item.weekly))+'</section>';
}
function trackedShopGoal() {
  try {return localStorage.getItem(shopGoalKey);} catch {return null;}
}
function rewardOverview() {
  return adventureRewardsPanel(rewardProgress(me?.rewards));
}
function openAdventureSection(section) {
  const hash='#adventures'+(section?'/'+section:'');
  if(location.hash!==hash) history.pushState(null,'',hash);
  if(page!=='adventures') nav('adventures',{updateUrl:false});
  else {
    render();
    window.scrollTo({top:0,behavior:'instant'});
    const title=$('#detail-page h1');
    if(title) {title.tabIndex=-1;title.focus({preventScroll:true});}
  }
}
function historyWalks() {
  return me.walks.filter(walk=>!isSimulation(walk)).sort((a,b)=>b.started-a.started);
}
function historySearchControls() {
  if(!historyWalks().length) return '';
  const options=(items,current)=>items.map(([value,label])=>'<option value="'+value+'"'+
    (value===current?' selected':'')+'>'+escape(label)+'</option>').join('');
  return '<div class="history-search">'+(hosted?'<label class="history-query">Rechercher une balade<input type="search" id="history-query" '+
    'value="'+escape(historyQuery)+'" maxlength="100" placeholder="Nom, lieu ou chien" autocomplete="off"></label>':'')+
    '<label class="history-select">Chien<select id="history-dog">'+options(
    [['','Tous les chiens'],...me.dogs.map(dog=>[dog.id,dog.name])],historyDog??'')+'</select></label>'+
    '<label class="history-select">Période<select id="history-period">'+options(historyPeriods,historyPeriod)+'</select></label>'+
    '<div class="history-filter-actions">'+(hosted?'<button class="chip history-favorites" data-action="history-favorites" type="button" aria-pressed="'+
      historyFavoritesOnly+'">'+icon(historyFavoritesOnly?'star-filled':'star')+' Favoris uniquement</button>':'')+
    '<button class="button outline" data-action="history-reset" type="button"'+(hasHistoryFilters()?'':' hidden')+
    '>Réinitialiser</button></div></div>';
}
function hasHistoryFilters() {
  return historyDog!==null||historyPeriod!=='all'||historyFavoritesOnly||historyQuery.trim().length>0;
}
function scopedHistory() {
  return filterWalkHistory(historyWalks(),{dogId:historyDog,period:historyPeriod,favoritesOnly:historyFavoritesOnly,query:historyQuery,
    searchLabel:walk=>[walkDogNames(walk),walk.city&&routeCity(walk.city).name].filter(Boolean).join(' ')});
}
function historyCount() {
  if(!historyWalks().length) return '';
  const total=scopedHistory().length;
  return total+(total===1?' sortie':' sorties');
}
function historyRows() {
  const walks=scopedHistory();
  if(!walks.length) return '<p class="muted">'+(historyWalks().length?(historyFavoritesOnly?'Aucun favori avec ces filtres.':'Aucune sortie avec ces filtres.'):
    hosted&&me.walks.length?'Aucune balade enregistrée.':
    'Les sorties enregistrées apparaîtront ici.')+'</p>';
  return walks.slice(0,fullHistory()?walks.length:3).map(walk=>{
    const route=walk.title||walk.routeName||(walk.city?routeCity(walk.city).name:'');
    const names=walkDogNames(walk);
    const dog=escape(names?'Balade avec '+names:'Balade libre');
    const title=route?escape(route):dog;
    const byline=route?dog+' · ':'';
    const duration=timer(walk.elapsed??walk.ended-walk.started);
    return '<button class="button outline history-row" data-action="history" data-id="'+escape(walk.id)+
      '" aria-expanded="'+(currentRecap?.id===walk.id)+'" aria-controls="walk-detail">'+
      '<span class="history-icon">'+(walk.favorite===true?'<span class="history-star" role="img" aria-label="Favori">'+icon('star-filled')+'</span>':icon('route'))+'</span><span><strong>'+title+'</strong>'+
      '<small class="history-meta">'+byline+escape(date(walk.started))+' · '+duration+'</small></span>'+
      '<b>'+km(walk.meters)+'</b></button>';
  }).join('')+(!fullHistory()&&walks.length>0?action('history-more','Voir toutes les balades'):'');
}
function refreshHistory(reset=true) {
  if(reset) {
    const recap=$('#walk-detail');
    clearRecap();
    recap.hidden=true;
    recap.replaceChildren();
    $('#history-controls').innerHTML=historySearchControls();
    icons($('#history-controls'));
  }
  $('#history-count').textContent=historyCount();
  const results=$('#history-results');
  results.innerHTML=historyRows();
  icons(results);
}
function walkDogNames(walk) {
  if(walk.mode===simulationMode&&walk.dog===null) return 'Shadow';
  const attendees=walk.dogIds??[walk.dog];
  return attendees.map(dogId=>me?.dogs.find(dog=>dog.id===dogId)?.name??me?.archivedDogNames?.[dogId]).filter(Boolean).join(', ');
}
function walkDogControls(demo) {
  const dogs=me?.dogs??[];
  const smallButton=(name,label,symbol,attributes='')=>'<button class="walk-dog-plus" type="button" data-action="'+name+
    '" aria-label="'+label+'" title="'+label+'"'+attributes+'>'+icon(symbol)+'</button>';
  if(!dogs.length) return hosted&&demo?'<p class="walk-demo-dog">'+icon('dog')+' Avec Shadow, le chien de la démo</p>':'';
  const primary=dogs.find(dog=>dog.id===selectedDog)??dogs[0];
  const options=(choices,selected)=>choices.map(dog=>'<option value="'+dog.id+'"'+
    (dog.id===selected?' selected':'')+'>'+escape(dog.name)+'</option>').join('');
  const picker='<label class="walk-dog-name"><span>Avec</span><select id="walk-dog" aria-label="Choisir le premier chien">'+
    options(dogs,primary.id)+'</select></label>';
  if(demo||!hosted) return picker;
  const companions=dogs.filter(dog=>dog.id!==primary.id&&extraWalkDogs.includes(dog.id));
  const remaining=dogs.filter(dog=>dog.id!==primary.id&&!extraWalkDogs.includes(dog.id));
  const add=remaining.length?smallButton('choose-walk-dogs','Choisir un autre chien','plus',
    ' aria-expanded="'+choosingWalkDogs+'" aria-controls="extra-walk-dog"'):smallButton('add-local-dog','Ajouter un chien au profil','plus');
  return '<div class="walk-dog-row">'+picker+add+'</div>'+companions.map(dog=>
    '<div class="walk-dog-row walk-dog-companion"><label class="walk-dog-name"><span>Et</span>'+
    '<select aria-label="Changer de compagnon" data-walk-companion="'+dog.id+'">'+options([dog,...remaining],dog.id)+'</select></label>'+
    smallButton('remove-walk-dog','Retirer '+escape(dog.name)+' de la promenade','x',' data-dog-id="'+dog.id+'"')+'</div>').join('')+
    (remaining.length?'<select id="extra-walk-dog" aria-label="Choisir un autre chien"'+(choosingWalkDogs?'':' hidden')+
      '><option value="" selected disabled>Choisir un autre chien</option>'+options(remaining)+'</select>':'');
}
function openDogHistory(all,search=false) {
  historySearching=search;
  historyDog=null;
  historyPeriod='all';
  historyFavoritesOnly=false;
  historyQuery='';
  const hash=all?'#dogs/history':'#dogs';
  if(location.hash!==hash) history.pushState(null,'',hash);
  if(page==='dogs') render();
  else nav('dogs',{updateUrl:false});
  window.scrollTo({top:0,behavior:'instant'});
  if(search) $('#history-query')?.focus();
}
function walkHistoryPanel() {
  const all=fullHistory();
  return '<section class="panel walk-history"><header class="walk-history-head"><div><h2>'+
    (all?'Toutes les balades':'Historique des balades')+'</h2>'+(!all?'<p class="muted">Les trois dernières balades</p>':'')+
    '</div><div class="actions">'+(all?action('history-back','← Retour à Mon chien'):'')+
    (hosted?'<button class="button outline" type="button" data-page="album">'+icon('camera')+' Album de balades</button>':'')+
    (historyWalks().length?action('history-search','Recherche','outline','search'):'')+'</div></header>'+
    '<div id="history-controls"'+(all&&historySearching?'':' hidden')+'>'+historySearchControls()+'</div>'+
    '<div id="history-count" class="muted history-count" role="status"'+(all?'':' hidden')+'>'+historyCount()+'</div>'+
    '<section id="walk-detail" class="walk-summary" aria-labelledby="walk-recap-title" hidden></section>'+
    '<div class="history" id="history-results">'+historyRows()+'</div></section>';
}
function walkCompanionPreview() {
  return '<section class="walk-home walk-companion-preview">'+
    '<figure class="walk-companion-stage" role="group">'+
      '<img class="walk-companion-poster" src="models/moka.webp" alt="Golden retriever au parc" width="720" height="480">'+
      '<figcaption>Glisse pour tourner autour du chien</figcaption></figure>'+
    '<button class="button outline" type="button" data-page="walk">Retour à Balade</button></section>';
}
const panoramaPages=['map','adventures','walk','dogs','community'];
const seasonalPanorama=mountSeasonalPanorama();
const walkBackgrounds=[
  {id:'auto',name:'Automatique'},
  {id:'spring',name:'Printemps'},
  {id:'summer',name:'Été'},
  {id:'autumn',name:'Automne'},
  {id:'winter',name:'Hiver'},
];
const panoramaPreferenceKey='woof-panorama-selection';
function ownedPanoramas() {
  const {owned}=rewardProgress(me?.rewards);
  return panoramaShopItems.filter(item=>owned.has(item.id));
}
function restorePanorama() {
  if(!me||seasonalPanorama.override) return;
  const id=localStorage.getItem(panoramaPreferenceKey);
  const item=ownedPanoramas().find(option=>option.id===id);
  if(item) seasonalPanorama.select(item.scene);
}
function availablePanoramas() {
  return [...walkBackgrounds,...ownedPanoramas().map(item=>({id:item.scene,name:item.label,purchase:item.id}))];
}
function choosePanorama(choice) {
  if(choice.purchase) localStorage.setItem(panoramaPreferenceKey,choice.purchase);
  else localStorage.removeItem(panoramaPreferenceKey);
  seasonalPanorama.select(choice.id==='auto'?null:choice.id);
}
let tabSwipe;
document.addEventListener('touchstart',event=>{
  const index=panoramaPages.indexOf(page);
  if(event.touches.length!==1||index<0||event.target.closest('dialog,input,select,textarea,.leaflet-container,.walk-history,.story-studio')||
    localGps()&&page==='walk'||page==='map'&&exploreSection()==='territories') return;
  const touch=event.touches[0];
  tabSwipe={index,x:touch.clientX,y:touch.clientY,dx:0};
},{passive:true});
document.addEventListener('touchmove',event=>{
  if(!tabSwipe) return;
  if(event.touches.length!==1) {resetTabSwipe();return;}
  const touch=event.touches[0];
  const dx=touch.clientX-tabSwipe.x,dy=touch.clientY-tabSwipe.y;
  if(!tabSwipe.horizontal&&Math.abs(dy)>18&&Math.abs(dy)>Math.abs(dx)) {resetTabSwipe();return;}
  if(Math.abs(dx)<15&&!tabSwipe.horizontal) return;
  if(Math.abs(dx)<Math.abs(dy)*1.25&&!tabSwipe.horizontal) return;
  tabSwipe.horizontal=true;
  tabSwipe.dx=dx;
  if(event.cancelable) event.preventDefault();
  if(!document.body.hasAttribute('data-panorama')) return;
  const progress=Math.max(0,Math.min(4,tabSwipe.index-dx/Math.max(1,window.innerWidth)));
  document.body.dataset.tabSwipe='';
  document.body.style.setProperty('--woof-pan-x',progress*25+'%');
},{passive:false});
function resetTabSwipe() {
  const swipe=tabSwipe;
  tabSwipe=undefined;
  delete document.body.dataset.tabSwipe;
  document.body.style.setProperty('--woof-pan-x',Math.max(0,panoramaPages.indexOf(page))*25+'%');
  return swipe;
}
document.addEventListener('touchcancel',resetTabSwipe,{passive:true});
document.addEventListener('touchend',()=>{
  const swipe=resetTabSwipe();
  if(!swipe?.horizontal||Math.abs(swipe.dx)<Math.min(75,window.innerWidth*.22)) return;
  const next=panoramaPages[swipe.index+(swipe.dx<0?1:-1)];
  if(next) nav(next);
},{passive:true});
function walkBackgroundPicker() {
  const selected=seasonalPanorama.override??'auto';
  modal('Changer le fond','<div class="walk-background-options">'+availablePanoramas().map(item=>
    '<button class="walk-background-option" type="button" data-action="pick-walk-background" data-id="'+item.id+
    '" aria-pressed="'+(item.id===selected)+'"><img src="'+escape(seasonalPanorama.imageFor(item.id==='auto'?null:item.id))+
    '" alt=""><span>'+item.name+'</span></button>').join('')+'</div>');
}
const dailyGoalState=goal=>goal.claimed?'claimed':goal.ready?'ready':'waiting';
function dailyGoalCard(goal) {
  if(!goal) return '';
  const state=dailyGoalState(goal);
  const copy=goal.claimed?goal.points+' points reçus pour ta balade du jour.':
    goal.ready?'Balade enregistrée. Ta récompense t’attend.':'Enregistre une balade avec un tracé GPS.';
  return '<section class="walk-daily-goal" data-goal-state="'+state+'" data-goal-key="'+goal.key+'" aria-labelledby="walk-daily-title">'+
    '<img src="challenge-art/'+state+'.webp" width="46" height="46" alt="">'+
    '<div class="walk-daily-copy"><h2 id="walk-daily-title" tabindex="-1">Balade du jour</h2><p>'+copy+'</p></div>'+
    '<span class="walk-daily-points">'+(goal.claimed?'Validé':'+'+goal.points+' pts')+'</span>'+
    (goal.ready&&!goal.claimed?
      '<button class="button primary" type="button" data-action="adventure-claim" data-id="'+goal.key+'">Récupérer mes '+goal.points+' points</button>':
      goal.claimed?action('adventure-home','Mes récompenses','outline'):action('gps-week','Voir mes défis','outline'))+'</section>';
}
function walkHome() {
  const dog=me?.dogs.find(item=>item.id===selectedDog)??me?.dogs[0];
  const install=isInstalled()?'':'<div class="walk-home-actions"><button class="button outline walk-install-button" type="button" data-woof-install data-action="install-help" aria-haspopup="dialog">'+
    '<img src="woof-192.png?v=48" width="22" height="22" alt=""> '+installLabel+'</button></div>';
  const plan=plannedOuting?'<aside class="walk-home-plan" aria-labelledby="walk-home-plan-name"><div><p>Parcours préparé</p>'+
    '<strong id="walk-home-plan-name">'+escape(plannedOuting.name)+'</strong><p>'+escape(plannedOuting.duration)+'</p></div>'+
    '<button class="button outline" type="button" data-action="walk-remove-plan" aria-label="Retirer le parcours préparé">'+icon('x')+'</button></aside>':'';
  const startButton='<button class="walk-start-button" type="button" data-action="start"'+
    (plan?' aria-describedby="walk-home-plan-name"':'')+'>'+icon(plan?'route':'dog-paw')+
    '<span>'+(plan?'Lancer ce parcours':'Lancer la promenade')+'</span></button>';
  const dogChoices=dog?'<div class="walk-home-dogs">'+walkDogControls(false)+'</div>':
    '<div class="walk-welcome-choices">'+action('add-local-dog','Ajouter mon chien','outline','dog')+'</div>';
  return '<section class="walk-panel walk-home" aria-label="Lancer la promenade">'+
    '<div class="walk-home-controls"><div class="walk-hero-body">'+plan+startButton+dogChoices+'</div></div>'+install+'</section>';
}
function mascotPreviewPage() {
  return '<section class="panel mascot-preview"><div class="mascot-welcome" data-mascot-welcome></div>'+
    '<div class="actions">'+(motionAllowed()?action('mascot-replay','Rejouer les retrouvailles','primary'):'')+
    '<a class="button outline" href="./#walk">Revenir à Balade</a></div></section>';
}
function walkScreenControls() {
  if(deviceGps()) return '';
  return '<div class="gps-screen-tools" data-walk-screen>'+
    (canKeepScreenLit()?'<button type="button" class="button outline" data-action="wake-screen" aria-pressed="'+keepScreenOn+
      '" aria-describedby="wake-status">Écran allumé</button>':'')+
    '<p id="wake-status" role="status">Le GPS se met en pause au verrouillage.</p></div>';
}
function gpsWalkPage() {
  const tabs='<details class="gps-walk-tabs"><summary>Onglets</summary><nav aria-label="Changer d’onglet pendant la promenade">'+
    ['settings','map','adventures','dogs','community','album'].map(tab=>
      '<button class="button outline" type="button" data-page="'+tab+'">'+pages[tab]+'</button>').join('')+'</nav></details>';
  return '<section class="walk-panel walk-session gps-walk" data-walk-state="'+walkState()+'" aria-label="Promenade GPS">'+
    '<h2 class="visually-hidden">'+walkTitle()+'</h2><div id="live-walk-map" class="walk-map" aria-label="Carte de la promenade"></div>'+
    '<div id="live-walk-relief" data-state="off" inert></div>'+
    '<p id="walk-map-tiles-status" role="status" hidden></p><p id="walk-relief-status" class="visually-hidden" role="status"></p>'+
    '<section id="walk-gps-waiting" aria-labelledby="walk-gps-waiting-title" hidden>'+
    '<div class="walk-gps-waiting-card">'+
    '<h3 id="walk-gps-waiting-title" role="status">Recherche de ta position…</h3>'+
    '<p id="walk-gps-waiting-detail"></p>'+
    '<div class="actions">'+action('walk-gps-retry',deviceGps()?'Réessayer le GPS':'Autoriser ma position','primary')+
      action('walk-gps-help','Aide GPS')+'</div></div></section>'+
    '<div class="gps-walk-top">'+tabs+
    '<div class="gps-walk-map-actions"><button class="button outline walk-relief-toggle" type="button" data-action="walk-relief"'+
    ' aria-pressed="false" aria-controls="live-walk-relief" disabled>Relief 3D</button>'+
    (pilotCity?'<button class="button outline walk-test-zone" type="button" data-action="test-territory" aria-pressed="'+
    Boolean(testTerritory?.walkId===draft.id)+'">Zone test</button>':'')+
    '<button class="button walk-sos" type="button" data-page="sos">SOS</button></div></div>'+
    '<div class="gps-walk-bottom">'+
    (draft.routePlan?routeGuideCard(true):'')+
    '<div class="gps-walk-location">'+
    '<button class="button outline walk-gps-help" type="button" data-action="walk-gps-help" hidden>Aide GPS</button>'+
    '<button class="icon-button" type="button" data-action="center-walk-map" aria-label="Suivre ma position" aria-pressed="'+
    followWalkCamera+'" title="Recentrer sur ma position">'+icon('locate-fixed')+'</button></div>'+
    '<div id="walk-territory-editor" hidden><p role="status">Centre du marquage à 10 m max. · Cercle de '+walkTerritoryDiameter+' m.</p><label class="walk-territory-public"><input type="checkbox" id="walk-territory-public"> Partager cette zone sur la carte WOOF pendant 7 jours</label><div class="actions">'+
    action('confirm-territory','Valider la zone','primary')+action('cancel-territory','Annuler')+'</div></div>'+
    '<div class="gps-walk-console"><div class="gps-walk-metrics"><div class="walk-signal compact-signal"><span class="walk-signal-dot" aria-hidden="true"></span>'+
    '<p id="gps-status" role="status"></p><span id="gps-accuracy" class="walk-signal-accuracy" hidden></span></div><span><strong id="clock"></strong><small>Durée</small></span>'+
    '<span><strong id="meters"></strong><small>Distance</small></span></div>'+
    '<p id="walk-interruption" class="gps-walk-interruption" role="status" hidden></p>'+
    walkScreenControls()+walkDock()+'</div></div></section>';
}
function walkPage() {
  if(localGps()) return gpsWalkPage();
  if(hosted&&!draft&&chosenMode===gpsMode) return walkHome();
  if(!me) return '<section class="panel walk-panel walk-setup"><header class="walk-session-head">'+
    '<div class="walk-session-glyph">'+icon('footprints')+'</div><div><p class="walk-session-tag">Sans géolocalisation</p>'+
    '<h2>Une promenade d’essai</h2><p>Suivez un parcours simulé avec Moka.</p></div></header>'+
    '<div class="walk-session-body"><div class="actions walk-entry">'+
    action('demo','Essayer la démo','primary','footprints')+
    (hosted?'':action('account','Connexion','outline'))+'</div></div></section>';

  const demo=draft?isSimulation(draft):hosted?chosenMode===simulationMode:me.demo;
  const mode=demo?'Simulation':nativeLocation?'GPS sur le téléphone':'GPS au premier plan';
  const context=draft?escape(walkDogNames(draft)||'Balade libre')+(demo?' · '+escape(routeCity(draft.city).name):''):
    demo?'Teste les commandes sur un trajet fictif.':'Garde le tracé et les chiffres de ta sortie.';
  const heading='<header class="walk-session-head"><div class="walk-session-glyph">'+icon('footprints')+'</div><div>'+
    '<p class="walk-session-tag">'+mode+'</p><h2>'+walkTitle()+'</h2><p>'+context+'</p></div></header>';
  let controls;
  if(draft) {
    const max=demo?routeCity(draft.city).samplePath.length-1:0;
    const position=Math.max(0,Math.min(draft.demoIndex-1,max));
    const metrics='<div class="recording walk-recording"><div><strong id="clock"></strong><small>Durée</small></div><div><strong id="meters"></strong><small>Distance</small></div>'+
      (me.game&&(!hosted||demo)?'<div><strong id="fix-count"></strong><small>Empreintes</small></div>':'')+'</div>';
    controls=metrics+'<div class="walk-signal"><span class="walk-signal-dot" aria-hidden="true"></span><p id="gps-status" role="status"></p>'+
      '<span id="gps-accuracy" class="walk-signal-accuracy" title="Précision estimée" hidden></span></div>'+
      (demo?'<div class="walk-mission"><div><strong>Progression du parcours</strong><span id="walk-progress-count"></span></div>'+
        '<div class="walk-progress-track" style="--walk-progress:'+(max?position/max:0)+'">'+
        '<span class="walk-progress-fill" aria-hidden="true"></span>'+
        '<progress class="visually-hidden" id="walk-progress" max="'+max+'" value="'+position+'" aria-label="Avancement du parcours"></progress></div></div>':'')+
      (draft.routePlan?routeGuideCard():'')+
      '<figure class="walk-map-frame"><figcaption><strong>'+icon('map')+' '+(demo?'Parcours d’essai':'Votre trajet')+'</strong>'+
      '<span>'+(demo?'Simulation':'Privé')+'</span></figcaption>'+
      '<div id="live-walk-map" class="detail-map walk-map" aria-label="Carte de la promenade"></div><p id="walk-location-status" class="map-location-status" hidden></p>'+
      (!demo?'<div class="actions walk-map-tools">'+action('center-walk-map','Me recentrer','outline','locate-fixed')+
        (draft.routePlan?action('fit-walk-map',draft.routePlan.path.length?'Tout le parcours':'Voir le départ','outline','map'):'')+'</div>':'')+'</figure>'+
      walkDock();
  } else if(me.dogs.length||hosted) {
    controls='<div class="actions walk-controls walk-entry">'+
      action('start',demo?'Démarrer la simulation':'Lancer la promenade','primary','footprints')+
      walkDogControls(demo)+
      (demo?'<label>Parcours simulé<select id="walk-city">'+walkCities.map(city=>
        '<option value="'+escape(city.id)+'"'+(city.id===selectedRoute?' selected':'')+'>'+escape(city.name)+'</option>').join('')+'</select></label>':'')+'</div>'+
      '<div class="walk-mission walk-setup-note">'+icon(demo&&me.game?'hexagon':'shield')+'<div><strong>'+
      (demo?'Parcours simulé':'Trajet privé')+'</strong><p>'+
      (demo?'Le trajet est fictif. Tu peux y essayer les empreintes.':nativeLocation?'Tu peux verrouiller l’écran pendant le suivi. Utilise Pause ou Terminer pour arrêter le GPS.':hosted?'Sur le web, le suivi GPS se suspend quand tu verrouilles l’écran. Il reprend quand tu reviens dans WOOF.':'Le trajet et les chiffres sont enregistrés dans ton historique.')+'</p></div></div>';
  } else {
    controls='<div class="walk-first-dog"><div><strong>Avec qui tu pars&nbsp;?</strong>'+
      '<p class="muted">Ajoute ton chien pour lui associer ses sorties et ses récompenses.</p></div>'+
      (hosted?action('add-local-dog','Ajouter mon chien','primary','dog'):
        '<button class="button primary" data-page="dogs">Mes chiens</button>')+'</div>';
  }
  if(!draft&&hosted) {
    controls='<div class="walk-mode-picker" role="group" aria-label="Type de balade">'+modeButton(gpsMode,'Balade GPS','locate-fixed',false)+
      modeButton(simulationMode,'Simulation','footprints',true)+'</div>'+controls;
  }
  const hero=hosted&&experiencesState().hero;
  return (hero?'<div class="panel experience-adventures"><p><strong>Aventure de '+escape(hero.dog.name)+'</strong> · '+escape(hero.place.name)+'</p>'+
    action('experience-menu','Ouvrir le chapitre','outline','paw-print')+'</div>':'')+'<section class="panel walk-panel '+(draft?'walk-session':'walk-setup')+'" data-walk-state="'+walkState()+'">'+heading+
    '<div class="walk-session-body">'+controls+'</div></section>'+
    (hosted?'':walkHistoryPanel());
}

function progressPanel() {
  if(!me?.walks.length||!historyWalks().length) return '';
  const {metrics}=accountProgress();
  return '<section class="panel progress-panel"><h2>'+(hosted?'Bilan des balades':'Depuis le début')+'</h2><dl class="progress-metrics">'+
    metrics.map(([label,value])=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('')+
    '</dl>'+action('progress-share','Partager ma progression','outline')+'</section>';
}

function accountProgress() {
  const walks=historyWalks();
  return progressReport(walks,hosted&&walks.length===me.walks.length?rewardProgress(me.rewards):undefined,
    hosted?false:me.demo);
}
function updateActiveWalk() {
  const button=$('#home-walk-start');
  const label=draft?(draft.ended?'Sauvegarder ma balade':draft.paused?'Reprendre ma balade':'Voir ma balade'):
    hosted?(plannedOuting?'Lancer la balade':'Commencer ma balade'):'Préparer une balade';
  button.querySelector('span').textContent=label;
  button.toggleAttribute('data-in-progress',Boolean(draft));
  button.setAttribute('aria-label',draft?label+' · '+km(draft.meters):label);
  const shortcut=$('#active-walk-shortcut');
  shortcut.hidden=!draft||page==='walk';
  shortcut.textContent=label;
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
  modal(dog?'Modifier la fiche':'Ajouter un chien',renderDogForm(dog,{social:hosted,quick:hosted&&!dog&&!me?.dogs.length}));
}

let networkFriends=[];
const networkDogIds=()=>new Set(JSON.parse(localStorage.getItem('woof-network-dogs')||'[]'));
async function registerFriendDog(dog) {
  const card=publicDog(dog);
  await friendNetwork(card.id,'register',{card:{id:card.id,name:card.name,breed:card.breed}});
  const ids=networkDogIds();
  ids.add(card.id);
  localStorage.setItem('woof-network-dogs',JSON.stringify([...ids]));
}
function sharedFriendCards() {
  try {return JSON.parse(localStorage.getItem('woof-shared-friend-cards')??'{}')??{};}
  catch {return {};}
}
function friendEntries() {
  const entries=new Map((me?.friends??[]).map(entry=>[entry.dogId+':'+entry.friend.id,entry]));
  const shared=sharedFriendCards();
  for(const {dog,item} of networkFriends) {
    if(!item.accepted) continue;
    const key=dog.id+':'+item.card.id;
    const entry=entries.get(key)??{dogId:dog.id,friend:cleanFriend(shared[key])??item.card};
    entries.set(key,{...entry,walking:item.walking});
  }
  return [...entries.values()];
}
function friendRequestRows() {
  const pending=networkFriends.filter(({item})=>!item.accepted);
  return pending.length?'<section class="panel friend-directory"><h2>Invitations</h2>'+pending.map(({dog,item})=>{
    const args=' data-dog-id="'+dog.id+'" data-id="'+item.card.id+'"';
    return '<article class="friend-row"><div><h3>'+escape(item.card.name)+'</h3><p class="muted">'+
      escape(dog.name)+' · '+(item.incoming?'Invitation reçue':'Invitation envoyée')+'</p></div><div class="actions">'+
      (item.incoming?'<button class="button primary" type="button" data-action="friend-accept"'+args+'>Accepter</button>':'')+
      '<button class="button outline" type="button" data-action="friend-network-remove"'+args+'>'+
      (item.incoming?'Refuser':'Annuler')+'</button></div></article>';
  }).join('')+'</section>':'';
}
function friendsPage() {
  const view=friendsSection();
  if(view) return renderFriends(me,{view,incoming:incomingFriend,friends:friendEntries(),requests:friendRequestRows(),
    dogCards:view==='find'?(me?.dogs??[]).map(dog=>renderDogCard(dog,{social:true,territoryArea:measuredDogTerritory(dog.id)})).join(''):''});
  return '<nav class="adventure-menu" aria-label="Rubriques des amis">'+
    [['buddies','Les copains','Le carnet d’amitié de ton chien.'],['find','Trouver des copains','Partage une fiche ou ouvre celle d’un autre chien.']].map(([id,label,description])=>
      '<button class="adventure-menu-entry" type="button" data-action="friends-section" data-id="'+id+'"><img class="menu-art" src="menu-art/'+id+
      '.webp" alt=""><span><strong>'+label+'</strong><small>'+description+'</small></span><b aria-hidden="true">›</b></button>').join('')+'</nav>';
}
function openFriendsSection(view) {
  const hash='#community'+(view?'/'+view:'');
  if(location.hash!==hash) history.pushState(null,'',hash);
  if(page==='community') render();
  else nav('community',{updateUrl:false});
  window.scrollTo({top:0,behavior:'instant'});
}
function recordAdventureActivity(activity) {
  if(!hosted||!me||!activity.length) return;
  try {me.adventureActivity=demoApi('rewards/activity','POST',activity);}
  catch {}
}

let friendRefresh;
async function refreshFriendNetwork() {
  if(!hosted||!me||friendRefresh||document.hidden) return;
  const ids=networkDogIds();
  const dogs=me.dogs.filter(dog=>ids.has(dog.socialId));
  if(!dogs.length) return;
  const pending=friendRefresh=Promise.allSettled(dogs.map(async dog=>{
    const {items}=await friendNetwork(dog.socialId,'list');
    return items.flatMap(item=>{
      const card=cleanFriend(item.card);
      return card?[{dog,item:{...item,card}}]:[];
    });
  }));
  try {
    const results=await pending;
    const updated=results.flatMap((result,index)=>result.status==='fulfilled'?result.value:networkFriends.filter(entry=>entry.dog.id===dogs[index].id));
    if(JSON.stringify(networkFriends)!==JSON.stringify(updated)) {
      networkFriends=updated;
      recordAdventureActivity(updated.filter(({item})=>item.accepted&&Number.isSafeInteger(item.acceptedAt)).map(({dog,item})=>({
        kind:'friend',id:[dog.socialId,item.card.id].sort().join('_'),at:item.acceptedAt,
      })));
      const pending=updated.filter(({item})=>item.incoming&&!item.accepted).length;
      const tab=$('.rail nav [data-page="community"]');
      if(tab) {
        tab.toggleAttribute('data-inbox-pending',pending>0);
        tab.setAttribute('aria-label',pending?'Amis · '+pending+' demande'+(pending===1?'':'s'):'Amis');
      }
      if(page==='community'&&friendsSection()==='find') {
        const panel=$('.friend-requests');
        if(panel) {panel.innerHTML=friendRequestRows();icons(panel);}
      }
      if(page==='community'&&friendsSection()==='buddies'&&!$('#dialog').open) {
        const panel=$('.friend-directory');
        if(panel) {
          const preview=document.createElement('template');
          preview.innerHTML=friendsPage();
          panel.replaceWith(preview.content.querySelector('.friend-directory'));
        }
      }
    }
  } finally {friendRefresh=undefined;}
}
const publishedPresence=new Map();
function syncFriendPresence(hidden=document.hidden) {
  if(!hosted) return;
  const activeDogs=new Set(localGps()&&!draft.paused&&!draft.ended&&!hidden?
    draft.dogIds??[draft.dog]:[]);
  const eligible=new Set(networkFriends.filter(({item})=>item.accepted&&item.visible)
    .map(({dog})=>dog.socialId));
  for(const dog of me?.dogs??[]) {
    const key=dog.socialId, previous=publishedPresence.get(key);
    const active=activeDogs.has(dog.id)&&eligible.has(key);
    const now=Date.now();
    if(previous?.pending||(!previous&&!active)) continue;
    if(previous?.failed&&now-previous.at<5000) continue;
    if(!previous?.failed&&previous?.active===active&&(!active||now-previous.at<30_000)) continue;
    const state={active,at:now,pending:true};
    publishedPresence.set(key,state);
    void friendNetwork(key,'presence',{active}).then(()=>{
      state.pending=false;
      syncFriendPresence();
    }).catch(()=>{
      state.pending=false;
      state.at=Date.now();
      state.failed=true;
    });
  }
}
setInterval(()=>void refreshFriendNetwork(),20_000);

function shareDog(dog) {
  const profile=dog&&publicDog(dog);
  if(!profile) return;
  void registerFriendDog(dog).catch(()=>notice('Le lien peut être copié. Les demandes d’ami sont momentanément indisponibles.'));
  modal('Partager la fiche','<div data-dog-share-preview></div><p class="muted">Choisis les informations à envoyer. Le destinataire peut transmettre le lien.</p>'+
    '<div class="dog-share-options"><label><input type="checkbox" data-share-photo checked> Photo du chien</label>'+
    '<label><input type="checkbox" data-share-details checked> Âge et poids</label>'+
    '<label><input type="checkbox" data-share-temperament checked> Tempérament et conseils de rencontre</label></div>'+
    '<label>Lien à partager<input data-dog-link readonly></label><div class="actions friend-share-actions">'+
    '<button class="button primary" type="button" data-dog-native>Partager le lien</button>'+
    '<button class="button outline" type="button" data-dog-copy>Copier le lien</button>'+
    '<button class="button outline" type="button" data-dog-qr>Afficher le QR code</button></div>'+
    '<div class="dog-share-qr" hidden></div><p class="muted" data-dog-share-status role="status"></p>');
  const field=$('[data-dog-link]'), share=$('[data-dog-native]'), status=$('[data-dog-share-status]');
  const details=$('[data-share-details]'), temperament=$('[data-share-temperament]'), photoOption=$('[data-share-photo]');
  let portrait;
  const copy=$('[data-dog-copy]');
  const qrButton=$('[data-dog-qr]'), qrPanel=$('.dog-share-qr');
  const data=()=>({title:'Fiche de '+profile.name,url:field.value});
  const refresh=()=>{
    const snapshot={id:profile.id,name:profile.name,breed:profile.breed,...(profile.cosmetics?{cosmetics:profile.cosmetics}:{})};
    if(photoOption.checked&&portrait) snapshot.portrait=portrait;
    if(details.checked) Object.assign(snapshot,{age:profile.age,weight:profile.weight});
    if(temperament.checked) Object.assign(snapshot,dogTraits(profile));
    $('[data-dog-share-preview]').innerHTML=friendCard(snapshot);
    field.value=friendLink(snapshot);
    share.hidden=!canShareData(data());
    qrPanel.hidden=true;
    qrPanel.replaceChildren();
    status.textContent='';
  };
  details.addEventListener('change',refresh);
  temperament.addEventListener('change',refresh);
  photoOption.addEventListener('change',refresh);
  refresh();
  copy.disabled=share.disabled=qrButton.disabled=true;
  const scope=photoAccountKey(me,{hosted});
  void listPhotos(scope,{dogId:dog.id,walkId:null})
    .then(([photo])=>photo&&makeFriendPortrait(photo.blob))
    .then(result=>{portrait=result;})
    .catch(()=>{})
    .finally(()=>{
      if(!field.isConnected||!$('#dialog').open) return;
      refresh();
      copy.disabled=share.disabled=qrButton.disabled=false;
    });
  share.addEventListener('click',async()=>{
    try { await navigator.share(data()); }
    catch(error) {if(error.name!=='AbortError') status.textContent='Tu peux copier le lien pour l’envoyer.';}
  });
  $('[data-dog-copy]').addEventListener('click',async()=>{
    try { await navigator.clipboard.writeText(field.value);status.textContent='Lien copié.'; }
    catch {field.focus();field.select();status.textContent='Le lien est sélectionné pour être copié.';}
  });
  qrButton.addEventListener('click',async()=>{
    const url=field.value;
    qrButton.disabled=true;
    try {
      const {default:qrcode}=await import('./vendor/qrcode.js?v=48');
      if(!field.isConnected||field.value!==url) return;
      const qr=qrcode(0,portrait&&photoOption.checked?'L':'M');
      qr.addData(url);
      qr.make();
      const size=qr.getModuleCount(), scale=6;
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=(size+8)*scale;
      canvas.setAttribute('role','img');
      canvas.setAttribute('aria-label','Code QR de la fiche de '+profile.name);
      const context=canvas.getContext('2d');
      context.fillStyle='#fff';
      context.fillRect(0,0,canvas.width,canvas.height);
      context.fillStyle='#121015';
      for(let y=0;y<size;y++) {
        for(let x=0;x<size;x++) {
          if(qr.isDark(y,x)) context.fillRect((x+4)*scale,(y+4)*scale,scale,scale);
        }
      }
      qrPanel.replaceChildren(canvas);
      qrPanel.hidden=false;
    } catch {status.textContent='Ce QR code est indisponible. Tu peux copier le lien.';}
    finally {qrButton.disabled=false;}
  });
}
const gpsMessages={
  denied:'Localisation bloquée',
  prompt:'Localisation à confirmer',
  unavailable:'Position GPS indisponible',
  timeout:'GPS en attente',
};
const browserGpsIssue=error=>error?.code===1||error?.name==='SecurityError'?'denied':error?.code===3?'timeout':'unavailable';
function savedGpsIssue(status) {
  if(typeof status!=='string') return undefined;
  if(status.startsWith('Localisation refusée')||status.startsWith('Autorise la position précise')) return 'denied';
  if(status.startsWith('Active la localisation')) return 'unavailable';
  return Object.keys(gpsMessages).find(key=>gpsMessages[key]===status);
}
const gpsError=error=>browserGpsIssue(error)==='denied'?
  'Autorise la localisation pour WOOF dans ton navigateur, puis réessaie.':
  browserGpsIssue(error)==='timeout'?'Le GPS met du temps à répondre. Réessaie dans un endroit dégagé.':
    'Position indisponible. Vérifie que la localisation est activée sur ton appareil.';
const gpsOptions={enableHighAccuracy:true,timeout:12_000,maximumAge:0};
const gpsProbeInterval=20_000;
const estimateFreshness=60_000;
async function browserGpsPermission() {
  try {return (await navigator.permissions?.query({name:'geolocation'}))?.state;} catch {return undefined;}
}
function openGpsHelp() {
  const reason={
    denied:deviceGps()?'Autorise WOOF à utiliser la position dans les réglages du téléphone.':
      'Le navigateur a refusé la demande. Ouvre les autorisations du site WOOF près de l’adresse et remets la localisation sur « Demander » ou « Autoriser » si l’option apparaît.',
    prompt:'Touche « Reprendre la balade » puis accepte la demande de localisation du navigateur.',
    unavailable:'Vérifie que la localisation est activée sur ton appareil. Si elle est déjà active, essaie dans un endroit dégagé.',
    timeout:'Le téléphone cherche encore ta position. Garde WOOF à l’écran et essaie dans un endroit dégagé.',
  }[gpsIssue]??(gpsSignal==='weak'?
    'Essaie dans un endroit dégagé et attends une position plus fiable avant de partir.':
    'Si ton téléphone te demande une autorisation, choisis « Autoriser » ou « Pendant l’utilisation ».');
  const precise=appleMobile?
    'Sur iPhone, ouvre Réglages → Confidentialité et sécurité → Service de localisation, puis active « Position exacte » pour WOOF ou le navigateur utilisé.':
    'Vérifie que la position précise est autorisée pour WOOF ou pour le navigateur utilisé.';
  const screen=deviceGps()?'':'<p>Sur le web, le suivi se met en pause lorsque l’écran est verrouillé. '+
    (canKeepScreenLit()?'Touche « Écran allumé » sur la carte pour limiter la mise en veille.':'Garde WOOF ouvert à l’écran pendant la balade.')+'</p>';
  modal('Localisation de la balade','<p>'+escape(reason)+'</p><p>'+escape(precise)+'</p>'+screen+'<div class="actions walk-confirm-actions">'+
    (gpsIssue?action('walk-gps-retry',deviceGps()?'Réessayer le GPS':'Autoriser ma position','primary'):'')+
    action('close','Fermer')+'</div>');
}
function openGpsBrowserHelp() {
  modal('Débloquer la localisation',
    '<p>Ton navigateur a refusé l’accès à ta position pour ce site.</p>'+
    '<p>Dans les infos du site WOOF, à gauche de l’adresse, remets la localisation sur « Demander » ou « Autoriser » si ce réglage apparaît. Retourne ensuite sur WOOF et touche « Autoriser ma position ».</p>'+
    '<p>Si le réglage du site est introuvable, ouvre cette même adresse directement dans Safari ou dans un autre navigateur.</p>'+
    '<label>Adresse à copier<input dir="ltr" readonly value="'+escape(location.href)+'"></label>');
}
function oneFix(options=gpsOptions) {
  if(!navigator.geolocation) return Promise.reject(new Error('Ouvre WOOF dans ton navigateur pour utiliser la localisation.'));
  return new Promise((resolve,reject)=>{
    const fail=error=>reject(new Error(gpsError(error),{cause:error}));
    try {navigator.geolocation.getCurrentPosition(resolve,fail,options);}
    catch(error) {fail(error);}
  });
}
const fix = p => ({lat:p.coords.latitude,lng:p.coords.longitude,accuracy:p.coords.accuracy,t:Math.round(p.timestamp)});
function locationZoom(accuracy,maxZoom=18) {
  return Number.isFinite(accuracy)?Math.max(10,Math.min(maxZoom,Math.floor(23-Math.log2(Math.max(8,accuracy))))):15;
}
function updateArea(name) {
  $('#area').textContent=name;
  const demoPrefix='Secteur de démo · ';
  $('#explore-area').textContent=name.startsWith(demoPrefix)?name.slice(demoPrefix.length)+' · Démo':name;
  $('.map-heading [data-action="city-picker"]')?.setAttribute('aria-label','Choisir une ville. Secteur affiché : '+name);
}
function cityView(city) {
  const start=city.samplePath?.[0];
  return start&&(hosted||me?.demo)&&!draft ? [(city.lat+start[0])/2,(city.lng+start[1])/2] : [city.lat,city.lng];
}
function selectCity(city) {
  localOutingOrigin=null;
  homeFix=null;
  outingMarkers.clearLayers();
  selectedCity=city;
  directory.setCity(city);
  if(city.samplePath?.length>1 && !draft) selectedRoute=city.id;
  updateArea(homeCity||!hosted?city.name:'Secteur de démo · '+city.name);
  if(!hosted) drawLandmarks();
  mapStatus();
  map.setView(cityView(city),city.zoom||14,motionAllowed()?{}:{animate:false});
  territories();
  updateCompanions(false);
  outingPanel.cityChanged();
  renderHomeOuting();
}
function chooseHomeCity(city) {
  homeCity=city;
  try {localStorage.setItem(cityPreferenceKey,JSON.stringify({id:city.id,name:city.name,lat:city.lat,lng:city.lng}));} catch {}
  if(page==='map'&&exploreSection()==='services') directory.setCity(city);
  else {
    selectCity(city);
    if(page==='map'&&exploreSection()==='territories') {
      exploreGpsHidden=true;
      $('#explore-gps-permission').hidden=true;
    }
  }
}
async function locateHome() {
  if(homePositionRequest) return homePositionRequest;
  const requestedCity=homeCity;
  homePositionRequest=(async()=>{
    const position=fix(await oneFix());
    if(homeCity!==requestedCity) return;
    if(!validPosition(position)) throw new Error('Position indisponible. Tu peux choisir ta ville.');
    homeFix=mapPose(undefined,position);
    localOutingOrigin={name:'Ta position',lat:position.lat,lng:position.lng};
    updateArea('Ta position');
    map.setView([position.lat,position.lng],locationZoom(position.accuracy),{animate:false});
    updateCompanions(false);
    directory.setCity(localOutingOrigin);
    outingPanel.cityChanged();
    renderHomeOuting();
  })();
  try {await homePositionRequest;} finally {homePositionRequest=undefined;}
}
function openExploreSection(view) {
  const hash=view==='menu'?'#map':'#map/'+view;
  if(location.hash!==hash) history.pushState(null,'',hash);
  if(page!=='map') nav('map',{updateUrl:false});
  else render();
  window.scrollTo({top:0,behavior:'instant'});
  const heading=view==='menu'?$('.explore-menu-title h1'):$('#explore-view-title');
  heading?.focus({preventScroll:true});
}
function openExploreMap() {
  openExploreSection('territories');
  if(navigator.connection?.saveData) return;
  requestAnimationFrame(()=>{
    if(page==='map'&&exploreSection()==='territories') mapExplore.open();
  });
}
function openRefugeDirectory(city) {
  openExploreSection('services');
  mapExplore.close();
  directory.open('shelter');
  if(city) directory.setCity(city);
}
function locateExplore() {
  const status=$('#explore-gps-status');
  const panel=$('#explore-gps-permission')??status;
  const unlock=$('#explore-gps-unlock');
  exploreGpsHidden=false;
  panel.hidden=false;
  if(exploreGpsRequest) return exploreGpsRequest;
  const requestedCity=homeCity;
  const isCurrent=()=>!exploreGpsHidden&&homeCity===requestedCity&&page==='map'&&exploreSection()==='territories'&&!document.hidden;
  if(unlock) unlock.hidden=true;
  status.textContent='Autorise l’accès si ton navigateur te le demande…';
  function centerPosition(position) {
    homeFix=mapPose(undefined,position);
    updateArea('Ta position');
    const precision=companionAccuracyText(position.accuracy);
    if(position.accuracy>10&&precision) $('#explore-area').textContent='Ta position · '+precision;
    map.setView([position.lat,position.lng],locationZoom(position.accuracy,16),{animate:false});
    updateCompanions(false);
    territories();
  }
  exploreGpsRequest=oneFix().then(async raw=>{
    if(!isCurrent()) return;
    const position=fix(raw);
    if(!validPosition(position)) throw new Error('Position indisponible.');
    centerPosition(position);
    if(position.accuracy>20&&!draft) {
      status.textContent='Position estimée. Recherche d’un signal plus précis…';
      const refined=await oneFix({...gpsOptions,timeout:6000}).then(fix).catch(()=>null);
      if(!isCurrent()) return;
      if(validPosition(refined)&&refined.t>=position.t&&refined.accuracy>=0&&refined.accuracy<position.accuracy) centerPosition(refined);
    }
    exploreGpsHidden=true;
    panel.hidden=true;
  }).catch(error=>{
    if(!isCurrent()) return;
    const blocked=browserGpsIssue(error.cause)==='denied';
    status.textContent=blocked?'Le navigateur a refusé la demande de localisation.':error.message;
    if(unlock) unlock.hidden=!blocked;
  }).finally(()=>{exploreGpsRequest=undefined;});
  return exploreGpsRequest;
}
function renderHomeShortcuts() {
  const root=$('#home-shortcuts');
  if(!root) return;
  const cards=[];
  if(hosted&&!draft) {
    let savedId;
    try {savedId=demoApi('saved-outings','GET').filter(id=>id!==plannedOuting?.outingId).at(-1);} catch {}
    const privateWalk=me?.walks.find(walk=>walk.favorite&&walk.mode===gpsMode&&trackPointCount(walk)>=2&&walk.meters>=8);
    const shortcut=(label,name,button)=>'<article class="home-shortcut"><div><p class="home-outing-meta">'+label+
      '</p><h3>'+escape(name)+'</h3></div>'+button+'</article>';
    if(plannedOuting) cards.push(shortcut('Départ préparé',plannedOuting.name,action('home-open-plan','Voir la préparation','outline','route')));
    if(savedId) {
      const name=getOuting(savedId)?.name??'Dernier parcours gardé';
      cards.push(shortcut('Parcours gardé',name,'<button type="button" class="button outline" data-action="home-open-saved" data-id="'+
        escape(savedId)+'">Ouvrir le parcours</button>'));
    }
    if(privateWalk) cards.push(shortcut('Favori de ton carnet',privateWalk.title||privateWalk.routeName||date(privateWalk.started),
      '<button type="button" class="button outline" data-action="home-repeat" data-walk-id="'+escape(privateWalk.id)+'">Refaire la balade</button>'));
  }
  root.hidden=cards.length===0;
  root.innerHTML=cards.join('');
  icons(root);
}
function renderHomeOuting() {
  const root=$('#home-outing');
  if(!root) return;
  renderHomeShortcuts();
  const origin=localOutingOrigin??homeCity;
  const dog=me?.dogs.find(item=>item.id===selectedDog)??me?.dogs[0];
  $('#home-outing-heading').textContent=dog?'On sort avec '+dog.name+' ?':'Ta prochaine balade';
  homeChoice=origin&&findOutings('dog',{center:[origin.lat,origin.lng],radiusKm:20})
    .find(outing=>(!homeDuration||outing.tags.includes(homeDuration))&&(!homeQuiet||outing.tags.includes('quiet')));
  const tools=action('home-locate','Autour de moi','outline','locate-fixed')+
    action('city-picker',origin?'Changer de ville':'Choisir une ville','outline','map-pin');
  const durations='<label>Temps disponible<select id="home-duration"><option value="">Tous les formats</option>'+
    ['short','half','hour','long'].map(key=>'<option value="'+key+'"'+(key===homeDuration?' selected':'')+'>'+outingFilters[key].label+'</option>').join('')+
    '</select></label><label class="home-outing-quiet"><input id="home-quiet" type="checkbox"'+(homeQuiet?' checked':'')+'> Au calme</label>';
  const catalog='<button type="button" class="button outline" data-outing-filter="'+(homeDuration||'short')+'">Voir le catalogue</button>';
  const choice=homeChoice?'<article class="home-outing-choice"><div class="home-outing-copy">'+
    '<p class="home-outing-meta">'+escape([homeChoice.city,homeChoice.duration.label,km(homeChoice.distanceFromCenterKm*1000)+' à vol d’oiseau'].join(' · '))+'</p>'+
    '<h3>'+escape(homeChoice.name)+'</h3><p>'+escape(homeChoice.access)+'</p><p class="muted">'+escape(homeChoice.start)+'</p>'+
    (homeQuiet?'<p class="muted">L’affluence et le bruit peuvent varier selon l’heure.</p>':'')+
    '<a href="'+escape(homeChoice.source.url)+'" target="_blank" rel="noopener noreferrer">'+escape(outingSourceLabel(homeChoice.source))+'</a></div>'+
    '<div class="actions">'+action('home-outing-view','Voir la balade','primary','route')+catalog+'</div></article>':
    '<p class="muted">'+(origin?'Aucune suggestion avec un accès chien documenté pour ce choix. Le catalogue indique quand l’accès est à vérifier.':
      'Choisis ton secteur pour voir des balades près de toi. Le catalogue s’ouvre sur '+escape(selectedCity.name)+' tant que tu n’as pas choisi de secteur.')+'</p>';
  root.innerHTML='<div class="home-outing-filters"><div class="actions">'+tools+'</div>'+(origin?durations:'')+'</div>'+choice;
  icons(root);
}
function center(p) {
  map.setView([p.lat,p.lng],16,motionAllowed()?{}:{animate:false});
  updateArea(draft&&isSimulation(draft)?routeCity(draft.city).name:'Votre position');
}
function showOuting(outing,path=outingTrack(outing)) {
  if(page!=='map'||exploreSection()!=='territories') openExploreSection('territories');
  $('#explore-gps-permission').hidden=true;
  map.invalidateSize({pan:false});
  exploreFullscreen.close({restoreFocus:false});
  mapExplore.close();
  outingMarkers.clearLayers();
  const popup=document.createElement('div');
  const title=document.createElement('strong');
  title.textContent=outing.name;
  const label=document.createElement('p');
  label.textContent=[outing.duration.label,outing.source.officialTrack?km(outing.distanceKm*1000):'',
    outing.summary?.length<60?outing.summary:''].filter(Boolean).join(' · ');
  const start=document.createElement('a');
  const directions=outingDirections(outing);
  start.href=directions.href;
  const hasTrack=outing.source.imported||outing.source.officialTrack;
  start.className='button '+(hasTrack?'outline':'primary');
  start.textContent=directions.label;
  start.target='_blank';
  start.rel='noopener noreferrer';
  const actions=document.createElement('div');
  actions.className='actions';
  actions.append(start);
  if(!outing.source.imported&&outing.source.url) {
    const feedback=document.createElement('button');
    feedback.type='button';
    feedback.className='button outline';
    feedback.textContent='Signaler un souci';
    feedback.addEventListener('click',()=>previewRouteFeedback(outing));
    actions.append(feedback);
    if(publicOutingId(outing.id)) {
      const share=document.createElement('button');
      share.type='button';
      share.className='button outline';
      share.textContent=outing.source.officialTrack?'Partager la fiche':'Partager le parcours';
      share.addEventListener('click',()=>offerLink(outing.name,walkLink('sortie',outing.id),'Ce lien ouvre la fiche publique du parcours.'));
      actions.append(share);
    }
  }
  popup.append(title,label);
  if(!outing.source.imported) {
    const access=document.createElement('p');
    access.textContent=outingAccessLabel(outing);
    popup.append(access);
  }
  popup.append(actions);
  if(hosted&&!draft) {
    const choose=document.createElement('button');
    choose.type='button';
    choose.className='button '+(hasTrack?'primary':'outline');
    choose.textContent=outing.source.officialTrack?'Préparer ce tracé':'Préparer ma balade';
    choose.addEventListener('click',()=>{
      keepPlannedOuting(outingPlan(outing,path));
      prepareGps().catch(error=>notice(error.message));
    });
    actions.append(choose);
  }
  if(path.length>1) {
    L.polyline(path,{color:'#fff',weight:9,interactive:false}).addTo(outingMarkers);
    L.polyline(path,{color:'#2845c4',weight:5,interactive:false}).addTo(outingMarkers);
    map.fitBounds(path,{padding:[25,25],maxZoom:17,animate:false});
    const gpx=document.createElement(outing.source.officialTrack?'a':'button');
    gpx.className='button outline';
    gpx.textContent=outing.source.officialTrack?'GPX officiel':'Télécharger GPX';
    if(outing.source.officialTrack) {
      gpx.href=outing.source.routeUrl;
      gpx.target='_blank';
      gpx.rel='noopener noreferrer';
    } else {
      gpx.type='button';
      gpx.addEventListener('click',()=>downloadGpx(outing.name,'woof-parcours.gpx',[path],outing.source.imported?{}:{
        description:outing.source.name+' · '+outing.source.checkedOn+' · Tracé simplifié',source:outing.source.url,
      }));
    }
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

function previewRouteFeedback(outing) {
  modal('Signaler un souci sur ce parcours','<p>'+escape(outing.name)+'</p>'+
    '<label>Type de souci<select data-route-category>'+
    '<option>Accès ou entrée</option><option>Règle concernant les chiens</option><option>Travaux ou fermeture</option>'+
    '<option>Tracé ou indication</option><option>Autre</option></select></label>'+
    '<label>Qu’est-ce qui a changé ?<textarea rows="4" maxlength="400" data-route-feedback placeholder="Ex. accès fermé, départ déplacé, chiens tenus en laisse"></textarea></label>'+
    '<p class="muted">Prépare un message que tu pourras transmettre au gestionnaire du lieu.</p>'+
    '<div class="actions"><button type="button" class="button primary" data-route-send>Partager le signalement</button>'+
    '<button type="button" class="button outline" data-route-copy>Copier le signalement</button></div>'+
    '<p class="muted" role="status" data-route-status></p>');
  const dialog=$('#dialog');
  const field=dialog.querySelector('[data-route-feedback]'), status=dialog.querySelector('[data-route-status]');
  const category=dialog.querySelector('[data-route-category]');
  const build=()=>['Signalement WOOF · '+outing.name,category.value,outing.source.url,field.value.trim()].filter(Boolean).join('\n');
  const copy=dialog.querySelector('[data-route-copy]'), share=dialog.querySelector('[data-route-send]');
  async function copyFeedback() {
    try {
      await navigator.clipboard.writeText(build());
      status.textContent='Signalement copié. Tu peux l’envoyer à ton contact.';
    } catch {status.textContent=build();}
  }
  copy.addEventListener('click',copyFeedback);
  share.hidden=!canShareData({text:build()});
  share.addEventListener('click',async()=>{
    try {await navigator.share({text:build()});}
    catch(error) {if(error.name!=='AbortError') await copyFeedback();}
  });
}
function previewGpx(routes) {
  function show(route) {
    showOuting({...route,duration:{label:km(route.meters)+' · fichier GPX'},source:{imported:true}},route.path);
  }
  if(routes.length===1) {show(routes[0]);return;}
  const options=routes.map((item,index)=>'<li><div><strong>'+escape(item.name)+'</strong><span>'+escape(km(item.meters))+'</span></div>'+
    '<button type="button" class="button outline" data-gpx-route="'+index+'" aria-label="Voir le parcours '+escape(item.name)+'">Voir la carte</button></li>').join('');
  modal('Parcours GPX','<p>Choisis un tracé à afficher sur la carte.</p><ol class="import-route-list">'+options+'</ol>');
  const dialog=$('#dialog');
  for(const button of dialog.querySelectorAll('[data-gpx-route]')) button.addEventListener('click',()=>{
    const route=routes[Number(button.dataset.gpxRoute)];
    dialog.close();
    show(route);
  });
}

function backupSummary(counts) {
  return [[counts.dogs,'fiche chien','fiches chiens'],[counts.walks,'balade','balades'],
    [counts.walkEdits,'balade mise à jour','balades mises à jour'],
    [counts.friends,'ami','amis'],[counts.favorites,'favori','favoris'],[counts.photos,'photo','photos'],[counts.points,'point','points']]
    .filter(([count])=>count>0).map(([count,single,plural])=>count+' '+(count===1?single:plural)).join(' · ');
}

function previewBackup(backup) {
  const items=backupSummary({dogs:backup.dogs.length,walks:backup.walks.length,friends:backup.friends.length,
    favorites:backup.savedOutings.length,photos:backup.photos?.length,points:rewardProgress(backup.rewards).points});
  modal('Importer le carnet','<p class="backup-summary">'+escape(items||'Sauvegarde vide')+'</p>'+
    '<p>La fusion ajoute les éléments manquants et conserve les titres et favoris les plus récents.</p>'+
    '<button type="button" class="button primary" data-merge-backup>Fusionner le carnet</button><p class="muted" data-import-status role="status"></p>');
  const button=$('[data-merge-backup]'), status=$('[data-import-status]');
  button.addEventListener('click',async()=>{
    button.disabled=true;
    try {
      status.textContent='Fusion du carnet…';
      const {profile,counts,dogIds}=await api('backup/import','POST',backup);
      me=profile;
      let photosFailed=false;
      const photos=matchBackupPhotos(backup,profile,dogIds);
      if(photos.length) {
        status.textContent='Restauration des photos…';
        try {
          const added=await restorePhotos(photoAccountKey(profile,{hosted}),photos);
          counts.photos=added.photos;
        } catch {photosFailed=true;}
      }
      const dialog=$('#dialog');
      if(dialog.contains(button)) dialog.close();
      sync();
      $('[data-action="open-backup"]')?.focus();
      const summary=backupSummary(counts);
      const unlinked=(backup.photos?.length??0)-photos.length;
      if(photosFailed) notice('Carnet restauré. Réimporte ce fichier pour réessayer d’ajouter les photos.');
      else if(unlinked) notice((summary?'Carnet importé · '+summary+'. ':'')+
        (unlinked===1?'Une photo est sans correspondance dans ton historique.':unlinked+' photos sont sans correspondance dans ton historique.'));
      else notice(summary?'Carnet importé · '+summary:'Ce fichier n’ajoute aucun élément à ton carnet.');
      playCue('saved');
    } catch(error) {
      status.textContent=error.name==='QuotaExceededError'?'Le navigateur manque d’espace pour cette sauvegarde.':error.message;
    } finally {button.disabled=false;}
  });
}
function applyMapStyle() {
  $('.map-wrap').dataset.mapStyle=mapStyle;
  const walkMap=$('#live-walk-map');
  if(walkMap) walkMap.dataset.mapStyle=mapStyle;
  for(const button of document.querySelectorAll('[data-action="map-style"]')) {
    button.setAttribute('aria-pressed',String(!exploringMap&&button.dataset.style===mapStyle));
  }
  $('[data-explore-toggle]').setAttribute('aria-pressed',String(exploringMap));
  for(const button of document.querySelectorAll('[data-action="map-avatar"]')) {
    button.setAttribute('aria-pressed',String(button.dataset.avatar===avatarMode));
  }
}
function simulatedStart() {
  const point=selectedCity.samplePath?.[0];
  return point?{lat:point[0],lng:point[1]}:null;
}
function mapPositionStale(point) {
  return Boolean(point&&((draft&&(draft.paused||draft.ended||gpsFix&&gpsSignal==='weak'))||Date.now()-point.t>locationFreshness));
}
function updateCompanions(animate=true) {
  const live=draft?(walkPose??gpsFix??(page==='walk'&&localGps()?walkApproximate:undefined)):(homeFix??gpsFix);
  const simulation=draft?isSimulation(draft):Boolean(hosted||me?.demo)&&!live;
  const preview=simulation&&!last;
  const point=simulation?(walkPose??last??simulatedStart()):live;
  const dog=draft?me?.dogs.find(item=>item.id===draft.dog)??(simulation?demoCompanion:null):
    me?.dogs.find(item=>item.id===selectedDog)??me?.dogs[0]??(simulation?demoCompanion:null);
  const stale=!simulation&&mapPositionStale(point);
  shownPositionStale=stale;
  const mode=!dog?'person':page==='walk'&&localGps()?'dog':avatarMode;
  const settings={dog,approximate:point===walkApproximate&&Boolean(point),mode,simulated:simulation,animate,stale};
  if(page==='map') {
    if(exploringMap) mapCompanion.clear();
    else mapCompanion.update(point,settings);
    mapExplore.updateCompanion(point,settings);
  }
  else if(page==='walk') {
    if(!walkRelief?.ready) walkCompanion?.update(draft?point:null,settings);
    walkRelief?.update(draft,point,settings);
    syncWalkReliefControls();
  }
  const status=$(page==='map'?'#map-location-status':'#walk-location-status');
  const accuracy=point&&!simulation?companionAccuracyText(point.accuracy):'';
  const gps=accuracy?(stale?'Dernière position connue · GPS ':'Position estimée · GPS ')+accuracy:'Précision GPS indisponible';
  const label=point?(simulation?(preview?'Aperçu simulé · départ':'Position simulée'):gps):'';
  if(status) {
    status.hidden=!label;
    if(status.textContent!==label) status.textContent=label;
  }
}
function drawRoute(animate=true) {
  const track=page==='map'?mapTrace:walkTrace;
  track?.update(draft?.points);
  updateCompanions(animate);
  followWalkPosition();
}
function setWalkFollow(follow) {
  followWalkCamera=follow;
  $('[data-action="center-walk-map"]')?.setAttribute('aria-pressed',String(follow));
}
function walkCameraViewport(height) {
  const mapTop=activeMap.getContainer().getBoundingClientRect().top;
  const top=Math.max(0,($('.gps-walk-top')?.getBoundingClientRect().bottom??mapTop)-mapTop);
  const bottom=Math.min(height,($('.gps-walk-bottom')?.getBoundingClientRect().top??mapTop+height)-mapTop);
  return bottom-top>=64?{top,bottom}:{top:0,bottom:height};
}
function fitWalkPlan(animate=motionAllowed()) {
  const plan=draft?.routePlan;
  if(!activeMap||!plan) return;
  if(walkRelief?.ready) {
    walkRelief.fitPlan(plan,animate);
    return;
  }
  const {y:height}=activeMap.getSize();
  const {top,bottom}=localGps()?walkCameraViewport(height):{top:0,bottom:height};
  const traced=plan.path.length>1;
  activeMap.fitBounds(traced?plan.path:[plan.center],{
    paddingTopLeft:[24,top+24],
    paddingBottomRight:[24,height-bottom+24],
    maxZoom:traced?17:16,
    animate,
  });
}
function syncWalkReliefControls() {
  const toggle=$('[data-action="walk-relief"]');
  if(!toggle||!walkRelief) return;
  toggle.disabled=!walkRelief.active&&(!(gpsFix??walkApproximate)||Boolean(pendingTerritory||draft?.ended||savingWalk));
  toggle.dataset.state=walkRelief.state;
  toggle.setAttribute('aria-pressed',String(walkRelief.ready));
}
function showWalkPlan(view,message) {
  const plan=activeMap.getContainer();
  plan.inert=!walkHasLocation&&!walkApproximate;
  if(view) activeMap.setView(view.center,Math.min(activeMap.getMaxZoom(),view.zoom),{animate:false});
  updateCompanions(false);
  $('#walk-relief-status').textContent=message;
}
function closeWalkRelief() {
  if(!walkRelief?.active) return;
  const focusWasOnRelief=$('#live-walk-relief').contains(document.activeElement);
  showWalkPlan(walkRelief.close(),'Plan 2D affiché.');
  if(focusWasOnRelief) $('[data-action="walk-relief"]')?.focus({preventScroll:true});
}
function toggleWalkRelief() {
  if(!walkRelief||pendingTerritory) return;
  if(walkRelief.active) {closeWalkRelief();return;}
  if(!(gpsFix??walkApproximate)) return;
  $('#walk-relief-status').textContent='Chargement du relief 3D. Touche Relief 3D pour annuler.';
  void walkRelief.open();
  syncWalkReliefControls();
}
function followWalkPosition(force=false) {
  const point=walkPose??last??walkApproximate;
  if(!activeMap||!followWalkCamera||!point||(!force&&mapPositionStale(point)&&!isSimulation(draft))) return;
  if(walkRelief?.ready) {walkRelief.follow(point,force);return;}
  const position=[point.lat,point.lng];
  if(!localGps()) {
    if(force||!activeMap.getBounds().pad(-.2).contains(position)) activeMap.panTo(position,{animate:false});
    return;
  }
  const size=activeMap.getSize();
  const offset=followCameraOffset(size,activeMap.latLngToContainerPoint(position),walkCameraViewport(size.y),force,walkCameraBias);
  if(offset) activeMap.panBy(offset,{animate:motionAllowed()&&!point.gap,duration:.36,easeLinearity:.45});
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
const walkTerritoryDiameter=150;
const maxMarkDistance=10;
function drawWalkTerritories(layer,walk) {
  for(const point of walk?.territoryPoints??[]) {
    if(!validPosition(point)) continue;
    const diameter=point.diameter??10;
    L.circle([point.lat,point.lng],{radius:diameter/2,color:'#2d50d8',weight:2,fillOpacity:.35})
      .bindTooltip('Zone de pipi · '+diameter+' m de diamètre').addTo(layer);
  }
}
function setWalkTileLayer() {
  if(!activeMap||walkTiles) return;
  const options={maxNativeZoom:19,maxZoom:21,updateWhenIdle:true,updateWhenZooming:false};
  const status=$('#walk-map-tiles-status');
  if(status) status.hidden=true;
  walkTiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {...options,attribution:'<a href="https://www.openstreetmap.org/copyright" aria-label="Crédits OpenStreetMap">© OSM</a>'});
  let loaded=false;
  const layer=walkTiles;
  layer.on('loading',()=>{loaded=false;});
  layer.on('tileload',()=>{loaded=true;if(status) status.hidden=true;});
  layer.on('tileerror',()=>{
    if(layer!==walkTiles||!status||loaded) return;
    status.textContent='Fond de carte indisponible · Vérifie ta connexion.';
    status.hidden=false;
  });
  layer.addTo(activeMap);
}
let publishingTerritory=false, nearbyWalkSample;
let walkTerritoryRequest=0;
function publicTerritoryRequest(position,mark) {
  const url=new URL('/api/territories/v1/marks',publicWoofBase());
  const headers={};
  let key=localStorage.getItem('woof-territory-key');
  if(mark&&!key) {
    key=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
    localStorage.setItem('woof-territory-key',key);
  }
  if(key) headers.Authorization='Bearer '+key;
  if(mark) headers['Content-Type']='application/json';
  else url.search=new URLSearchParams(position);
  return fetch(url,{headers,method:mark?'POST':'GET',body:mark&&JSON.stringify({...position,...mark}),
    cache:'no-store',signal:AbortSignal.timeout?.(8000)}).then(async response=>{
    const data=await response.json();
    if(!response.ok) throw new Error(data.error||'Territoires momentanément indisponibles.');
    return data;
  });
}
function noteWooferNearby(point,updated,session) {
  if(!localGps()||draft.paused||draft.ended||draft.withWoofer||!gpsFix||Date.now()-gpsFix.t>30_000) return;
  if(Date.now()-updated>30_000||meters(point,gpsFix)>60) {
    nearbyWalkSample=undefined;
    return;
  }
  const first=nearbyWalkSample;
  if(!first||first.walk!==draft.id||first.session!==session||updated-first.last>90_000) {
    nearbyWalkSample={walk:draft.id,session,started:updated,last:updated};
    return;
  }
  first.last=updated;
  if(updated-first.started>=5*60_000) {
    draft.withWoofer=true;
    if(!saveGpsCheckpoint()) delete draft.withWoofer;
  }
}
function nearbyMark(point) {
  return validPosition(point)&&gpsSignal==='tracking'&&gpsFix&&Date.now()-gpsFix.t<=locationFreshness&&meters(point,gpsFix)<=maxMarkDistance;
}
function drawTestTerritory() {
  if(!walkTerritories||!draft) return;
  const test=testTerritory?.walkId===draft.id?testTerritory:undefined;
  const local=personalTerritories([...(me?.walks??[]),draft]);
  const marks=ownershipOrder(local,sharedWalkMarks,test);
  walkTerritories.update(marks);
  walkRelief?.setTerritories(marks);
}
function refreshWalkTerritories() {
  if(!activeMap||!localGps()||!me?.game||!gpsFix) return;
  const current=activeMap;
  const {center,zoom}=walkRelief?.view??{center:current.getCenter(),zoom:current.getZoom()};
  const request=++walkTerritoryRequest;
  if(zoom<14) return;
  const {lat,lng}=center;
  void publicTerritoryRequest({lat,lng}).then(result=>{
    if(activeMap!==current||request!==walkTerritoryRequest) return;
    sharedWalkMarks=result.marks;
    drawTestTerritory();
  }).catch(()=>{});
}
function beginTerritory() {
  if(pendingTerritory) return;
  if(!localGps()||draft.paused||draft.ended||!activeMap) return;
  if(gpsSignal!=='tracking'||!gpsFix||Date.now()-gpsFix.t>locationFreshness) {
    throw new Error('Attends que le signal GPS soit revenu pour placer la zone.');
  }
  closeWalkRelief();
  const wasFollowing=followWalkCamera;
  setWalkFollow(false);
  const position=[gpsFix.lat,gpsFix.lng];
  const circle=L.circle(position,{radius:walkTerritoryDiameter/2,color:'#2d50d8',weight:2,dashArray:'4 3',interactive:false}).addTo(activeMap);
  const marker=L.marker(position,{draggable:true,autoPan:true,title:'Déplacer le point de pipi',alt:'Point de pipi'}).addTo(activeMap);
  const boundary=L.circle(position,{radius:maxMarkDistance,color:'#25694b',fillOpacity:.08,weight:1,interactive:false}).addTo(activeMap);
  const move=({latlng})=>{
    if(!nearbyMark(latlng)) {notice('Le centre du marquage doit rester à 10 m de ta position.');return;}
    marker.setLatLng(latlng);
  };
  marker.on('dragstart',()=>{lastValid=marker.getLatLng();});
  let lastValid=marker.getLatLng();
  marker.on('drag',()=>{
    const point=marker.getLatLng();
    if(nearbyMark(point)) lastValid=point;
    else marker.setLatLng(lastValid);
  });
  marker.on('move',event=>circle.setLatLng(event.latlng));
  activeMap.on('click',move);
  pendingTerritory={circle,marker,move,wasFollowing,boundary,id:crypto.randomUUID()};
  syncWalkReliefControls();
  const publish=$('#walk-territory-public');
  publish.checked=false;
  publish.disabled=!me?.game;
  activeMap.fitBounds(circle.getBounds(),{maxZoom:19,padding:[36,36],animate:false});
  $('#walk-territory-editor').hidden=false;
  marker.getElement()?.focus({preventScroll:true});
}
function cancelTerritory() {
  if(!pendingTerritory) return;
  const {circle,marker,move,wasFollowing,boundary}=pendingTerritory;
  setWalkFollow(wasFollowing);
  activeMap?.off('click',move);
  circle.remove();
  boundary.remove();
  marker.remove();
  pendingTerritory=undefined;
  syncWalkReliefControls();
  const editor=$('#walk-territory-editor');
  if(editor) editor.hidden=true;
}
async function confirmTerritory() {
  if(publishingTerritory||!pendingTerritory||!localGps()||draft.paused||draft.ended) return;
  const {lat,lng}=pendingTerritory.marker.getLatLng();
  if(!nearbyMark({lat,lng})) throw new Error('Place le centre du marquage à 10 m maximum de ta position GPS actuelle.');
  const previous=draft.territoryPoints;
  if(previous?.length>=500) throw new Error('Cette promenade contient déjà 500 zones.');
  const point={lat,lng,diameter:walkTerritoryDiameter,at:Date.now()};
  if($('#walk-territory-public').checked) {
    const snapshot=draft, editor=pendingTerritory;
    const buttons=[...document.querySelectorAll('#walk-territory-editor button')];
    buttons.forEach(button=>button.disabled=true);
    publishingTerritory=true;
    try {
      const result=await publicTerritoryRequest({lat,lng},{id:editor.id,diameter:point.diameter});
      if(draft!==snapshot||draft.ended) return;
      point.publicId=editor.id;
      point.at=result.at??point.at;
      if(result.contested) point.contested=true;
    } finally {
      publishingTerritory=false;
      buttons.forEach(button=>button.disabled=false);
    }
  }
  draft.territoryPoints=[...(previous??[]),point];
  if(!saveGpsCheckpoint()) {
    draft.territoryPoints=previous;
    throw new Error('Impossible d’enregistrer la zone sur cet appareil.');
  }
  cancelTerritory();
  followWalkPosition();
  drawTestTerritory();
  refreshWalkTerritories();
  updateCompanions(false);
  territories();
  $('[data-action="place-territory"]')?.focus({preventScroll:true});
  if(testTerritory?.walkId===draft.id&&meters(point,testTerritory)<walkTerritoryDiameter) {
    notice('Test réussi · Ta zone bleue prend la partie orange recouverte.');
    return;
  }
  notice(point.contested?'Zone enregistrée · Territoire disputé.':'Zone enregistrée · '+point.diameter+' m de diamètre.');
}
function mountWalkMap() {
  const el=$('#live-walk-map');
  if(!el||!draft) return;
  const city=routeCity(draft.city);
  const viewPoint=last??(localGps()?walkApproximate:null);
  const start=viewPoint?[viewPoint.lat,viewPoint.lng]:localGps()?[0,0]:[selectedCity.lat,selectedCity.lng];
  walkHasLocation=!localGps()||Boolean(last);
  activeMap=L.map(el,{scrollWheelZoom:false,zoomControl:!localGps(),zoomSnap:.5}).setView(start,localGps()?(last?18:2):16);
  if(localGps()&&!walkHasLocation) el.inert=true;
  activeMap.on('dragstart',()=>setWalkFollow(false));
  walkTrace=createLiveTrack(L.layerGroup().addTo(activeMap),L);
  walkCompanion=createMapCompanion(activeMap,{leaflet:L,figureModel:'moka'});
  const relief=$('#live-walk-relief');
  if(relief) {
    walkRelief=mountWalkRelief(relief,{
      motionAllowed,
      planView:()=>({center:activeMap.getCenter(),zoom:activeMap.getZoom()}),
      viewport:walkCameraViewport,
      onDrag:()=>setWalkFollow(false),
      onMoveEnd:refreshWalkTerritories,
      onReady() {
        el.inert=true;
        walkCompanion.clear();
        syncWalkReliefControls();
        $('#walk-relief-status').textContent='Relief 3D affiché.';
        followWalkPosition();
      },
      onUnavailable(view,hadFocus) {
        showWalkPlan(view,'');
        if(hadFocus) $('[data-action="walk-relief"]')?.focus({preventScroll:true});
        notice('Relief 3D indisponible. Le plan 2D reste affiché.');
      },
    });
    relief.addEventListener('keydown',event=>{
      if(event.key!=='Escape'||!walkRelief?.active) return;
      event.preventDefault();
      closeWalkRelief();
    });
  }
  walkTiles=undefined;
  walkTerritories=territoryMap(activeMap,L);
  sharedWalkMarks=[];
  activeMap.on('moveend',refreshWalkTerritories);
  L.control.scale({imperial:false,position:'bottomleft',maxWidth:74}).addTo(activeMap);
  if(localGps()&&typeof ResizeObserver==='function') {
    const dock=$('.gps-walk-bottom');
    const alignScale=()=>{
      const center=dock.querySelector('[data-action="center-walk-map"]');
      const guide=dock.querySelector('.route-guide--live');
      const edge=guide?.getClientRects().length?guide.getBoundingClientRect().top-8:center.getBoundingClientRect().bottom;
      const bottom=el.getBoundingClientRect().bottom-edge;
      el.closest('.gps-walk').style.setProperty('--walk-scale-bottom',Math.max(3,Math.round(bottom-6))+'px');
    };
    const observer=new ResizeObserver(alignScale);
    observer.observe(dock);
    observer.observe(el);
    activeMap.once('unload',()=>observer.disconnect());
    alignScale();
  }

  const plan=draft.routePlan;
  const simulated=isSimulation(draft);
  const reference=simulated?city.samplePath:plan?.path;
  if(reference?.length>1) {
    if(plan) L.polyline(reference,{color:'#fffaf3',weight:7,opacity:.8,interactive:false}).addTo(activeMap);
    L.polyline(reference,{color:plannedRouteColor,weight:4,dashArray:'7 6',opacity:.94,interactive:false}).addTo(activeMap);
    if(simulated) activeMap.fitBounds(reference,{padding:[20,20],maxZoom:17});
  }
  if(plan?.center) {
    for(const {position,label,kind} of plannedRouteWaypoints(plan)) {
      L.circleMarker(position,{radius:kind==='start'?7:6,color:plannedRouteColor,weight:2.5,
        fillColor:kind==='start'?'#ffedcd':'#fff',fillOpacity:1}).bindTooltip(label).addTo(activeMap);
    }
    if(!viewPoint) fitWalkPlan(false);
  }
  activeMap.attributionControl?.setPrefix(false);
  if(walkHasLocation||plan) setWalkTileLayer();
  drawTestTerritory();
  if(!walkHasLocation&&walkApproximate) showWalkEstimate();
  drawRoute();
}
function routeGeometry() {
  if(guidePlan!==draft?.routePlan) {
    guidePlan=draft?.routePlan;
    guideGeometry=guidePlan?prepareRoute(guidePlan.path):undefined;
  }
  return guideGeometry;
}
function updateRouteGuide(point) {
  const geometry=routeGeometry();
  if(geometry) {
    guideHint=followRoute(geometry,point,draft.meters,draft.routeGuide);
    draft.routeGuide=guideHint.state;
  } else if(draft.routePlan?.center) {
    const [lat,lng]=draft.routePlan.center;
    const distance=meters(point,{lat,lng});
    guideHint={phase:!Number.isFinite(point.accuracy)||point.accuracy>35?'weak':distance<30?'free':'start',distance};
  }
}
function paintRouteGuide(stale) {
  const status=$('#route-guide-status');
  if(!status) return;
  const phase=draft.ended?'finished':draft.paused?'paused':stale?'signal-lost':guideHint?.phase;
  const text={paused:'Guidage en pause',start:'Rejoins le départ',route:'Sur le parcours',
    free:'Tu es près du départ',finished:'Guidage terminé','signal-lost':'Dernière position connue',
    away:'À l’écart du parcours',checking:'Position en cours de vérification',arrived:'Parcours terminé',
    'other-segment':'Une autre portion du parcours est proche',
    weak:'Signal trop faible pour te guider'}[phase] ?? 'GPS en attente';
  if(status.textContent!==text) status.textContent=text;
  const card=status.closest('.route-guide');
  if(card.dataset.phase!==(phase??'waiting')) card.dataset.phase=phase??'waiting';
  const detail=$('#route-guide-detail'), progress=$('#route-guide-progress');
  const geometry=routeGeometry();
  const position=geometry&&draft.routeGuide?Math.floor(draft.routeGuide.along/geometry.length*100):0;
  const remaining=guideHint?.remaining;
  const length=value=>value<1000?Math.round(value)+' m':km(value);
  const message=phase==='start'||phase==='away'?length(guideHint.distance)+' à vol d’oiseau':
    phase==='route'&&Number.isFinite(remaining)?'Environ '+length(remaining)+' à parcourir':
    phase==='paused'&&position?'Position au dernier point · '+Math.min(100,position)+' %':'';
  if(detail.textContent!==message) detail.textContent=message;
  detail.hidden=!message;
  if(progress.value!==Math.min(100,position)) progress.value=Math.min(100,position);
  progress.hidden=!['route','arrived','paused'].includes(phase)||!draft.routeGuide;
}
function showWalkEstimate() {
  if(!activeMap||!walkApproximate||walkHasLocation) return;
  const {lat,lng,accuracy}=walkApproximate;
  activeMap.fitBounds(L.latLng(lat,lng).toBounds(Math.max(1,accuracy)*2),{maxZoom:17,padding:[42,42],animate:false});
  activeMap.getContainer().inert=Boolean(walkRelief?.ready);
  setWalkTileLayer();
  updateCompanions(false);
  const waiting=$('#walk-gps-waiting');
  if(waiting) waiting.hidden=true;
}
function acceptWalkEstimate(point) {
  if(!localGps()||gpsFix||!validPosition(point)||!Number.isFinite(point.t)||
    Date.now()-point.t>estimateFreshness||!Number.isFinite(point.accuracy)||point.accuracy<0||point.accuracy>10_000||
    (walkApproximate&&(point.t<walkApproximate.t||
      Date.now()-walkApproximate.t<locationFreshness&&walkApproximate.accuracy<=point.accuracy))) return false;
  walkApproximate=point;
  showWalkEstimate();
  return true;
}
function addPoint(p,batch=false) {
  if(!draft||draft.paused||draft.ended||draft.points.length>=5000) return;
  const demo=isSimulation(draft);
  const result=classifyFix(draft,p,demo?undefined:gpsFix,localGps()&&!deviceGps()?45_000:undefined);
  if(result.kind==='ignore') return;
  if(!demo) gpsIssue=undefined;
  if(result.kind==='weak') {
    acceptWalkEstimate(p);
    gpsSignal='weak';
    draft.status=walkApproximate?'Position approximative · Recherche d’un GPS plus précis.':'Précision GPS faible. En attente d’une meilleure position.';
    if(draft.routePlan) {
      guideHint={phase:'weak'};
      if(draft.routeGuide) draft.routeGuide.away=0;
    }
    if(!batch) tick();
    return;
  }
  if(result.kind==='jump') {
    if(localGps()&&gpsFix&&p.t-gpsFix.t<locationFreshness&&gpsSignal==='tracking') return;
    gpsSignal='weak';
    draft.status='Position incohérente. En attente d’un point fiable.';
    if(draft.routePlan) guideHint={phase:'checking'};
    if(!batch) tick();
    return;
  }
  const accepted=result.kind==='record';
  last={...p,gap:result.gap??false};
  walkPose=mapPose(walkPose,last,{simulated:demo});
  if(!demo) {
    gpsFix=last;
    gpsSignal='tracking';
    walkApproximate=undefined;
    if(localGps()&&activeMap&&!walkHasLocation) {
      walkHasLocation=true;
      activeMap.setView([p.lat,p.lng],18,{animate:false});
      activeMap.getContainer().inert=Boolean(walkRelief?.ready);
      setWalkTileLayer();
    }
  }
  draft.status=demo?'Parcours en cours':deviceGps()?'GPS actif sur le téléphone':'GPS actif au premier plan';
  if(accepted) {
    const first=!draft.points.length;
    if(first&&page==='map') center(p);
    draft.meters+=result.meters;
    draft.points.push({lat:p.lat,lng:p.lng,t:p.t,gap:result.gap,...(localGps()?{accuracy:p.accuracy}:{})});
    if(first&&!demo&&page==='walk'&&!savingWalk) playCue('ready');
    draft.gap=false;
    updateRouteGuide(p);
    if(localGps()&&!batch) scheduleGpsCheckpoint();
    if(!batch) drawRoute();
  } else {
    updateRouteGuide(p);
    if(!batch) {updateCompanions();followWalkPosition();}
  }
  if(!batch) tick();
  if(draft.points.length>=5000) {
    const status='Limite de points atteinte. Enregistre cette promenade.';
    if(localGps()) suspendGps(status);
    else {stopWatch();draft.status=status;tick();}
  }
}
function stopWatch() {
  watchGeneration++;
  if(watch!==null) navigator.geolocation?.clearWatch(watch);
  watch=null;
  nextGpsProbe=0;
  clearInterval(checkpointTimer);
  clearTimeout(checkpointDelay);
  clearInterval(nativeTimer);
  checkpointTimer=checkpointDelay=nativeTimer=undefined;
  refreshScreenHold();
}
function refreshBrowserGps(now=Date.now()) {
  if(!localGps()||deviceGps()||watch===null||draft.paused||draft.ended||savingWalk||document.hidden||
    now<nextGpsProbe||gpsSignal==='tracking'&&gpsFix&&now-gpsFix.t<locationFreshness) return;
  nextGpsProbe=now+gpsProbeInterval;
  const generation=watchGeneration;
  navigator.geolocation.getCurrentPosition(raw=>{
    if(generation!==watchGeneration) return;
    const point=fix(raw);
    const age=Date.now()-point.t;
    if(age>=-2000&&age<=locationFreshness) addPoint(point);
  },()=>{},gpsOptions);
}
function watchGPS() {
  const generation=++watchGeneration;
  if(!navigator.geolocation) {
    gpsIssue='unavailable';
    const status=gpsMessages[gpsIssue];
    if(localGps()) suspendGps(status);
    else draft.status=status;
    return;
  }
  function onError(error) {
    if(generation!==watchGeneration||!draft) return;
    const issue=browserGpsIssue(error);
    if(issue!=='denied'&&localGps()&&(gpsFix||walkApproximate)) return;
    gpsIssue=issue;
    if(gpsIssue==='denied'&&localGps()) suspendGps(gpsMessages[gpsIssue]);
    else {gpsSignal='weak';draft.status=gpsError(error);tick();}
  }
  try {
    const id=navigator.geolocation.watchPosition(p=>{
      if(generation!==watchGeneration) return;
      const point=fix(p);
      const age=Date.now()-point.t;
      if(age>=-2000&&age<=locationFreshness) addPoint(point);
    },onError,gpsOptions);
    if(generation!==watchGeneration) {navigator.geolocation.clearWatch(id);return;}
    watch=id;
  } catch(error) {
    onError(error);
    return;
  }
  if(localGps()) {
    checkpointTimer=setInterval(checkpointGps,12_000);
    nextGpsProbe=Date.now()+gpsProbeInterval;
    navigator.geolocation.getCurrentPosition(raw=>{
      if(generation!==watchGeneration||!draft||draft.paused||draft.ended||gpsFix) return;
      const point=fix(raw);
      if(acceptWalkEstimate(point)) {
        gpsIssue=undefined;
        gpsSignal='weak';
        draft.status='Position approximative · Recherche d’un GPS plus précis.';
        tick();
      }
    },()=>{}, {enableHighAccuracy:false,timeout:6500,maximumAge:45_000});
  }
  refreshScreenHold();
}
function nativeParameters(walk) {
  return {id:walk.id,after:walk.nativeCursor??walk.points.at(-1)?.t??0};
}
async function readNativeGps({stop=false}={}) {
  const snapshot=draft;
  if(!deviceGps()||snapshot.ended!==undefined) return;
  if(nativeReadTask) {
    if(!stop) return nativeReadTask;
    await nativeReadTask.catch(()=>{});
    if(draft?.id===snapshot.id) return readNativeGps({stop:true});
    return;
  }
  const previousCheckpoint=snapshot.checkpointAt??snapshot.started;
  const task=(async()=>{
    const result=await nativeLocation[stop?'stop':'read'](nativeParameters(snapshot));
    if(draft!==snapshot||snapshot.ended!==undefined) return;
    if(!snapshot.paused) {
      for(const point of result.points) {
        if(draft!==snapshot) break;
        snapshot.nativeCursor=point.t;
        addPoint(point,true);
      }
      if(draft!==snapshot) return;
      if(result.points.length) {
        if(!saveGpsCheckpoint()) {
          suspendGps('Sauvegarde locale interrompue. Le journal du téléphone est encore disponible.');
          return;
        }
        drawRoute(!stop&&Date.now()-result.points.at(-1).t<4_000);
        tick();
      }
    }
    if(!stop&&!snapshot.paused&&result.phase!=='running') {
      const lastRecorded=Math.max(previousCheckpoint,snapshot.points.at(-1)?.t??snapshot.started);
      suspendGps('Suivi GPS interrompu. Reprends la balade quand tu veux.',true,'recovered',Math.min(Date.now(),lastRecorded));
    }
  })();
  nativeReadTask=task;
  try {await task;} finally {if(nativeReadTask===task) nativeReadTask=undefined;}
}
function mountNativeGps() {
  clearInterval(nativeTimer);
  const poll=()=>{if(!document.hidden) readNativeGps().catch(error=>{
    if(deviceGps()&&!draft.paused&&!savingWalk) suspendGps(error.message||'Le journal GPS est indisponible.');
  });};
  poll();
  nativeTimer=setInterval(poll,2300);
}
async function startNativeGps() {
  const snapshot=draft;
  try {
    await nativeLocation.start({id:snapshot.id});
    if(draft===snapshot&&!snapshot.paused) mountNativeGps();
    else await nativeLocation.stop(nativeParameters(snapshot));
  } catch(error) {
    if(draft===snapshot) {
      gpsIssue=savedGpsIssue(error.message);
      suspendGps(error.message||'Impossible de lancer le GPS sur le téléphone.');
    }
  }
}
function saveGpsCheckpoint() {
  const previous=draft.checkpointAt;
  draft.checkpointAt=Date.now();
  try {demoApi('walks/checkpoint','PATCH',draft);return true;}
  catch {draft.checkpointAt=previous;return false;}
}
function scheduleGpsCheckpoint() {
  const delay=checkpointInterval-Math.max(0,Date.now()-draft.checkpointAt);
  if(draft.points.length===1||delay<=0) checkpointGps();
  else if(checkpointDelay===undefined) checkpointDelay=setTimeout(checkpointGps,delay);
}
function checkpointGps() {
  clearTimeout(checkpointDelay);
  checkpointDelay=undefined;
  if(!localGps()||draft.paused||draft.ended||draft.recorder!==recorderId) return;
  if(!saveGpsCheckpoint()) suspendGps('Sauvegarde locale interrompue. Vérifie que cette balade est ouverte dans un seul onglet.');
}
function suspendGps(status,refresh=true,reason='manual',at=Date.now()) {
  if(!localGps()||draft.paused||draft.ended||draft.recorder!==recorderId) return;
  if(deviceGps()) nativeLocation.stop(nativeParameters(draft)).catch(()=>{});
  draft=pauseGps(draft,at,status,reason);
  stopWatch();
  if(!saveGpsCheckpoint()) {
    draft.status='Sauvegarde locale interrompue. Tes dernières mesures restent dans cet onglet.';
    draft.pauseReason='storage';
  }
  if(refresh) updateWalkControls();
}

function canKeepScreenLit() {
  return typeof navigator.wakeLock?.request==='function';
}
function wantsScreenHold() {
  return keepScreenOn&&localGps()&&!deviceGps()&&!draft.paused&&!draft.ended&&!savingWalk&&
    watch!==null&&!document.hidden;
}
function paintScreenHold() {
  const section=$('[data-walk-screen]');
  if(!section) return;
  section.hidden=Boolean(draft?.ended||savingWalk);
  const button=section.querySelector('[data-action="wake-screen"]');
  const active=Boolean(screenLock&&!screenLock.released);
  button?.setAttribute('aria-pressed',String(keepScreenOn));
  section.dataset.active=String(active);
  const text=active?'Maintien actif pendant la balade.':
    !canKeepScreenLit()?'Garde WOOF à l’écran pour enregistrer.':
    !keepScreenOn?'Le GPS se met en pause au verrouillage.':
    screenHoldFailed?'Le maintien de l’écran est indisponible.':
    screenRequest?'Activation du maintien…':'Le maintien s’active à la reprise du GPS.';
  const status=section.querySelector('#wake-status');
  if(status.textContent!==text) status.textContent=text;
}
function refreshScreenHold() {
  if(!wantsScreenHold()) {
    const lock=screenLock;
    screenLock=undefined;
    screenHoldFailed=false;
    void lock?.release().catch(()=>{});
    paintScreenHold();
    return;
  }
  if(canKeepScreenLit()&&!screenRequest&&!screenHoldFailed&&(!screenLock||screenLock.released)) {
    screenRequest=Promise.resolve().then(()=>navigator.wakeLock.request('screen')).then(lock=>{
      if(!wantsScreenHold()) {void lock.release().catch(()=>{});return;}
      if(lock.released) {screenHoldFailed=true;return;}
      screenLock=lock;
      lock.addEventListener('release',()=>{
        if(screenLock!==lock) return;
        screenLock=undefined;
        screenHoldFailed=wantsScreenHold();
        paintScreenHold();
      },{once:true});
    }).catch(()=>{screenHoldFailed=wantsScreenHold();}).finally(()=>{
      screenRequest=undefined;
      paintScreenHold();
    });
  }
  paintScreenHold();
}
function setScreenPreference(enabled) {
  keepScreenOn=preferScreenOn=enabled;
  try {localStorage.setItem(screenPreferenceKey,enabled?'yes':'no');} catch {}
  refreshScreenHold();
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
  if(!draft||!isSimulation(draft)||draft.paused||draft.ended||draft.demoIndex>=routeCity(draft.city).samplePath.length) return;
  demoPlayback=true;
  updateDemoPlaybackControl();
  scheduleDemoStep();
}
async function demoStep(manual=false) {
  if(!draft||!isSimulation(draft)) return;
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
  if($('.walk-next-photos[data-photo-saving]')) throw new Error('Attends que la photo soit enregistrée.');
  if(hosted&&!me) me=await api('auth/local','POST');
  if(draft) return;
  const dog=Number($('#walk-dog')?.value)||me.dogs[0]?.id||null;
  const demo=hosted?chosenMode===simulationMode:me.demo;
  if(!demo&&hosted&&!nativeLocation&&(!navigator.geolocation||!window.isSecureContext)) {
    throw new Error('Ce navigateur ne permet pas l’enregistrement GPS. Ouvre WOOF dans un navigateur compatible.');
  }
  const city=demo?routeCity($('#walk-city').value):null;
  selectedDog=dog;
  if(city) selectedRoute=city.id;
  const preCapture=hosted&&!demo?photoWalkForNext():undefined;
  if(openingWalk?.dog!==dog||openingWalk?.city!==city?.id||preCapture&&openingWalk.id!==preCapture) openingWalk={id:preCapture??id(),dog,city:city?.id};
  const opening=openingWalk, account=me.email;
  // Ask from the start click so mobile browsers can present their permission prompt.
  const firstPosition=hosted&&!demo&&!nativeLocation?oneFix().catch(()=>null):null;
  const walk={...opening,started:Date.now(),localOffset:new Date().getTimezoneOffset(),points:[],meters:0,demoIndex:0,elapsed:0,marks:0,status:'Recherche du signal GPS…'};
  if(hosted) {
    walk.mode=demo?simulationMode:gpsMode;
    if(!demo) {
      walk.dogIds=[...new Set([dog,...extraWalkDogs])].filter(value=>me.dogs.some(item=>item.id===value));
      walk.recorder=recorderId;
      walk.checkpointAt=walk.started;
      if(nativeLocation) walk.native=true;
      if(plannedOuting) walk.routePlan=plannedOuting;
    }
  }
  if(city&&!hosted) {
    const path=city.samplePath.map(([lat,lng])=>({lat,lng}));
    walk.started-=path.slice(1).reduce((total,point,index)=>total+Math.max(4000,Math.round(meters(path[index],point)*650)),0);
  }
  await api('walks/start','POST',hosted?walk:opening);
  if(preCapture) consumePhotoWalk(preCapture);
  if(draft||me?.email!==account||opening!==openingWalk) return;
  draft=walk;
  openingWalk=null;
  last=null;
  gpsFix=null;
  walkApproximate=undefined;
  walkPose=undefined;
  gpsSignal='searching';
  gpsIssue=undefined;
  guideHint=undefined;
  followWalkCamera=true;
  if(page==='walk') playCue('start');
  if(demo) {
    selectedCity=city;
    drawLandmarks();
    localStorage.setItem('woof-walk-city',city.id);
    await demoStep();
  } else {
    keepPlannedOuting(undefined);
    if(localGps()) {
      keepScreenOn=preferScreenOn;
      recordPilotMeasure('gpsStarted');
    }
    if(deviceGps()) await startNativeGps();
    else if(localGps()&&document.hidden) suspendGps('GPS suspendu jusqu’au retour à l’écran.',false,'background');
    else {
      watchGPS();
      const generation=watchGeneration;
      void firstPosition?.then(raw=>{
        if(!raw||generation!==watchGeneration||draft!==walk||gpsFix||draft.paused||draft.ended) return;
        const point=fix(raw);
        if(point.t>=walk.started-2000&&Date.now()-point.t<=locationFreshness) addPoint(point);
      });
    }
  }
  render();
  if(page==='walk') {
    reveal($('.walk-session-head'));
    $('[data-action="demo-step"],[data-action="pause"]')?.focus({preventScroll:true});
  }
}
function updateWalkControls(focus=false) {
  updateActiveWalk();
  if(draft?.paused||draft?.ended||savingWalk) cancelTerritory();
  const session=page==='walk'&&$('.walk-session');
  if(!session) return;
  session.dataset.walkState=walkState();
  session.querySelector('h2').textContent=walkTitle();
  session.querySelector('.walk-dock').outerHTML=walkDock();
  icons(session.querySelector('.walk-dock'));
  paintScreenHold();
  tick();
  if(focus) $('[data-action="pause"]')?.focus({preventScroll:true});
}
async function resumeLocalGps(automatic=false) {
  if(gpsResumeTask) return gpsResumeTask;
  const snapshot=draft;
  if(!localGps()||!snapshot.paused||snapshot.ended!==undefined||document.hidden) return;
  if(automatic&&!canAutoResumeGps(snapshot,recorderId)) return;
  if(snapshot.points.length>=5000) throw new Error('Limite de points atteinte. Enregistre cette promenade.');
  gpsResumeTask=(async()=>{
    if(automatic&&!deviceGps()) {
      const permission=await browserGpsPermission();
      if(draft!==snapshot||document.hidden) return;
      if(permission==='prompt'||permission==='denied') {
        gpsIssue=permission;
        updateWalkControls();
        return;
      }
    }
    if(snapshot.pauseReason==='storage'&&!saveGpsCheckpoint()) {
      throw new Error('Sauvegarde locale toujours indisponible. Garde cet onglet ouvert ou exporte le trajet GPS.');
    }
    const updated=await api('walks/resume','POST',{id:snapshot.id,recorder:recorderId,automatic});
    if(draft!==snapshot) return;
    draft=updated.draft;
    me=updated;
    gpsSignal='searching';
    gpsIssue=undefined;
    guideHint=undefined;
    if(draft.routeGuide) draft.routeGuide.away=0;
    if(deviceGps()) await startNativeGps();
    else if(document.hidden) suspendGps('GPS suspendu jusqu’au retour à l’écran.',false,'background');
    else watchGPS();
    setWalkFollow(true);
    followWalkPosition();
    updateWalkControls(!automatic);
  })();
  try {await gpsResumeTask;} finally {gpsResumeTask=undefined;}
}
async function pause() {
  if(!draft||savingWalk) return;
  stopDemoPlayback();
  if(localGps()) {
    if(draft.paused) await resumeLocalGps();
    else {
      const pausedAt=Date.now();
      if(deviceGps()) await readNativeGps({stop:true});
      if(savingWalk) return;
      suspendGps(undefined,false,'manual',pausedAt);
      updateWalkControls(true);
    }
    if(draft) playCue(draft.paused?'pause':'resume');
    return;
  }
  draft.paused=!draft.paused;
  if(draft.paused) {
    if(!isSimulation(draft)) draft.pausedAt=Date.now();
    draft.status='Promenade en pause';
    stopWatch();
  } else if(isSimulation(draft)) {
    draft.status='Parcours simulé en cours';
  } else {
    draft.pausedMs=(draft.pausedMs||0)+Math.max(0,Date.now()-draft.pausedAt);
    delete draft.pausedAt;
    draft.gap=true;
    gpsSignal='searching';
    draft.status='Recherche du signal GPS…';
    watchGPS();
  }
  const active=draft;
  try {
    await saveProgress();
    if(draft===active&&page==='walk') playCue(active.paused?'pause':'resume');
  } finally {
    if(draft===active) updateWalkControls(true);
  }
}
function activeElapsed() {
  return walkElapsed(draft,Date.now(),isSimulation(draft));
}
function markStatus(position) {
  const cell=validPosition(position)?window.h3.latLngToCell(position.lat,position.lng,9):null;
  return footprintStatus(draft,position,me?.markLog,cell);
}
let shownChallengeDate, shownDailyGoalDate;
function refreshDailyGoal(profile=me) {
  const holder=$('[data-daily-goal]');
  if(!holder) return;
  shownDailyGoalDate=new Date().toDateString();
  const goal=profile&&dailyWalkGoal(profile,Date.now(),holder.dataset.dailyGoal==='recap'?currentRecap:undefined);
  const shown=holder.firstElementChild?.dataset;
  if(!goal&&!shown||goal&&shown?.goalKey===goal.key&&shown?.goalState===dailyGoalState(goal)) return;
  holder.innerHTML=dailyGoalCard(goal);
}
function tick() {
  syncFriendPresence();
  if(!document.hidden&&page==='adventures'&&adventureSection()==='challenges'&&
    shownChallengeDate!==new Date().toDateString()) render();
  if(!document.hidden&&(page==='walk'&&!draft||page==='walk-recap')&&
    shownDailyGoalDate!==new Date().toDateString()) refreshDailyGoal();
  refreshBrowserGps();
  const point=draft?(walkPose??gpsFix??(page==='walk'&&localGps()?walkApproximate:undefined)):(homeFix??gpsFix);
  if((page==='map'||page==='walk')&&(!draft||!isSimulation(draft))&&mapPositionStale(point)!==shownPositionStale) {
    updateCompanions(false);
  }
  if(!draft||page!=='walk'||!$('#clock')) return;
  const simulation=isSimulation(draft);
  const stale=!simulation&&Boolean(gpsFix)&&Date.now()-gpsFix.t>=locationFreshness;
  const phase=savingWalk||draft.ended?'idle':draft.paused?'paused':simulation?'tracking':stale?'searching':gpsSignal;
  const waiting=$('#walk-gps-waiting');
  if(waiting) {
    waiting.hidden=Boolean(gpsFix||walkApproximate||draft.ended||savingWalk);
    const title=$('#walk-gps-waiting-title');
    const detail=$('#walk-gps-waiting-detail');
    const message=gpsIssue?gpsMessages[gpsIssue]:draft.paused?'Promenade en pause':'Recherche de ta position…';
    const instruction=gpsIssue==='denied'?'Touche « Autoriser ma position » pour redemander l’accès, ou « Aide GPS » si le navigateur le bloque.':
      gpsIssue?'Active la localisation de ton téléphone et réessaie dans un endroit dégagé.':
      'Autorise la localisation si ton téléphone te le demande.';
    if(title.textContent!==message) title.textContent=message;
    if(detail.textContent!==instruction) detail.textContent=instruction;
  }
  const signal=$('.walk-signal');
  if(signal.dataset.phase!==phase) signal.dataset.phase=phase;
  const accuracy=$('#gps-accuracy');
  const gpsHelp=$('.gps-walk-location [data-action="walk-gps-help"]');
  if(gpsHelp) gpsHelp.hidden=Boolean(waiting&&!waiting.hidden||savingWalk||draft.ended||phase==='tracking'||phase==='paused'&&!gpsIssue);
  const visibleAccuracy=(walkPose??gpsFix??walkApproximate)?.accuracy;
  const showAccuracy=phase==='tracking'||phase==='weak'&&!gpsFix&&walkApproximate;
  const precision=!simulation&&showAccuracy?companionAccuracyText(visibleAccuracy):'';
  if(accuracy.textContent!==precision) accuracy.textContent=precision;
  accuracy.hidden=!precision;
  const interruption=$('#walk-interruption');
  if(interruption) {
    const message=draft.backgroundMs>=1000?'Hors suivi · '+timer(draft.backgroundMs):'';
    interruption.hidden=!message;
    if(interruption.textContent!==message) interruption.textContent=message;
  }
  const items={
    '#clock':timer(activeElapsed()),
    '#meters':localGps()&&draft.meters<1000?Math.round(draft.meters)+' m':km(draft.meters),
    '#fix-count':String(draft.marks||0),
    '#gps-status':savingWalk?'Sauvegarde en cours…':draft.ended?'Sauvegarde à reprendre.':
      localGps()&&gpsIssue?gpsMessages[gpsIssue]:phase==='searching'?(stale?'Dernière position connue':'Recherche du signal GPS…'):
      localGps()&&phase==='weak'?(gpsFix?'GPS peu précis':'Position approximative'):
      localGps()&&phase==='tracking'?(visibleAccuracy<=10?'GPS précis':'GPS estimé'):draft.status||'',
  };
  for(const [selector,value] of Object.entries(items)) {
    const el=$(selector);
    if(el&&el.textContent!==value) el.textContent=value;
  }
  paintRouteGuide(stale);
  const markHelp=$('#footprint-status');
  if(markHelp) {
    const blocked=markStatus(isSimulation(draft)?draft.points.at(-1):gpsFix);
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
function walkTitleField() {
  const names=walkDogNames(draft);
  const defaultTitle=draft.routePlan?.name||(names?'Balade avec '+names:'Balade libre');
  return '<label>Nom de la balade <input id="finish-walk-title" type="text" maxlength="'+walkTitleLimit+
    '" placeholder="'+escape(defaultTitle)+'" value="'+escape(draft?.title??'')+'"></label>';
}
async function confirmFinish() {
  if(!draft||savingWalk) return;
  if(publishingTerritory) throw new Error('Attends la fin du partage de la zone.');
  if($('.walk-session [data-photo-saving]')) throw new Error('Attends que la photo soit enregistrée.');
  stopDemoPlayback();
  if(draft.ended) return finish();
  const walkId=draft.id;
  if(deviceGps()&&!draft.paused) await readNativeGps();
  if(draft?.id!==walkId||savingWalk) return;
  if(localGps()&&!draft.points.length&&!draft.territoryPoints?.length) {
    const photos=await listPhotos(photoAccountKey(me,{hosted}),{walkId}).catch(()=>null);
    if(draft?.id!==walkId||savingWalk) return;
    if(!photos||photos.length) {
      modal('Garder le souvenir de la balade','<p>Tu peux enregistrer cette sortie sans tracé GPS et retrouver tes photos dans l’album.</p>'+
        walkTitleField()+'<div class="actions walk-confirm-actions">'+action('close','Revenir à la sortie')+
        action('finish-confirm','Enregistrer la sortie','primary','square')+'</div>');
      return;
    }
    modal('Quitter la sortie','<p>Aucun point GPS n’a été enregistré. Tu peux reprendre la balade ou quitter cette sortie vide.</p>'+
      '<div class="actions walk-confirm-actions">'+action('close','Revenir à la sortie')+
      action('finish-empty','Quitter la sortie','primary')+'</div>');
    return;
  }
  modal('Terminer la promenade','<p>Enregistrer '+escape(km(draft.meters))+' dans votre historique privé&nbsp;?</p>'+
    (!isSimulation(draft)&&!draft.points.length?'<p class="muted">Cette sortie ne contient aucun point GPS.</p>':'')+
    walkTitleField()+'<div class="actions walk-confirm-actions">'+action('close','Revenir à la sortie')+
      action('finish-confirm','Enregistrer','primary','square')+'</div>');
}
async function finish() {
  if(!draft||savingWalk) return;
  if(publishingTerritory) throw new Error('Attends la fin du partage de la zone.');
  const walkId=draft.id;
  const requestedAt=Date.now();
  stopDemoPlayback();
  const titleField=$('#finish-walk-title');
  const title=titleField?cleanWalkTitle(titleField.value):undefined;
  if($('#dialog').open) $('#dialog').close();
  const before=me;
  savingWalk=true;
  updateWalkControls();
  let completed;
  try {
    if(gpsResumeTask) await gpsResumeTask;
    if(draft?.id!==walkId) throw new Error('Cette balade a changé dans un autre onglet.');
    if(deviceGps()&&!draft.ended) await readNativeGps({stop:true});
    if(draft?.id!==walkId) throw new Error('Cette balade a changé dans un autre onglet.');
    stopWatch();
    if(localGps()&&!draft.ended&&draft.recorder!==recorderId) {
      const snapshot=demoApi('me','GET').draft;
      if(snapshot?.id!==walkId) throw new Error('Cette balade a déjà été fermée dans un autre onglet.');
      draft=recoverGps(snapshot);
    }
    if(!draft.ended) {
      if(title!==undefined) draft.title=title;
      const demo=isSimulation(draft);
      draft.elapsed=walkElapsed(draft,requestedAt,demo);
      draft.ended=demo?(draft.points.at(-1)?.t||draft.started):draft.pausedAt??requestedAt;
    }
    if(localGps()) {
      try {draft=demoApi('walks/finalize','POST',{walk:draft,recorder:recorderId});}
      catch(error) {
        // Indexing the trace separately can still leave enough space for its summary.
        if(error.name!=='QuotaExceededError') throw error;
      }
    }
    completed=draft;
    me=await api('walks','POST',completed);
  } catch(error) {
    savingWalk=false;
    render();
    $('[data-action="finish"]')?.focus({preventScroll:true});
    if(error.name==='QuotaExceededError') throw new Error('Cet appareil manque d’espace. Libère de la place, puis réessaie de sauvegarder la balade.');
    throw error;
  }
  savingWalk=false;
  const demo=isSimulation(completed);
  const challengeCompleted=hosted&&!demo&&challengeState()==='active'&&
    completed.elapsed>=5*60_000&&completed.elapsed<=25*60_000&&completed.meters>=8&&completed.points.length>=2;
  if(challengeCompleted) try {
    setChallengeState('done');
    const value=Math.round(completed.meters)+'~'+Math.floor(completed.elapsed/1000);
    if(shortWalkStats(value)) localStorage.setItem(ownResultKey,challengeWeek()+'/'+value);
  } catch {}

  historyDog=null;
  historyPeriod='all';
  historyFavoritesOnly=false;
  historyQuery='';
  if(deviceGps()) nativeLocation.clear({id:completed.id}).catch(()=>{});
  clearActiveWalk();
  sync();
  const saved=me.walks.find(walk=>walk.id===completed.id);
  const earned=newAdventures(getAdventureProgress(before),getAdventureProgress(me));
  const missions=newExpeditionMissions(before,me);
  const rewards=rewardGain(before?.rewards,me.rewards);
  const rewarded=Boolean(earned.length||missions.length||rewards.points);
  playCue(rewarded?'badge':'saved');
  territories();
  if(page==='walk'||hosted&&page==='dogs') {

    clearTimeout(noticeTimer);
    $('#notice').replaceChildren();
    const wasEarned=new Set(walkTrophies(before).flatMap(group=>group.trophies).filter(trophy=>trophy.earned).map(trophy=>trophy.id));
    const trophies=walkTrophies(me).flatMap(group=>group.trophies).filter(trophy=>trophy.earned&&!wasEarned.has(trophy.id));
    if(hosted) {
      latestRecap={walk:{...completed,...saved},options:{earned,missions,rewards,challengeCompleted,trophies}};
      history.pushState(null,'','#walk-recap/'+completed.id);
      nav('walk-recap',{updateUrl:false});
    } else renderWalkRecap({...completed,...saved},{earned,missions,rewards,challengeCompleted,trophies});
    return;
  }
  if(rewarded) {
    notice('Promenade enregistrée',{
      tone:'adventure',icon:'footprints',detail:progressFeedback(earned,missions,rewards),
    });
  } else notice('Promenade enregistrée.');
}
function clearActiveWalk() {
  draft=null;
  last=null;
  gpsFix=null;
  walkApproximate=undefined;
  walkPose=undefined;
  markReplay=null;
  guideHint=guidePlan=guideGeometry=undefined;
  keepScreenOn=false;
  refreshScreenHold();
  drawRoute();
}
async function discardEmptyGps() {
  if(!draft||savingWalk) return;
  const walkId=draft.id;
  const photos=await listPhotos(photoAccountKey(me,{hosted}),{walkId}).catch(()=>null);
  if(draft?.id!==walkId||savingWalk) return;
  if(!photos||photos.length) return confirmFinish();
  if(deviceGps()&&!draft.paused) {
    await readNativeGps({stop:true});
    if(draft?.id!==walkId||savingWalk) return;
    suspendGps(undefined,false);
  }
  if(!localGps()||draft.points.length||draft.territoryPoints?.length) throw new Error('Un premier point GPS a été enregistré. Tu peux conserver la sortie.');
  const plan=draft.routePlan;
  me=await api('walks/discard-empty','POST',{id:draft.id});
  if(deviceGps()) nativeLocation.clear({id:draft.id}).catch(()=>{});
  stopWatch();
  $('#dialog').close();
  clearActiveWalk();
  if(plan&&!plannedOuting) keepPlannedOuting(plan);
  sync();
  notice('Sortie vide quittée.');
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
function rewardMilestones({badges,gpsWeek,field=[]}) {
  return [gpsWeek?'Trois jours dehors':'',...field.map(id=>id==='monthly-rhythm'?'Le carnet du mois':'Défi de la semaine'),
    ...badges.map(badge=>'Écusson '+badge.label)].filter(Boolean);
}
function rewardText(rewards) {
  return ['+'+rewards.points+' pts d’aventure',...rewardMilestones(rewards)].join(' · ');
}
function progressFeedback(earned,missions,rewards) {
  if(rewards.points) return rewardText(rewards);
  const missionText=missions.length?(missions.length===1?'Mission de la semaine terminée : ':'Missions de la semaine terminées : ')+
    missions.map(item=>item.label).join(', ')+'.':'';
  return [earned.length?adventureUnlockText(earned):'',missionText].filter(Boolean).join(' ');
}
function chooseMarkAttendance() {
  if(!hosted||markReplay) return mark();
  stopDemoPlayback();
  const blocked=markStatus(draft?.points?.at(-1));
  if(blocked) throw new Error(blocked);
  modal('Poser une empreinte','<p>Combien de personnes fréquentent habituellement ce lieu ?</p>'+
    '<div class="actions">'+[['quiet','Peu fréquenté'],['busy','Fréquenté'],['crowded','Très fréquenté']]
      .map(([value,label])=>'<button type="button" class="button outline" data-action="mark-attendance" data-attendance="'+
        value+'">'+label+' · '+territoryDiameters[value]+' m</button>').join('')+'</div>');
}
async function mark(attendance) {
  if(!draft||draft.paused||draft.ended) throw new Error('Démarrez une promenade pour poser une empreinte.');
  if(localGps()) return;
  stopDemoPlayback();
  const active=draft;
  if(!markReplay) {
    const position=isSimulation(active)?active.points.at(-1):fix(await oneFix());
    if(draft!==active||active.paused||active.ended) return;
    const blocked=markStatus(position);
    if(blocked) throw new Error(blocked);
    markReplay={id:id(),dog:draft.dog,walk:draft.id,...position,attendance};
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
  if(page==='map') updateAdventureTeaser();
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
function closeRecap(restoreFocus=true) {
  const row=$('.history-row[aria-expanded="true"]');
  const box=$('#walk-detail');
  clearRecap();
  box.hidden=true;
  box.replaceChildren();
  renderReleasePrompt();
  row?.setAttribute('aria-expanded','false');
  if(restoreFocus) requestAnimationFrame(()=>{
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
function renderWalkRecap(walk,{earned=[],missions=[],rewards=null,challengeCompleted=false,trophies=[]}={}) {
  const box=$('#walk-detail');
  if(!box) return;
  clearRecap();
  currentRecap=walk;
  const standalone=page==='walk-recap';
  for(const row of box.closest('.walk-history')?.querySelectorAll('.history-row')??[]) row.setAttribute('aria-expanded',String(row.dataset.id===walk.id));
  box.hidden=false;
  const groups=splitTrack(Array.isArray(walk.points)?walk.points:[]);
  const real=!isSimulation(walk);
  const speed=real?averageWalkSpeed(walk):'';
  const canExport=real&&groups.some(group=>group.length>1);
  const canRepeat=hosted&&!draft&&canExport&&reusableRoutes(groups).length>0;
  const name=walkDogNames(walk);
  const title=walk.title||walk.routeName||(name?'Balade avec '+name:'Balade enregistrée');
  const place=walk.routeName||(walk.city?routeCity(walk.city).name:'');
  const byline=[name,date(walk.started),place].filter(part=>part&&part!==title).join(' · ');
  const heading=standalone?'h1':'h3';
  const area=markedArea(walk.territoryPoints??[]);
  const contested=walk.territoryPoints?.filter(point=>point.contested).length??0;
  const firstPlace=hosted&&real&&walk.outingId&&rewards&&me.walks.filter(item=>item.outingId===walk.outingId).length===1;
  const unlock=earned.length?'<div class="walk-recap-progress"><span class="play-feedback-icon">'+icon('footprints')+'</span><div><strong>'+
    escape(earned.map(item=>item.label).join(' · '))+'</strong><small>'+
    (earned.length===1?'Badge ajouté à votre collection.':'Badges ajoutés à votre collection.')+'</small></div></div>':'';
  const expedition=missions.length?'<div class="walk-recap-progress walk-recap-expedition"><span class="play-feedback-icon">'+icon('compass')+'</span><div><strong>'+
    escape(missions.map(item=>item.label).join(' · '))+'</strong><small>'+
    (missions.length===1?'Mission de la semaine terminée.':'Missions de la semaine terminées.')+'</small></div></div>':'';
  const trophyUnlock=trophies.length?'<section class="walk-reward reward-earned"><span class="play-feedback-icon">'+icon('shield')+
    '</span><div class="walk-reward-copy"><strong>'+escape(trophies.map(trophy=>trophy.label).join(' · '))+
    '</strong><p>'+ (trophies.length===1?'Nouveau trophée':'Nouveaux trophées')+'</p></div>'+
    action('trophies','Voir mes trophées','bright')+'</section>':'';
  const milestones=rewards?.points?rewardMilestones(rewards):[];
  const reward=rewards?.points?'<section class="walk-reward reward-earned" aria-label="Récompenses de la balade">'+
    '<span class="play-feedback-icon">'+icon('sparkles')+'</span><div class="walk-reward-copy">'+
    '<strong>+'+rewards.points+' points</strong><p>d’aventure'+(milestones.length?' · '+escape(milestones.join(' · ')):'')+'</p></div>'+
    action('trophies','Voir mes trophées','bright')+'</section>':'';
  const firstGps=real&&walk.meters>=8&&trackPointCount(walk)>=2&&
    me.walks.filter(item=>item.mode===gpsMode&&item.meters>=8&&trackPointCount(item)>=2).length===1;
  const install=hosted&&rewards&&firstGps&&!isInstalled()?
    '<aside class="walk-install-prompt" data-woof-install><p>Retrouve WOOF sur ton écran d’accueil.</p>'+
    action('install-help',installLabel,'outline')+'</aside>':'';
  const gap=real&&walk.backgroundMs>=1000?'<p class="walk-gap-note">Hors suivi pendant '+
    timer(walk.backgroundMs)+' · Cette durée est exclue du temps et de la distance.</p>':'';
  box.innerHTML='<header class="walk-recap-head"><div><'+heading+' id="walk-recap-title" tabindex="-1">'+escape(title)+'</'+heading+'><p>'+
      escape(byline)+'</p></div>'+
      (standalone?'':'<button type="button" class="icon-button" data-action="recap-close" aria-label="Fermer le récapitulatif">'+icon('x')+'</button>')+'</header>'+
    '<dl class="walk-recap-metrics"><div><dt>'+icon('route')+' Distance</dt><dd>'+km(walk.meters)+'</dd></div>'+
      '<div><dt>'+icon('timer')+' Durée</dt><dd>'+timer(walk.elapsed??walk.ended-walk.started)+'</dd></div>'+
      (area>0?'<div><dt>Territoire marqué</dt><dd>'+new Intl.NumberFormat('fr-FR').format(area)+' m²</dd></div>':'')+
      (contested>0?'<div><dt>Territoires repris</dt><dd>'+contested+'</dd></div>':'')+
      (walk.withWoofer?'<div><dt>Entre Woofeurs</dt><dd>Balade partagée</dd></div>':'')+'</dl>'+
    '<div class="walk-keepsake"><span class="walk-keepsake-icon" aria-hidden="true">'+icon('camera')+'</span>'+
      '<div><h4>Souvenir de balade</h4><p>'+(canExport?'Ton trajet, tes stats et la photo de ton choix.':'Tes stats et la photo de ton choix.')+'</p></div>'+
      action('history-share',standalone?'Partager':'Créer ma story','primary','share')+'</div>'+
    (hosted&&standalone?'<div data-daily-goal="recap">'+dailyGoalCard(dailyWalkGoal(me,Date.now(),walk))+'</div>':'')+
    (hosted&&!standalone?'<div class="walk-recap-tools"><button class="button outline walk-favorite" type="button" data-action="history-star" aria-label="Balade favorite" aria-pressed="'+
      (walk.favorite===true)+'">'+icon('star')+icon('star-filled')+' Favori</button>'+
      action('history-rename',walk.title?'Renommer':'Donner un nom','outline','pencil')+'</div>':'')+
    gap+trophyUnlock+(reward||unlock||expedition)+install+
    (firstPlace?'<p class="walk-gap-note">'+icon('map-pin')+' Première sortie ici · '+escape(walk.routeName)+'</p>':'')+
    (challengeCompleted?'<p class="walk-gap-note">'+icon('circle-check')+' Le défi de la petite balade est terminé.</p>':'')+
    '<div class="walk-recap-route"></div>'+
    (real&&walk.dog===null&&hosted?'<section class="panel walk-assign"><h4>Un souvenir avec ton chien</h4><p>Associe ce trajet à sa fiche pour retrouver la balade dans son carnet.</p>'+
      action('history-assign','Associer à mon chien','outline','dog')+'</section>':'')+'<section class="photo-panel walk-photo-panel"></section>'+
    (standalone?'<div class="actions walk-recap-actions">'+
      (canRepeat?action('history-repeat','Refaire ce parcours','outline','route'):'')+action('recap-quit','Retour à Balade','outline')+'</div>':'<div class="actions walk-recap-actions">'+
      (canRepeat?action('history-repeat','Refaire ce parcours','outline','route'):'')+
      (canExport?action('history-gpx','Exporter le trajet GPX','outline','route'):'')+
      '<button class="button outline danger" data-action="history-delete" data-id="'+escape(walk.id)+'">Supprimer la sortie</button></div>');
  const route=box.querySelector('.walk-recap-route');
  const cleanRoute=renderRecapRoute(route,groups,walk);
  const photoPanel=box.querySelector('.walk-photo-panel');
  const cleanPhotos=photoPanel&&mountPhotos(photoPanel,{
    scope:photoAccountKey(me,{hosted}),dogId:walk.dog,walkId:walk.id,storyForPhoto,
  });
  disposeRecap=()=>{cleanRoute?.();cleanPhotos?.();};
  icons(box);
  const titleElement=box.querySelector('#walk-recap-title');
  reveal(titleElement);
  titleElement.focus();
}
async function editWalkDetails(walkId,details) {
  me=await api('walks/'+encodeURIComponent(walkId),'PATCH',details);
  if(currentRecap?.id!==walkId) return;
  const updated=me.walks.find(walk=>walk.id===walkId);
  Object.assign(currentRecap,updated);
  $('#walk-recap-title').textContent=updated.title||'Sortie enregistrée';
  $('[data-action="history-star"]').setAttribute('aria-pressed',String(updated.favorite===true));
  const rename=$('[data-action="history-rename"]');
  rename.innerHTML=icon('pencil')+(updated.title?'Renommer':'Donner un nom');
  icons(rename);
  refreshHistory(false);
}
async function repeatRoute(button) {
  if(!hosted||draft) return;
  const walkId=button.dataset.walkId;
  const walk=walkId&&walkId!==currentRecap?.id?await api('walks/'+encodeURIComponent(walkId)):currentRecap;
  if(!walk||isSimulation(walk)||draft) return;
  const routes=reusableRoutes(splitTrack(walk.points??[]));
  if(!routes.length) throw new Error('Cette balade ne contient aucun trajet utilisable.');
  if(!button.dataset.segment&&routes.length>1) {
    const choices=routes.map(({number,meters})=>'<li><div><strong>Segment '+number+'</strong><span>'+
      escape(km(meters))+'</span></div><button type="button" class="button outline" data-action="history-repeat" data-walk-id="'+
      escape(walk.id)+'" data-segment="'+number+'" aria-label="Préparer le segment '+number+'">Préparer</button></li>').join('');
    modal('Refaire ce parcours','<p>Le GPS a été interrompu pendant cette balade. Choisis un segment à refaire.</p>'+
      '<ol class="import-route-list">'+choices+'</ol>');
    return;
  }
  const route=button.dataset.segment?routes.find(item=>item.number===Number(button.dataset.segment)):routes[0];
  if(!route) return;
  if(button.dataset.segment) $('#dialog').close();
  const base=(walk.title||walk.routeName||'Balade avec '+(me.dogs.find(dog=>dog.id===walk.dog)?.name??'mon chien')).slice(0,125);
  const name=base+(routes.length>1?' · segment '+route.number:'');
  keepPlannedOuting({name,path:route.path,center:route.center,duration:km(route.meters)+' · depuis ton historique'});
  selectedDog=walk.dog;
  await prepareGps();
  const plan=$('.gps-plan');
  reveal(plan);
  plan?.scrollIntoView({block:'nearest'});
  $('[data-action="start"]')?.focus({preventScroll:true});
  notice('Parcours préparé. Démarre le GPS quand tu es prêt.');
}
function renderRecapRoute(root,groups,walk) {
  const points=(walk.territoryPoints??[]).filter(validPosition).map(point=>[point.lat,point.lng]);
  if(!groups.length&&!points.length) {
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
  const bounds=L.latLngBounds([...groups.flat(),...points]);
  const fit=()=>detailMap.fitBounds(bounds,{padding:[25,25],maxZoom:17,animate:false});
  try {
    fit();
    tiles(detailMap);
    for(const group of groups) {
      if(group.length>1) L.polyline(group,{color:'#2e6148',weight:5,interactive:false}).addTo(detailMap);
      else L.circleMarker(group[0],{radius:4,color:'#2e6148',fillOpacity:1,interactive:false}).addTo(detailMap);
    }
    drawWalkTerritories(detailMap,walk);
    root.querySelector('.replay-reset').addEventListener('click',fit);
    if(!groups.length) return ()=>detailMap.remove();
    const first=groups[0][0], last=groups.at(-1).at(-1);
    L.circleMarker(first,{radius:6,color:'#254832',fillColor:'#fff8e8',fillOpacity:1}).addTo(detailMap).bindTooltip('Départ');
    if(first[0]!==last[0]||first[1]!==last[1]) {
      L.circleMarker(last,{radius:6,color:'#254832',fillColor:'#f2947b',fillOpacity:1}).addTo(detailMap).bindTooltip('Arrivée');
    }
    const cleanReplay=mountWalkReplay(root.querySelector('.replay-controls'),detailMap,groups,L);
    return ()=>{cleanReplay?.();detailMap.remove();};
  } catch(error) {
    console.warn('Carte du récapitulatif indisponible',error);
    detailMap.remove();
    root.innerHTML='<p class="muted">Le trajet ne peut pas s’afficher pour le moment.</p>';
  }
}
function openWalkStory(walk,initialPhoto) {
  const report=walkReport(walk,isSimulation(walk));
  if(hosted&&publicOutingId(walk.outingId)) report.publicUrl=walkLink('sortie',walk.outingId);
  const scope=photoAccountKey(me,{hosted});
  return openReport(report,scope?{loadPhotos:()=>listPhotos(scope,{walkId:walk.id}),initialPhoto,
    onShared:()=>recordAdventureActivity([{kind:'story',id:walk.id,at:Date.now()}])}:undefined);
}
function storyForPhoto(photo) {
  const account=me?.email;
  const walk=me?.walks.find(item=>item.id===photo.walkId);
  if(!walk) return;
  return async()=>{
    try {
      const saved=walk.trackRef?await api('walks/'+encodeURIComponent(walk.id)):walk;
      if(me?.email===account&&me.walks.some(item=>item.id===walk.id)) return await openWalkStory(saved,photo);
    } catch(error) {notice(error.message);}
  };
}
function openReport(report,photos) {
  const styles=hosted?rewardProgress(me?.rewards).styles:[];
  modal(report.scope==='walk'?'Souvenir de balade':'Partager ma progression',reportOptions(report,styles,escape,Boolean(photos)));
  return mountShareStudio($('#dialog'),report,styles,photos);
}
async function newDemo() {
  if(draft) return nav('walk');
  if(!me) {
    me=await api('auth/demo','POST');
    sync();
  }
  if(hosted) chosenMode=simulationMode;
  if(page==='walk') render();
  else nav('walk');
}
async function prepareGps() {
  if($('.walk-next-photos[data-photo-saving]')) throw new Error('Attends que la photo soit enregistrée.');
  if(!me) me=await api('auth/local','POST');
  if(hosted&&!draft) recordPilotMeasure('gpsPrepared');
  chosenMode=gpsMode;
  if(page==='walk'&&readWalkLink(location.hash)?.kind==='sortie') history.replaceState(null,'','#walk');
  sync();
  nav('walk');
}

async function prepareHeroGps(hero) {
  if(draft) {nav('walk');return;}
  const outing=getOuting(hero.place.id);
  if(outing) keepPlannedOuting(outingPlan({...outing,duration:{label:'Objectif '+hero.minutes+' min · Aventure'}}));
  if(me?.dogs.some(dog=>dog.id===hero.dog.id)) selectedDog=hero.dog.id;
  await prepareGps();
}

function refreshExperiences(heading) {
  if(page!=='experiences') return;
  render();
  const title=heading&&document.getElementById(heading);
  if(title) {title.tabIndex=-1;title.focus({preventScroll:true});}
}
async function clearSession(remove) {
  if(draft&&!remove) throw new Error('Enregistrez la promenade en cours avant de quitter.');
  const photoScope=photoAccountKey(me,{hosted});
  if(remove) document.dispatchEvent(new Event('woof-clear-local'));
  if(remove&&deviceGps()) await nativeLocation.clear({id:draft.id});
  await api(remove?'me':'logout',remove?'DELETE':'POST');
  if(remove&&hosted) {clearPilotMeasures();clearExperiences();}
  if(remove&&photoScope) {
    try {await clearPhotos(photoScope);} catch {notice('Compte effacé. Le navigateur n’a pas pu effacer les photos locales.');}
  }
  stopWatch();
  stopDemoPlayback();
  clearActiveWalk();
  me=null;
  chosenMode=gpsMode;
  historyDog=null;
  historyPeriod='all';
  keepPlannedOuting(undefined);
  openingWalk=null;
  $('#dialog').close();
  if(remove) {
    homeCity=pilotCity;
    temporaryPhotoWalk=undefined;
    try {
      for(const key of [cityPreferenceKey,supportCityPreferenceKey,invitationKey,ownResultKey,friendResultKey,nextPhotoWalkKey,shopGoalKey]) localStorage.removeItem(key);
    } catch {}
  }
  selectCity(homeCity??defaultCity);
  sync();
  nav('map');
}
async function prepareBackupFile(withPhotos=false) {
  let snapshot=await api('backup/export');
  const scope=photoAccountKey(me,{hosted});
  if(withPhotos&&scope) snapshot=await includeBackupPhotos(snapshot,await listPhotos(scope));
  const name=withPhotos?'woof-sauvegarde-photos.json':'woof-sauvegarde.json';
  const file=new File([JSON.stringify(snapshot)],name,{type:'application/json'});
  if(file.size>maxBackupMB*1024*1024) throw new Error('La sauvegarde dépasse '+maxBackupMB+' Mo. Essaie de télécharger le carnet seul.');
  return file;
}
async function exportBackup(withPhotos) {
  const file=await prepareBackupFile(withPhotos);
  downloadFile(file.name,file);
  notice('Téléchargement de la sauvegarde lancé.');
}
function previewTransfer() {
  modal('Transférer ton carnet','<p>Enregistre le fichier dans tes fichiers ou ton espace de stockage personnel. Sur l’autre appareil, ouvre WOOF puis choisis « Importer une sauvegarde ».</p>'+
    '<label class="walk-screen-preference"><input type="checkbox" data-transfer-photos checked><span>Inclure les portraits et les photos de balade</span></label>'+
    '<div class="actions"><button type="button" class="button primary" data-transfer-prepare>Préparer le fichier</button>'+
    '<button type="button" class="button primary" data-transfer-share hidden>Partager le fichier</button>'+
    '<button type="button" class="button outline" data-transfer-save hidden>Télécharger</button></div>'+
    '<p class="muted" role="status" data-transfer-status></p>');
  const dialog=$('#dialog');
  const prepare=dialog.querySelector('[data-transfer-prepare]'), include=dialog.querySelector('[data-transfer-photos]');
  const share=dialog.querySelector('[data-transfer-share]'), save=dialog.querySelector('[data-transfer-save]');
  const status=dialog.querySelector('[data-transfer-status]');
  let file;
  prepare.addEventListener('click',async()=>{
    prepare.disabled=include.disabled=true;
    status.textContent='Préparation de la sauvegarde…';
    try {
      file=await prepareBackupFile(include.checked);
      if(!prepare.isConnected||!dialog.open) return;
      prepare.hidden=true;
      save.hidden=false;
      share.hidden=!canShareData({files:[file]});
      status.textContent='Le fichier est prêt. Garde-le dans un espace privé.';
      (share.hidden?save:share).focus();
    } catch(error) {
      status.textContent=error.message;
    } finally {prepare.disabled=include.disabled=false;}
  });
  include.addEventListener('change',()=>{
    file=undefined;
    prepare.hidden=false;
    save.hidden=share.hidden=true;
    status.textContent='';
  });
  save.addEventListener('click',()=>{if(file) downloadFile(file.name,file);});
  share.addEventListener('click',async()=>{
    if(!file) return;
    try {await navigator.share({files:[file]});}
    catch(error) {if(error.name!=='AbortError') status.textContent='Télécharge le fichier pour l’enregistrer.';}
  });
}

function openShopPreview(id) {
  const item=shopItems.find(option=>option.id===id);
  if(!me||!item) return;
  const dog=me.dogs.find(dog=>dog.id===selectedDog)??me.dogs[0];
  const {balance,owned}=rewardProgress(me.rewards);
  const purchased=owned.has(item.id);
  const tracked=trackedShopGoal()===item.id;
  modal(escape(item.label),
    (item.scene?'<img class="shop-panorama" src="'+item.image+'" alt="'+escape(item.label)+'">':dogShopPreview(dog,item))+
    '<p class="shop-preview-price">'+(purchased?'Dans ta collection':item.points+' pts · '+balance+' pts disponibles')+'</p>'+
    '<div class="actions">'+(purchased
      ?(item.scene?'<button type="button" class="button primary" data-action="pick-walk-background" data-id="'+item.scene+
        '">Appliquer le panorama</button>':dog?'<button type="button" class="button primary" data-action="shop-equip" data-id="'+item.id+
        '" data-dog-id="'+dog.id+'">'+icon('circle-check')+' Équiper</button>':'')
      :'<button type="button" class="button primary" data-action="shop-buy" data-id="'+item.id+'"'+
        (balance<item.points?' disabled':'')+'>Acheter · '+item.points+' pts d’aventure</button>'+
        '<button type="button" class="button outline" data-action="shop-track" data-id="'+item.id+'" aria-pressed="'+tracked+'">'+
        (tracked?'Retirer mon objectif':'Suivre cette récompense')+'</button>')+
    action('close','Fermer')+'</div>'+
    (!purchased&&balance<item.points?'<p class="muted">Il te manque '+(item.points-balance)+' pts d’aventure.</p>':''));
}

const handlers={
  'walk-backgrounds':walkBackgroundPicker,
  'pick-walk-background':button=>{
    const choice=availablePanoramas().find(item=>item.id===button.dataset.id);
    if(!choice) return;
    choosePanorama(choice);
    $('#dialog').close();
    const opener=page==='walk'?'[data-action="walk-backgrounds"]':
      '[data-action="shop-preview"][data-id="'+choice.purchase+'"]';
    $(opener)?.focus();
    if(choice.purchase) notice(choice.name+' appliqué.');
  },
  'sos-report':()=>openSosReport({dogs:me?.dogs??[],selectedDog,modal,escape,onPublished:alertId=>{
    history.replaceState(null,'','#sos='+alertId);
    render();
    notice('Alerte publiée dans le secteur.');
  }}),
  'walk-camera':()=>$('.walk-photo-panel [data-photo-camera]')?.click(),
  'album-camera':()=>{
    if(hosted&&!draft) chosenMode=gpsMode;
    nav('walk');
    $('.walk-photo-panel [data-photo-camera]')?.click();
  },
  'experience-menu':()=>nav('experiences'),
  'sensory-map':()=>sensoryMap.toggle(),
  'open-sensory':()=>{nav('map');$('.map-heading').scrollIntoView({block:'start'});sensoryMap.toggle(true);},
  'refuge-programs':()=>{nav('experiences');$('#experience-refuges').scrollIntoView({block:'start'});$('#refuge-walks-title').focus({preventScroll:true});},
  account:()=>hosted||me?nav('settings'):auth(),
  close:()=>$('#dialog').close(),
  register:()=>auth('register'),
  login:()=>auth(),
  demo:newDemo,
  'home-gps':async()=>{
    if(draft||!hosted) return nav('walk');
    await prepareGps();
    if(me.dogs.length===1) return start();
  },
  'home-find':()=>{
    const heading=$('#home-outing-heading');
    heading.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});
    heading.focus({preventScroll:true});
  },
  'home-explore':()=>{
    const heading=$('#map-section-heading');
    heading.scrollIntoView({block:'start',behavior:motionAllowed()?'smooth':'instant'});
    const button=$('[data-explore-toggle]');
    button.focus({preventScroll:true});
    if(button.getAttribute('aria-pressed')==='false') button.click();
  },
  'home-locate':locateHome,
  'home-outing-view':async()=>{
    const outing=homeChoice;
    if(outing) await openPublicOuting(outing.id);
  },
  'home-open-plan':async()=>{
    if(!plannedOuting||draft) return;
    await prepareGps();
    $('[data-action="start"]')?.focus({preventScroll:true});
  },
  'home-open-saved':button=>openPublicOuting(button.dataset.id),
  'home-repeat':repeatRoute,
  'view-invitation':showShortChallenge,
  'share-invitation':()=>offerLink('On fait une petite balade cette semaine ?',walkLink('defi',shortChallenge),
    'Chacun fait le défi près de chez soi. Le lien partage l’objectif de la semaine.'),
  'share-challenge-result':()=>{
    const result=savedChallengeResult(ownResultKey);
    if(result) offerLink('Ma petite balade WOOF',walkLink('duo',result),'Ce lien partage la durée et la distance de ta balade.');
  },
  'share-duo-card':()=>{
    const own=shortWalkStats(savedChallengeResult(ownResultKey)), friend=shortWalkStats(savedChallengeResult(friendResultKey));
    if(own&&friend) openReport(duoReport(own,friend));
  },
  'accept-invitation':()=>{
    setChallengeState('active');
    $('#dialog').close();
    if(page==='adventures') render();else nav('adventures');
    notice('Défi ajouté à tes aventures.');
  },
  'prepare-gps':prepareGps,
  'add-local-dog':async()=>{
    if(!me) me=await api('auth/local','POST');
    sync();
    openDogForm();
  },
  'explore-territories':openExploreMap,
  'walk-remove-plan':()=>{
    keepPlannedOuting(undefined);
    render();
    $('.walk-start-button')?.focus({preventScroll:true});
  },
  'locate-explore':locateExplore,
  'explore-no-gps':()=>{
    exploreGpsHidden=true;
    $('#explore-gps-permission').hidden=true;
    $('.map-locate').focus({preventScroll:true});
  },
  'gps-browser-help':openGpsBrowserHelp,
  'explore-services':()=>openExploreSection('services'),
  'explore-back':()=>openExploreSection('menu'),
  locate:async()=>{
    if(page==='map'&&exploreSection()==='territories') return locateExplore();
    if((hosted||me?.demo)&&!localGps()) {
      if(draft&&last) return center(last);
      return locateHome();
    }
    if(localGps()) {
      if(gpsFix??walkApproximate) center(gpsFix??walkApproximate);
      else notice('Recherche de ta position…');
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
  'directory-toggle':()=>{mapExplore.close();directory.toggle();},
  'directory-refuges':()=>openRefugeDirectory(),
  'map-style':button=>{
    mapExplore.close();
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
    (hosted?'<p>Choisis la fréquentation du lieu pour régler le diamètre du cercle : 20 m en zone peu fréquentée, 10 m en zone fréquentée et 5 m en zone très fréquentée.</p>':'')+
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
  'adventure-section':button=>openAdventureSection(button.dataset.id),
  'adventure-home':()=>openAdventureSection(),
  'adventure-back':()=>openAdventureSection(),
  'gps-week':()=>openAdventureSection('challenges'),
  trophies:()=>openAdventureSection('trophies'),
  'adventure-shop':()=>{
    if($('#dialog').open) $('#dialog').close();
    openAdventureSection('shop');
  },
  'adventure-claim':async button=>{
    if(!me) return;
    button.disabled=true;
    const dailyCard=button.closest('[data-daily-goal]');
    const before=rewardProgress(hosted?demoApi('me','GET').rewards:me.rewards).points;
    const key=button.dataset.id;
    try {
      me=await api('rewards/claim','POST',{key});
      const gained=rewardProgress(me.rewards).points-before;
      if(key.startsWith('daily@')&&!dailyCard) {
        button.innerHTML='<img class="daily-stamp" src="challenge-art/claimed.webp" alt="Validé" width="44" height="44"><strong>+25 pts</strong>';
        await new Promise(resolve=>setTimeout(resolve,motionAllowed()?430:0));
      }
      const open=[...document.querySelectorAll('.walk-trophy-group')].map(group=>group.open);
      if(dailyCard?.isConnected) {
        refreshDailyGoal();
        if(gained) reveal(dailyCard.querySelector('.walk-daily-goal > img'),{distance:3});
        $('#walk-daily-title')?.focus({preventScroll:true});
      } else {
        render();
        document.querySelectorAll('.walk-trophy-group').forEach((group,index)=>group.open=Boolean(open[index]));
      }
      if(gained) {playCue('badge');notice('+'+gained+' points d’aventure.');}
    } finally {button.disabled=false;}
  },
  'story-style-preview':async button=>{
    const style=reportStyles.find(item=>item.id===button.dataset.id);
    if(!style) return;
    modal(escape(style.label),'<p>Exemple de story exportée après une balade.</p><img class="shop-story-preview" alt="Aperçu de la story WOOF">');
    const target=$('.shop-story-preview');
    const file=await renderReport(walkReport({started:Date.now(),meters:3200,elapsed:38*60_000,marks:1},false),style);
    if(!target?.isConnected||!$('#dialog').open) return;
    const url=URL.createObjectURL(file);
    target.src=url;
    $('#dialog').addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
  },
  'dog-photos':button=>{
    const dogId=Number(button.dataset.dogId);
    if(!me?.dogs.some(dog=>dog.id===dogId)) return;
    dogPhotosReturn=page==='community'?'community':'dogs';
    history.pushState(null,'','#dogs/photos/'+dogId);
    if(page==='dogs') render();
    else nav('dogs',{updateUrl:false});
    window.scrollTo({top:0,behavior:'instant'});
  },
  'dog-photos-back':()=>{
    if(dogPhotosReturn==='community') openFriendsSection('find');
    else openDogHistory(false);
  },
  'dog-portrait':button=>{
    const dog=me?.dogs.find(item=>item.id===Number(button.dataset.dogId));
    if(!dog) return;
    modal('Photo de '+escape(dog.name),'<div class="actions">'+action('portrait-camera','Prendre une photo','primary','camera')+
      action('portrait-gallery','Choisir dans la galerie','outline')+'</div>'+
      '<input type="file" id="dog-portrait-camera" accept="'+PHOTO_ACCEPT+'" capture="environment" hidden>'+
      '<input type="file" id="dog-portrait-gallery" accept="'+PHOTO_ACCEPT+'" hidden><p id="portrait-status" role="status"></p>');
    for(const input of document.querySelectorAll('#dialog input[type="file"]')) input.addEventListener('change',async()=>{
      const file=input.files[0];
      if(!file) return;
      const status=$('#portrait-status');
      try {
        status.textContent='Enregistrement…';
        await addPhoto(photoAccountKey(me,{hosted}),file,{dogId:dog.id,walkId:null,replace:true});
        $('#dialog').close();
        render();
        notice('Photo mise à jour.');
      } catch(error) {status.textContent=error.message;}
    });
  },
  'portrait-camera':()=>$('#dog-portrait-camera').click(),
  'portrait-gallery':()=>$('#dog-portrait-gallery').click(),
  'shop-preview':button=>openShopPreview(button.dataset.id),
  'shop-track':button=>{
    const {id}=button.dataset;
    if(!me||!shopItems.some(item=>item.id===id)||rewardProgress(me.rewards).owned.has(id)) return;
    const tracked=trackedShopGoal()===id;
    try {
      if(tracked) localStorage.removeItem(shopGoalKey);
      else localStorage.setItem(shopGoalKey,id);
    } catch {throw new Error('Le navigateur ne peut pas enregistrer ton objectif.');}
    render();
    openShopPreview(id);
    $('[data-action="shop-track"]')?.focus({preventScroll:true});
  },
  'shop-buy':async button=>{
    button.disabled=true;
    try {
      me=await api('rewards/shop','POST',{id:button.dataset.id});
      if(trackedShopGoal()===button.dataset.id) try {localStorage.removeItem(shopGoalKey);} catch {}
      render();
      openShopPreview(button.dataset.id);
      notice('Article ajouté à ta collection.');
    } finally {button.disabled=false;}
  },
  'shop-equip':async button=>{
    const item=dogShopItems.find(option=>option.id===button.dataset.id);
    const dog=me?.dogs.find(dog=>dog.id===Number(button.dataset.dogId));
    if(!item||!dog) return;
    button.disabled=true;
    try {
      me=await api('dogs/'+dog.id+'/cosmetics','PATCH',{...dog.cosmetics,[item.kind]:item.id});
      $('#dialog').close();
      render();
      $('[data-action="shop-preview"][data-id="'+item.id+'"]')?.focus({preventScroll:true});
      notice('Équipé sur la fiche de '+dog.name+'.');
    } finally {button.disabled=false;}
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
  'dog-cosmetics':button=>{
    const dog=me?.dogs.find(item=>item.id===Number(button.dataset.dogId));
    if(!dog) return;
    const {owned}=rewardProgress(me.rewards);
    const solidColors=[['coral','Rouge'],['blue','Bleu'],['sun','Jaune'],['moss','Vert']];
    modal('Personnaliser '+escape(dog.name),'<form id="dog-cosmetics-form">'+Object.entries(dogCosmetics).map(([key,{label,items}])=>{
      const defaults=key==='background'?solidColors.map(([value,name])=>'<option value="base-'+value+'"'+
        (!dog.cosmetics?.background&&(dog.color??'sun')===value?' selected':'')+'>Par défaut · '+name+'</option>').join(''):
        '<option value="">Par défaut</option>';
      return '<label>'+escape(label)+'<select aria-label="'+escape(label)+'" name="'+key+'">'+defaults+items.map(item=>
        '<option value="'+item.id+'"'+(dog.cosmetics?.[key]===item.id?' selected':'')+(!owned.has(item.id)?' disabled':'')+'>'+
        escape(item.label)+(!owned.has(item.id)?' · Disponible en boutique':'')+'</option>').join('')+'</select></label>';
    }).join('')+'<div class="actions"><button type="submit" class="button primary">Enregistrer</button>'+
      action('adventure-shop','Ouvrir la boutique','outline','sparkles')+'</div><p class="form-error" role="alert"></p></form>');
    const form=$('#dog-cosmetics-form');
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const save=form.querySelector('button');
      save.disabled=true;
      try {
        const choice=Object.fromEntries(new FormData(form));
        if(choice.background.startsWith('base-')) {
          choice.color=choice.background.slice(5);
          delete choice.background;
        }
        me=await api('dogs/'+dog.id+'/cosmetics','PATCH',choice);
        $('#dialog').close();
        render();
        $('[data-action="dog-cosmetics"]')?.focus();
      } catch(error) {form.querySelector('.form-error').textContent=error.message;}
      finally {save.disabled=false;}
    });
  },
  'share-dog':button=>shareDog(me?.dogs.find(dog=>dog.id===Number(button.dataset.dogId))),
  'add-friend':async button=>{
    if(!incomingFriend) return;
    button.disabled=true;
    const friend=incomingFriend;
    const dog=me?.dogs.find(item=>item.id===Number($('#friend-dog')?.value))??me?.dogs[0];
    if(!dog) {button.disabled=false;return;}
    try {
      await registerFriendDog(dog);
      await friendNetwork(dog.socialId,'invite',{target:friend.id});
      try {
        const shared=sharedFriendCards();
        shared[dog.id+':'+friend.id]=friend;
        localStorage.setItem('woof-shared-friend-cards',JSON.stringify(shared));
      } catch {}
      incomingFriend=undefined;
      history.replaceState(null,'','#community/find');
      render();
      notice('Demande envoyée pour '+friend.name+'.');
    } finally {button.disabled=false;}
  },
  'friend-accept':async button=>{
    const dog=me?.dogs.find(item=>item.id===Number(button.dataset.dogId));
    const entry=networkFriends.find(entry=>entry.dog.id===dog?.id&&entry.item.card.id===button.dataset.id);
    if(!entry) return;
    button.disabled=true;
    try {
      await friendNetwork(dog.socialId,'accept',{target:entry.item.card.id});
      me=await api('friends','POST',{friend:entry.item.card,dogId:dog.id});
      await refreshFriendNetwork();
      render();
      notice('Demande acceptée.');
    } finally {button.disabled=false;}
  },
  'friends-section':button=>openFriendsSection(button.dataset.id),
  'friends-back':()=>openFriendsSection(),
  'friend-own-card':button=>{
    const dog=me?.dogs.find(dog=>dog.id===Number(button.dataset.dogId));
    if(dog) modal('Ma fiche WOOF',friendCard(publicDog(dog))+
      '<div class="actions"><button class="button primary" type="button" data-action="share-dog" data-dog-id="'+dog.id+'">Partager ma fiche</button></div>');
  },
  'friend-network-remove':async button=>{
    const dog=me?.dogs.find(item=>item.id===Number(button.dataset.dogId));
    if(!dog) return;
    button.disabled=true;
    try {
      await friendNetwork(dog.socialId,'remove',{target:button.dataset.id});
      try {
        const shared=sharedFriendCards();
        delete shared[dog.id+':'+button.dataset.id];
        localStorage.setItem('woof-shared-friend-cards',JSON.stringify(shared));
      } catch {}
      me=await api('friends','DELETE',{dogId:dog.id,id:button.dataset.id});
      await refreshFriendNetwork();
      if($('#dialog').open) $('#dialog').close();
      render();
    } finally {button.disabled=false;}
  },
  'view-friend':button=>{
    const entry=friendEntries().find(item=>item.dogId===Number(button.dataset.dogId)&&item.friend.id===button.dataset.id);
    if(!entry) return;
    const own=me.dogs.find(dog=>dog.id===entry.dogId);
    const networked=networkFriends.find(({dog,item})=>dog.id===entry.dogId&&item.accepted&&item.card.id===entry.friend.id);
    const visibility=networked?'<div class="friend-comparison"><button type="button" role="switch" class="button outline" data-action="friend-visibility"'+
      ' data-id="'+escape(entry.friend.id)+'" data-dog-id="'+entry.dogId+'" aria-checked="'+networked.item.visible+
      '">Afficher « En balade » à '+escape(entry.friend.name)+'</button></div>':'';
    modal(escape(entry.friend.name),friendCard(entry.friend)+visibility+(own?'<details class="friend-comparison"><summary>Comparer avec '+
      escape(own.name)+'</summary>'+compareDogCards(publicDog(own),entry.friend)+'</details>':'')+
      (networked&&!me.friends?.some(item=>item.dogId===entry.dogId&&item.friend.id===entry.friend.id)?'':'<form data-form="friend-note">'+
      '<input type="hidden" name="id" value="'+entry.friend.id+'"><input type="hidden" name="dogId" value="'+entry.dogId+'">'+
      '<label>Note privée<textarea rows="3" name="note" maxlength="240" placeholder="Ex. Ils ont aimé marcher côte à côte.">'+escape(entry.note)+'</textarea></label>'+
      '<p class="form-error" role="alert"></p><button class="button primary">Enregistrer la note</button></form>')+'<div class="actions friend-share-actions">'+
      action('friend-meet','Proposer une balade','outline','footprints')+
      '<button class="button outline" data-action="'+(networked?'friend-network-remove':'remove-friend')+'" data-id="'+entry.friend.id+'" data-dog-id="'+entry.dogId+'">Retirer du carnet</button></div>');
  },
  'friend-visibility':async button=>{
    const dogId=Number(button.dataset.dogId), target=button.dataset.id;
    const matches=({dog,item})=>dog.id===dogId&&item.accepted&&item.card.id===target;
    const entry=networkFriends.find(matches);
    if(!entry) return;
    const visible=button.getAttribute('aria-checked')!=='true';
    button.disabled=true;
    try {
      await friendNetwork(entry.dog.socialId,'visibility',{target,visible});
      await friendRefresh;
      for(const {item} of networkFriends.filter(matches)) item.visible=visible;
      button.setAttribute('aria-checked',String(visible));
      syncFriendPresence();
    } finally {button.disabled=false;}
  },
  'friend-meet':()=>modal('Proposer une balade','<form data-form="friend-meeting">'+
    '<label>Jour et heure<input type="datetime-local" name="when" required></label>'+
    '<label>Point de rendez-vous<input name="place" maxlength="120" required placeholder="Ex. devant l’entrée du parc"></label>'+
    '<p class="form-error" role="alert"></p><button class="button primary">Préparer l’invitation</button></form>'),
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
  'choose-walk-dogs':button=>{
    const picker=$('#extra-walk-dog');
    if(!picker) return;
    choosingWalkDogs=!choosingWalkDogs;
    picker.hidden=!choosingWalkDogs;
    button.setAttribute('aria-expanded',String(choosingWalkDogs));
    if(choosingWalkDogs) {
      picker.focus();
      try {picker.showPicker?.();} catch {}
    }
  },
  'remove-walk-dog':button=>{
    extraWalkDogs=extraWalkDogs.filter(dog=>dog!==Number(button.dataset.dogId));
    render();
    $('[data-action="choose-walk-dogs"]')?.focus();
  },
  'test-territory':button=>{
    if(!localGps()||!activeMap||!gpsFix||Date.now()-gpsFix.t>30_000) {
      throw new Error('Attends une position GPS récente pour créer la zone test.');
    }
    closeWalkRelief();
    testTerritory=testTerritory?.walkId===draft.id?undefined:{
      walkId:draft.id,diameter:walkTerritoryDiameter,at:Date.now(),lat:gpsFix.lat,lng:gpsFix.lng+.45*walkTerritoryDiameter/
        (111_195*Math.max(.01,Math.cos(gpsFix.lat*Math.PI/180))),
    };
    if(testTerritory) testTerritory.lng=((testTerritory.lng+540)%360)-180;
    drawTestTerritory();
    button.setAttribute('aria-pressed',String(Boolean(testTerritory)));
    notice(testTerritory?'Zone orange fictive ajoutée. Marque ta zone pour tester le chevauchement.':'Zone test retirée.');
  },
  'place-territory':beginTerritory,
  'confirm-territory':confirmTerritory,
  'cancel-territory':()=>{cancelTerritory();$('[data-action="place-territory"]')?.focus();},
  'open-gpx':()=>$('#gpx-import-file').click(),
  'open-backup':()=>$('#backup-import-file').click(),
  'walk-mode':button=>{
    if(!hosted||draft||chosenMode===button.dataset.mode) return;
    selectedDog=Number($('#walk-dog')?.value)||selectedDog;
    chosenMode=button.dataset.mode===simulationMode?simulationMode:gpsMode;
    render();
    $('[data-action="walk-mode"][aria-pressed="true"]')?.focus();
    playCue('select');
  },
  'center-walk-map':()=>{
    if(!activeMap||!(gpsFix??walkApproximate)) throw new Error('Attends une position GPS pour recentrer la carte.');
    setWalkFollow(true);
    followWalkPosition(true);
  },
  'walk-relief':toggleWalkRelief,
  'walk-gps-help':openGpsHelp,
  'mascot-replay':()=>mascotWelcome.replay(),
  'walk-gps-retry':async()=>{
    if(!localGps()||draft.ended||savingWalk||document.hidden) return;
    const current=draft;
    if(deviceGps()) {
      if($('#dialog').open) $('#dialog').close();
      if(current.paused) return resumeLocalGps();
      return;
    }
    let position;
    try {position=fix(await oneFix());}
    catch(error) {
      if(draft!==current||page!=='walk') return;
      if(browserGpsIssue(error.cause)==='denied') openGpsBrowserHelp();
      else notice(error.message);
      return;
    }
    if(draft!==current||page!=='walk'||document.hidden||current.ended||savingWalk) return;
    if($('#dialog').open) $('#dialog').close();
    if(current.paused) await resumeLocalGps();
    else {
      // An active, healthy watch can use the fresh position without restarting.
      if(watch===null) watchGPS();
    }
    if(draft?.id===current.id&&!draft.paused) addPoint(position);
  },
  'fit-walk-map':()=>{
    if(!activeMap||!draft?.routePlan||pendingTerritory) return;
    setWalkFollow(false);
    fitWalkPlan();
  },
  'wake-screen':()=>{
    if(!localGps()||deviceGps()||!canKeepScreenLit()) return;
    setScreenPreference(!keepScreenOn);
  },
  'recovery-gpx':()=>{
    if(!localGps()) return;
    const groups=splitTrack(draft.points);
    if(!groups.some(segment=>segment.length>1)) return;
    downloadGpx(draft.title||'Balade WOOF','woof-balade-recuperee.gpx',groups);
  },
  'demo-step':()=>{stopDemoPlayback();return demoStep(true);},'demo-autoplay':toggleDemoPlayback,
  finish:confirmFinish,'finish-confirm':finish,'finish-empty':discardEmptyGps,mark:chooseMarkAttendance,
  'mark-attendance':button=>{
    $('#dialog').close();
    return mark(button.dataset.attendance);
  },
  history:button=>showHistory(button.dataset.id),
  'history-reset':()=>{
    historyDog=null;
    historyPeriod='all';
    historyFavoritesOnly=false;
    historyQuery='';
    refreshHistory();
    ($('#history-query')||$('#history-dog'))?.focus({preventScroll:true});
  },
  'history-favorites':()=>{
    historyFavoritesOnly=!historyFavoritesOnly;
    refreshHistory();
    $('[data-action="history-favorites"]')?.focus({preventScroll:true});
    playCue('select');
  },
  'history-more':()=>openDogHistory(true),
  'history-back':()=>openDogHistory(false),
  'history-search':()=>{
    if(!fullHistory()) return openDogHistory(true,true);
    historySearching=true;
    $('#history-controls').hidden=false;
    $('#history-query')?.focus();
  },
  'recap-quit':()=>{
    if(currentRecap?.mode===simulationMode&&!me?.dogs.length) chosenMode=gpsMode;
    latestRecap=undefined;
    nav('walk');
  },
  'recap-close':()=>closeRecap(),
  'history-star':async()=>{
    if(!hosted||!currentRecap) return;
    const favorite=currentRecap.favorite!==true;
    await editWalkDetails(currentRecap.id,{favorite});
    playCue('select');
    notice(favorite?'Balade ajoutée aux favoris.':'Balade retirée des favoris.');
  },
  'history-rename':()=>{
    if(!hosted||!currentRecap) return;
    modal('Nom de la balade','<form data-form="walk-title"><input type="hidden" name="id" value="'+escape(currentRecap.id)+'">'+
      '<label>Nom dans ton carnet<input name="title" maxlength="'+walkTitleLimit+'" value="'+escape(currentRecap.title)+
      '" placeholder="Ex. Le tour du lac avec Moka" autofocus></label>'+
      '<p class="form-error" role="alert"></p><button class="button primary">Enregistrer</button></form>');
  },
  'history-assign':()=>{
    const walk=currentRecap;
    if(!hosted||walk?.dog!==null) return;
    const fields=me.dogs.length?'<label>Chien<select name="dog">'+me.dogs.map(dog=>'<option value="'+dog.id+'">'+escape(dog.name)+'</option>').join('')+'</select></label>':
      '<label>Prénom de ton chien<input name="newDog" maxlength="40" required autofocus></label>';
    modal('Associer la balade','<form data-form="walk-dog-link"><input type="hidden" name="id" value="'+escape(walk.id)+'">'+fields+
      '<p class="form-error" role="alert"></p><button class="button primary">Associer la balade</button></form>');
  },
  'history-share':()=>currentRecap&&openWalkStory(currentRecap),
  'history-repeat':repeatRoute,
  'history-gpx':()=>{
    if(!currentRecap||isSimulation(currentRecap)) return;
    downloadGpx('Balade WOOF','woof-trajet.gpx',splitTrack(currentRecap.points??[]));
    notice('Téléchargement du GPX lancé. Le fichier contient les coordonnées de la balade.');
  },
  'progress-share':()=>me&&historyWalks().length&&openReport(accountProgress()),
  'history-delete':button=>modal('Supprimer cette sortie','<p>La sortie et son tracé seront retirés de votre historique.</p>'+
    '<button class="button outline danger" data-action="history-confirm" data-id="'+escape(button.dataset.id)+'">Supprimer la sortie</button>'),
  'history-confirm':async button=>{
    me=await api('walks/'+encodeURIComponent(button.dataset.id),'DELETE');
    $('#dialog').close();
    sync();
    $('[data-action="history"], [data-action="start"]')?.focus({preventScroll:true});
    notice('Sortie supprimée.');
  },
  sounds:()=>{setSoundsEnabled(!soundsEnabled());syncSounds();},
  'preview-sound':button=>playCue(button.dataset.soundPreview,true),
  'pilot-export':()=>{
    const report=buildPilotReport(me?.walks,{installed:isInstalled()});
    const file=new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
    downloadFile('woof-bilan-de-test.json',file);
  },
  'pilot-clear':()=>{clearPilotMeasures();notice('Compteurs de test effacés.');},
  'release-check':()=>releaseCheck?.check(true),
  'release-apply':applyRelease,
  'install-help':async()=>{
    if(!await requestInstall()) showInstallGuide();
  },
  'install-copy':async()=>{
    const url=new URL('/',location.href).href;
    const status=$('#install-copy-status');
    try {
      await navigator.clipboard.writeText(url);
      status.textContent='Lien copié.';
    } catch {
      status.textContent=url;
    }
  },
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
  export:()=>exportBackup(),
  'export-photos':()=>exportBackup(true),
  'transfer-backup':previewTransfer,
  logout:()=>clearSession(false),
  delete:()=>modal(hosted?'Effacer ton espace local':me.demo?'Effacer la démo':'Supprimer le compte',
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
function leaveForeground() {
  syncFriendPresence(true);
  stopDemoPlayback();
  if(deviceGps()) return;
  if(localGps()&&!draft.paused&&!draft.ended&&draft.recorder===recorderId) recordPilotMeasure('gpsInterrupted');
  suspendGps('GPS suspendu jusqu’au retour à l’écran.',false,'background');
}
function returnToForeground() {
  if(document.hidden) return;
  if(!draft&&!savingWalk) void releaseCheck?.check(true);
  if(!localGps()) return;
  if(deviceGps()) {
    if(!draft.paused&&!draft.ended) mountNativeGps();
    updateWalkControls();
  } else if(canAutoResumeGps(draft,recorderId)) {
    resumeLocalGps(true).catch(error=>{updateWalkControls();notice(error.message);});
  } else updateWalkControls();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden) leaveForeground();
  else returnToForeground();
});
document.addEventListener('freeze',leaveForeground);
window.addEventListener('pagehide',leaveForeground);
window.addEventListener('pageshow',returnToForeground);
if(releaseCheck) {
  for(const name of ['pointerdown','keydown','scroll']) {
    document.addEventListener(name,scheduleAutomaticRelease,{passive:true});
  }
  document.addEventListener('close',renderReleasePrompt,true);
  setInterval(()=>{
    if(!document.hidden&&!draft&&!savingWalk) void releaseCheck.check();
  },60_000);
}
function loadGpsDraft(snapshot) {
  stopWatch();
  gpsSignal='searching';
  gpsIssue=snapshot.paused?savedGpsIssue(snapshot.status):undefined;
  if(nativeLocation&&snapshot.native&&!snapshot.ended) {
    me=demoApi('walks/native-attach','POST',{id:snapshot.id,recorder:recorderId});
    draft=me.draft;
    if(!draft.paused) mountNativeGps();
  } else draft=recoverGps(snapshot);
  keepScreenOn=preferScreenOn;
  guideHint=undefined;
  followWalkCamera=true;
  chosenMode=gpsMode;
  selectedDog=draft.dog;
  last=draft.points.at(-1)||null;
  gpsFix=last;
  walkPose=mapPose(undefined,last);
}
if(hosted) window.addEventListener('storage',event=>{
  if(event.key!==localProfileKey) return;
  try {
    const profile=JSON.parse(localStorage.getItem(localProfileKey));
    const other=profile?.draft;
    if(other?.mode===gpsMode&&(!draft||localGps()&&(other.id!==draft.id||other.recorder!==draft.recorder||
      other.ended!==undefined&&draft.ended===undefined))) {
      me=profile;
      loadGpsDraft(other);
      sync();
    } else if(localGps()&&other?.id!==draft.id) {
      stopWatch();
      me=profile;
      clearActiveWalk();
      sync();
    } else if(me&&profile?.email===me.email) {
      me.rewards=profile.rewards;
      refreshDailyGoal(profile);
    }
  } catch {}
});
document.addEventListener('click',async event=>{
  const button=event.target.closest('button[data-page],button[data-action]');
  if(!button||button.disabled) return;
  if(button.dataset.page) {
    nav(button.dataset.page,{restore:Boolean(button.closest('nav,.rail-bottom,.top-actions,.brand'))});
    return;
  }
  button.disabled=true;
  try {await handlers[button.dataset.action]?.(button);}
  catch(error){notice(error.message);}
  finally{button.disabled=false;}
});
document.addEventListener('change',event=>{
  const field=event.target;
  if(field.id==='home-duration') {
    homeDuration=field.value;
    renderHomeOuting();
    $('#home-duration')?.focus({preventScroll:true});
    return;
  }
  if(field.id==='home-quiet') {
    homeQuiet=field.checked;
    renderHomeOuting();
    $('#home-quiet')?.focus({preventScroll:true});
    return;
  }
  if(field.id==='prefer-screen-on') {
    setScreenPreference(field.checked);
    return;
  }
  if(field.id==='extra-walk-dog') {
    extraWalkDogs.push(Number(field.value));
    choosingWalkDogs=false;
    render();
    $('.walk-dog-row [data-action]')?.focus();
    return;
  }
  if(field.dataset.walkCompanion) {
    const next=Number(field.value);
    extraWalkDogs=extraWalkDogs.map(dog=>dog===Number(field.dataset.walkCompanion)?next:dog);
    render();
    $('[data-walk-companion="'+next+'"]')?.focus();
    return;
  }
  if(field.id==='walk-dog') {
    const previous=me.dogs.find(dog=>dog.id===selectedDog)??me.dogs[0];
    selectedDog=Number(field.value);
    extraWalkDogs=extraWalkDogs.map(dog=>dog===selectedDog?previous.id:dog);
    if(hosted&&chosenMode===gpsMode) {
      render();
      $('#walk-dog')?.focus();
      return;
    }
    return;
  }
  if(field.id==='history-dog') historyDog=Number(field.value)||null;
  else if(field.id==='history-period') historyPeriod=field.value;
  else return;
  refreshHistory();
  document.getElementById(field.id)?.focus({preventScroll:true});
});
document.addEventListener('input',event=>{
  if(event.target.hasAttribute('data-sound-volume')) {
    setSoundsVolume(event.target.value);
    syncSounds();
    return;
  }
  if(event.target.id!=='history-query') return;
  historyQuery=event.target.value;
  $('[data-action="history-reset"]').hidden=!hasHistoryFilters();
  if(currentRecap&&!scopedHistory().some(walk=>walk.id===currentRecap.id)) closeRecap(false);
  refreshHistory(false);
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
    if(mode==='walk-title'&&hosted) {
      await editWalkDetails(data.id,{title:data.title});
      $('#dialog').close();
      $('[data-action="history-rename"]')?.focus({preventScroll:true});
      playCue('saved');
      notice('Carnet mis à jour.');
      return;
    }
    if(mode==='walk-dog-link'&&hosted) {
      me=await api('walks/'+encodeURIComponent(data.id),'PATCH',data.newDog?{newDog:data.newDog}:{dog:Number(data.dog)});
      const walk=await api('walks/'+encodeURIComponent(data.id));
      selectedDog=walk.dog;
      $('#dialog').close();
      sync();
      if(page==='dogs') renderWalkRecap(walk);
      notice('Balade associée à ton chien.');
      return;
    }
    if(mode==='friend-link') {
      const friend=friendFromLink(data.url);
      if(!friend) throw new Error('Ce lien ne contient pas de fiche WOOF valide.');
      incomingFriend=friend;
      render();
      $('.friend-incoming button')?.focus();
      return;
    }
    if(mode==='friend-note'&&hosted) {
      me=await api('friends','PATCH',{id:data.id,dogId:Number(data.dogId),note:data.note});
      $('#dialog').close();
      sync();
      notice('Note privée enregistrée.');
      return;
    }
    if(mode==='friend-meeting'&&hosted) {
      const when=Date.parse(data.when), place=data.place.trim();
      if(!Number.isFinite(when)||when<=Date.now()||!place) throw new Error('Choisis un rendez-vous à venir et indique un lieu.');
      const text='On se retrouve pour une balade ? '+date(when)+' · '+place;
      modal('Invitation à une balade','<p>'+escape(text)+'</p><div class="actions">'+
        '<button type="button" class="button primary" data-meet-share>Partager</button>'+
        '<button type="button" class="button outline" data-meet-copy>Copier l’invitation</button></div><p role="status" data-meet-status></p>');
      const share=$('[data-meet-share]'), status=$('[data-meet-status]');
      share.hidden=!canShareData({text});
      share.addEventListener('click',async()=>{
        try {await navigator.share({text});}
        catch(error) {if(error.name!=='AbortError') status.textContent='Tu peux copier l’invitation.';}
      });
      $('[data-meet-copy]').addEventListener('click',async()=>{
        try {await navigator.clipboard.writeText(text);status.textContent='Invitation copiée.';}
        catch {status.textContent=text;}
      });
      return;
    }
    if(mode==='dog-edit') {
      const {id,...fields}=data;
      me=await api('dogs/'+encodeURIComponent(id),'PATCH',fields);
      selectedDog=Number(id);
    } else if(mode==='dog') {
      const primary=me?.dogs.find(dog=>dog.id===selectedDog)??me?.dogs[0];
      me=await api('dogs','POST',data);
      const added=me.dogs.at(-1).id;
      if(page==='walk'&&hosted&&!draft&&chosenMode===gpsMode&&primary) {
        selectedDog=primary.id;
        extraWalkDogs=[...new Set([...extraWalkDogs,added])];
      } else selectedDog=added;
    } else {
      me=await api('auth/'+mode,'POST',data);
    }
    $('#dialog').close();
    sync();
    if(mode==='register') nav('dogs');
    if(mode==='dog'||mode==='dog-edit') {
      if(mode==='dog'&&hosted&&page==='walk'&&!draft&&me.dogs.length===1&&chosenMode===gpsMode) {
        $('[data-action="start"]')?.focus({preventScroll:true});
      }
      playCue('saved');
      notice('Fiche enregistrée.');
    }
  } catch(error) {form.querySelector('.form-error').textContent=error.message;}
  finally {button.disabled=false;}
});
window.addEventListener('popstate',()=>{
  if(hosted&&location.hash.startsWith('#ami=')) incomingFriend=friendFromHash(location.hash);
  const next=pageFromHash();
  if(next!==page&&location.hash!=='#content') nav(next,{updateUrl:false,restore:true});
  else if(next==='sos'&&location.hash.startsWith('#sos=')) render();
  else if(next==='community'||next==='adventures'||next==='map'||next==='dogs'||next==='walk-recap') render();
  openIncomingWalkLink();
});
window.addEventListener('beforeunload',event=>{
  if(draft&&!hosted){event.preventDefault();event.returnValue='';}
});
const directory=mountDirectory({leaflet:L,initialCity:hosted?homeCity:openingCity,
  onLocate:async()=>{
    const position=fix(await oneFix());
    if(!validPosition(position)) throw new Error('Position indisponible.');
    return {...position,name:'ta position'};
  },
  onClose:()=>openExploreSection('menu')});
const sensoryMap=mountSensoryMap({map,L,layer:sensoryLayers,modal,escape});
const outingPanel=mountOutingPanel({getCity:()=>localOutingOrigin||selectedCity,onShow:outing=>{
  if(exploreSection()==='routes') void openPublicOuting(outing.id).catch(error=>notice(error.message));
  else showOuting(outing);
},onChooseCity:()=>citySearch.open(),
  onLocate:async()=>fix(await oneFix()),onFavoritesChanged:renderHomeShortcuts,...(hosted?{
    readFavorites:()=>demoApi('saved-outings','GET'),writeFavorites:ids=>demoApi('saved-outings','PATCH',{ids}),
  }:{})});
cityDialog?.addEventListener('close',()=>queueMicrotask(()=>outingPanel.cityPickerClosed()));
if(hosted) {
  let readingFile=0;
  for(const [selector,limit,parse,preview] of [
    ['#gpx-import-file',5,parseGpx,previewGpx],['#backup-import-file',maxBackupMB,parseBackup,previewBackup],
  ]) {
    const input=$(selector);
    input.addEventListener('change',async()=>{
      const file=input.files[0];
      input.value='';
      if(!file) return;
      const currentPage=page, request=++readingFile;
      try {
        if(file.size>limit*1024*1024) throw new Error('Choisis un fichier de moins de '+limit+' Mo.');
        const content=await parse(await file.text());
        if(request===readingFile&&currentPage===page) preview(content);
      } catch(error) {
        if(request===readingFile&&currentPage===page) notice(error.message);
      }
    });
  }
}
icons();
mountLiveFriends({map,leaflet:L,layer:friendLayers,openMap:()=>openExploreSection('territories'),
  onNearbySample:noteWooferNearby,getDogName:()=>me?.dogs.find(dog=>dog.id===(draft?.dog??selectedDog))?.name??me?.dogs[0]?.name});
syncSounds();
render();
window.dispatchEvent(new Event('woof:ready'));
territories();
api('me').catch(error=>{
  if(hosted&&error.message==='Connexion requise.') return api('auth/local','POST');
  throw error;
}).then(profile=>{
  me=profile;
  if(hosted) selectedDog=profile.preferredDogId??selectedDog;
  if(hosted&&profile.draft?.mode===gpsMode) {
    loadGpsDraft(profile.draft);
    if(page==='walk') notice(draft.ended?'Balade retrouvée. Tu peux terminer sa sauvegarde.':'Balade GPS retrouvée.');
  } else if(profile.demo&&profile.draft) {
    draft=profile.draft;
    selectedDog=draft.dog;
    selectedRoute=routeCity(draft.city).id;
    last=draft.points.at(-1)||null;
    selectCity(routeCity(draft.city));
    if(last) center(last);
    drawRoute();
  }
  sync();
  if(!document.hidden&&!draft) void releaseCheck?.check();
}).catch(error=>{
  if(error.message!=='Connexion requise.') notice(error.message);
}).finally(openIncomingWalkLink);
