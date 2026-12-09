import {findCities} from './places.js?v=62';
import {playCue} from './feedback.js?v=48';

const dataUrl = 'data/lieux-utiles-france.json?v=48';
const landmarks = {
  shelter: {label:'Refuge', icon:'heart-handshake'},
  pound: {label:'Fourrière', icon:'shield'},
  vet: {label:'Vétérinaire', icon:'plus'},
  shop: {label:'Animalerie', icon:'paw-print'},
  grooming: {label:'Toilettage', icon:'sparkles'},
};
const filters = [
  ['shelter','Refuges et fourrières',['shelter','pound']],
  ['vet','Vétérinaires',['vet']],
  ['shop','Animaleries',['shop']],
  ['grooming','Toilettage',['grooming']],
  ['all','Tout afficher',Object.keys(landmarks)],
];
const pageSize = 12;
const mapLimit = 24;
const collate = new Intl.Collator('fr', {sensitivity:'base'});
const number = new Intl.NumberFormat('fr', {maximumFractionDigits:1});

function distanceBetween(origin, place) {
  const rad = Math.PI / 180;
  const lat = (place.lat - origin.lat) * rad;
  const lng = (place.lng - origin.lng) * rad;
  const value = Math.sin(lat/2)**2 + Math.cos(origin.lat*rad)*Math.cos(place.lat*rad)*Math.sin(lng/2)**2;
  return 12_742 * Math.asin(Math.sqrt(Math.min(1,value)));
}

export function nearbyPlaces(places, origin, kinds, radius) {
  if (!Number.isFinite(origin?.lat) || !Number.isFinite(origin?.lng)) return [];
  const selected = new Set(kinds);
  return places.filter(place => selected.has(place.kind) && Math.abs(place.lat - origin.lat) <= radius/110)
    .map(place => ({place, km:distanceBetween(origin,place)}))
    .filter(item => item.km <= radius)
    .sort((a,b) => a.km-b.km || collate.compare(a.place.name,b.place.name));
}

function dom(tag, text = '', className = '') {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function glyph(kind) {
  const img = dom('img');
  img.src = 'icons/' + landmarks[kind].icon + '.svg';
  img.alt = '';
  img.setAttribute('aria-hidden', 'true');
  return img;
}

function link(label, href, className) {
  const node = dom('a', label, className);
  node.href = href;
  if (!href.startsWith('tel:')) {
    node.target = '_blank';
    node.rel = 'noopener noreferrer';
  }
  return node;
}

function directions(place) {
  const url = new URL('https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  url.searchParams.set('destination',place.lat+','+place.lng);
  return link('Itinéraire', url.href, 'button outline');
}

export function placeWebsite(place) {
  if(place.site) {
    try {
      const url=new URL(place.site);
      if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password) {
        const label=place.siteKind==='store'?'Site du magasin':place.siteKind==='brand'?'Site de l’enseigne':'Site web';
        return {href:url.href,label};
      }
    } catch {}
  }
  const search=new URL('https://www.google.com/search');
  const location=[place.address,place.town].filter(Boolean).join(' ') || place.lat+','+place.lng;
  search.searchParams.set('q',place.name+' '+location+' site officiel');
  return {href:search.href,label:'Rechercher le site'};
}

function contact(place) {
  const actions = dom('div','','directory-actions');
  const website=placeWebsite(place);
  actions.append(link(website.label,website.href,'button outline'));
  const search=new URL('https://www.google.com/maps/search/');
  search.searchParams.set('api','1');
  search.searchParams.set('query',[place.name,place.address,place.town].filter(Boolean).join(' '));
  actions.append(link('Fiche Google Maps',search.href,'button outline'));
  if (place.phone && /^\+?\d{6,15}$/.test(place.phone)) {
    actions.append(link('Appeler', 'tel:'+place.phone, 'button outline'));
  }
  return actions;
}

function detail(place) {
  const body = dom('div','','directory-popup');
  body.append(dom('span',landmarks[place.kind].label,'directory-popup-type'),dom('strong',place.name));
  const address = [place.address,place.town].filter(Boolean).join(', ');
  if (address) body.append(dom('span',address));
  if (place.approximate) {
    body.append(dom('span','Position indicative · vérifie l’adresse avant de partir.'));
  } else {
    body.append(dom('span','Coordonnées · '+place.lat.toFixed(5)+', '+place.lng.toFixed(5),'directory-coordinate'));
  }
  if (place.phone && /^\+?\d{6,15}$/.test(place.phone)) {
    const display = /^0\d{9}$/.test(place.phone) ? place.phone.match(/\d{2}/g).join(' ') : place.phone;
    body.append(dom('span','Téléphone · '+display));
  }
  const actions=contact(place);
  if (!place.approximate) {
    const panorama=new URL('https://www.google.com/maps/@');
    panorama.search=new URLSearchParams({api:'1',map_action:'pano',viewpoint:place.lat+','+place.lng});
    actions.append(link('Street View',panorama.href,'button outline'));
  }
  body.append(actions);
  if (!place.approximate) body.append(dom('small','Street View selon la couverture de Google Maps.'));
  const source = place.osm && /^(node|way|relation)\/\d+$/.test(place.osm)
    ? link('Voir la fiche OpenStreetMap','https://www.openstreetmap.org/'+place.osm,'directory-source-link')
    : link('Source et licence','https://missionmuseaux.fr/aide/sources-des-donnees','directory-source-link');
  body.append(source);
  return body;
}

function textDistance(km) {
  return km < 1 ? Math.max(10,Math.round(km*1000/10)*10)+' m' : number.format(km)+' km';
}

export function mountDirectory({map, leaflet, initialCity, listOnly=false, onClose}) {
  const panel = document.querySelector('#directory-panel');
  const results = document.querySelector('#directory-results');
  const trigger = document.querySelector('#directory-open');
  const status = panel.querySelector('.directory-status');
  const radius = panel.querySelector('#directory-radius');
  const list = results.querySelector('.directory-list');
  const more = results.querySelector('[data-directory-more]');
  const filterGroup = panel.querySelector('.directory-filters');
  const retry = panel.querySelector('[data-directory-retry]');
  const attribution = results.querySelector('.directory-source');
  const layer = leaflet.layerGroup().addTo(map);
  const markers = new Map();
  let origin = listOnly?null:initialCity, current = 'shelter';
  let index, load, records = [], visible = pageSize, revision = 0;

  const categories=dom('select');
  categories.id='directory-category';
  const label=dom('label','Type de lieu');
  label.htmlFor=categories.id;
  for(const [id,title] of filters) {
    const option=dom('option',title);
    option.value=id;
    categories.append(option);
  }
  categories.value=current;
  filterGroup.append(label,categories);
  categories.addEventListener('change',()=>{
    current=categories.value;
    playCue('select');
    render(true);
  });
  const townForm=panel.querySelector('.directory-town-form');
  const town=townForm.querySelector('input');
  const townResults=panel.querySelector('.directory-town-results');
  let townRequest;
  function setOrigin(next) {
    townResults.hidden=true;
    origin=next;
    town.value=next.name;
    return render(true);
  }
  townForm.addEventListener('submit',async event=>{
    event.preventDefault();
    townRequest?.abort();
    const request=townRequest=new AbortController();
    townResults.hidden=true;
    townResults.replaceChildren();
    status.textContent='Recherche de la commune…';
    try {
      let unavailable=false;
      const cities=await findCities(town.value,{signal:request.signal,onUnavailable:()=>{unavailable=true;}});
      if(request!==townRequest) return;
      if(cities.length===1) {await setOrigin(cities[0]);return;}
      status.textContent=cities.length?'Choisis la commune.':unavailable?'Recherche de communes indisponible.':'Aucune commune trouvée.';
      townResults.hidden=!cities.length;
      for(const city of cities) {
        const row=dom('li');
        const button=dom('button',city.name+(city.label?' · '+city.label:''),'button outline');
        button.type='button';
        button.addEventListener('click',()=>setOrigin(city));
        row.append(button);
        townResults.append(row);
      }
    } catch(error) {
      if(!request.signal.aborted) status.textContent=error.message;
    }
  });

  function mark(place) {
    const existing = markers.get(place.id);
    if (existing) return existing;
    const kind = landmarks[place.kind];
    const icon = leaflet.divIcon({
      className:'directory-marker directory-marker--'+place.kind+(place.approximate?' directory-marker--approximate':''),
      html:glyph(place.kind),iconSize:[32,32],iconAnchor:[16,16],popupAnchor:[0,-15],
    });
    const marker = leaflet.marker([place.lat,place.lng], {icon,title:place.name,alt:kind.label+' · '+place.name,riseOnHover:true})
      .addTo(layer).bindPopup(detail(place),{maxWidth:280});
    marker.getElement()?.setAttribute('aria-label',kind.label+' · '+place.name);
    markers.set(place.id,marker);
    return marker;
  }

  function revealPlace(place) {
    map.invalidateSize({pan:false});
    map.setView([place.lat,place.lng],16,{animate:false});
    const marker = mark(place);
    marker.openPopup();
    map.getContainer().scrollIntoView({block:'nearest',behavior:'instant'});
    marker.getElement()?.focus({preventScroll:true});
  }

  function result({place,km}) {
    const row = dom('li','','directory-row directory-item--'+place.kind);
    const symbol = dom('span','','directory-icon');
    symbol.append(glyph(place.kind));
    const heading = dom('div','','directory-place');
    const info = [landmarks[place.kind].label,place.town,textDistance(km),place.approximate?'Position indicative':''].filter(Boolean).join(' · ');
    heading.append(dom('h4',place.name),dom('p',info));
    const view = dom('button','Voir sur la carte','button outline');
    view.type = 'button';
    view.setAttribute('aria-label','Voir sur la carte : '+place.name);
    view.addEventListener('click', () => revealPlace(place));
    const actions = contact(place);
    if(!listOnly) actions.prepend(view);
    row.append(symbol,heading,actions);
    return row;
  }

  function appendResults(from = 0) {
    for (const row of records.slice(from,visible)) list.append(result(row));
    more.hidden = records.length <= visible;
  }

  function alignMap() {
    map.invalidateSize({pan:false});
    const points = records.slice(0,pageSize).map(({place}) => [place.lat,place.lng]);
    if (!points.length) return;
    map.fitBounds([[origin.lat,origin.lng],...points], {maxZoom:15,padding:[25,25],animate:false});
  }

  async function loadDirectory() {
    if (index) return index;
    load ??= fetch(dataUrl).then(response => {
      if (!response.ok) throw new Error('Annuaire indisponible');
      return response.json();
    }).then(data => {
      if (!Array.isArray(data.places) || !data.places.length) throw new Error('Annuaire vide');
      index = data;
      return index;
    }).finally(() => { load = undefined; });
    return load;
  }

  async function render(fit = false) {
    if (panel.hidden) return;
    const request = ++revision;
    retry.hidden = true;
    more.hidden = true;
    attribution.hidden = true;
    list.replaceChildren();
    layer.clearLayers();
    markers.clear();
    records = [];
    visible = pageSize;
    if(!origin) {status.textContent='Saisis une commune ou un code postal pour afficher les résultats.';return;}
    if (!index) status.textContent = 'Chargement des lieux utiles…';
    let snapshot;
    try { snapshot = await loadDirectory(); }
    catch {
      if (request !== revision) return;
      status.textContent = 'L’annuaire est momentanément indisponible.';
      retry.hidden = false;
      return;
    }
    if (request !== revision) return;
    const kinds = filters.find(([id]) => id===current)[2];
    const scope = 'de '+origin.name;
    const candidates = snapshot.places.filter(place=>!place.approximate);
    records = nearbyPlaces(candidates,origin,kinds,Number(radius.value));
    const label = records.length===1?'1 lieu en France':number.format(records.length)+' lieux en France';
    status.textContent = records.length
      ? label+' dans un rayon de '+radius.value+' km autour '+scope+' · à vol d’oiseau'
      : 'Aucun lieu pour ce filtre à '+radius.value+' km autour '+scope+'. Élargis le rayon ou change de catégorie.';
    attribution.hidden = false;
    results.querySelector('.directory-attribution-date').textContent = snapshot.dateLabel;
    if(!listOnly) for (const {place} of records.slice(0,mapLimit)) mark(place);
    appendResults();
    if (fit&&!listOnly) alignMap();
  }

  function open(category) {
    if(category&&filters.some(([id])=>id===category)) current=categories.value=category;
    panel.hidden = results.hidden = false;
    trigger.setAttribute('aria-expanded','true');
    render(true);
    panel.scrollIntoView({block:'nearest',behavior:'instant'});
    panel.querySelector('#directory-title').focus({preventScroll:true});
  }

  function close() {
    revision++;
    townRequest?.abort();
    panel.hidden = results.hidden = true;
    trigger.setAttribute('aria-expanded','false');
    layer.clearLayers();
    markers.clear();
  }

  panel.querySelector('[data-directory-close]').addEventListener('click', () => {
    close();
    if(onClose) onClose();
    else trigger.focus({preventScroll:true});
  });
  more.addEventListener('click', () => {
    const previous = visible;
    visible += pageSize;
    appendResults(previous);
    list.children[previous]?.querySelector('button')?.focus();
  });
  radius.addEventListener('change', () => render(true));
  retry.addEventListener('click', () => render(true));

  return {
    open,close,
    toggle() { if (panel.hidden) open(); else close(); },
    setCity(next) {
      if(listOnly&&panel.hidden) return;
      townRequest?.abort();
      return setOrigin(next);
    },
  };
}
