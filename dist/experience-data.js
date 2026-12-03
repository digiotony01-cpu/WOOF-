import {findOutings} from './outings.js?v=37';
import {publicWoofBase} from './native-location.js?v=37';

const stateKey='woof-experiences-v1';
const apiPrefix='/api/experiences/v1';
const token=/^[a-f0-9]{64}$/;
const session=/^[a-f0-9]{32}$/;
let state;

export const chapters={
  pause:{title:'Une pause qui fait du bien',first:'Trouve un endroit public où vous pouvez faire une pause tranquille.',second:'Dans ton quartier, trouve un endroit où ton chien peut prendre son temps pour renifler.'},
  flair:{title:'Les petites trouvailles',first:'Observe ce qui attire ton chien sur une allée que vous connaissez.',second:'Choisis une allée autorisée et remarque un détail que tu n’avais jamais regardé.'},
  horizon:{title:'Deux nouveaux horizons',first:'Découvre un nouveau détail le long d’une balade habituelle.',second:'Prends un repère public différent de ton parcours habituel et observe l’ambiance.'},
};

export const stamps={
  hero:{title:'Première balade en héros',icon:'paw-print',tone:'amber'},
  park:{title:'Premier parc exploré',icon:'trees',tone:'pine'},
  friend:{title:'Première rencontre racontée',icon:'users-round',tone:'blue'},
  train:{title:'Premier trajet en train',icon:'route',tone:'blue'},
  calm:{title:'Premier tour tranquille',icon:'moon',tone:'pine'},
  city:{title:'Premier quartier découvert',icon:'compass',tone:'amber'},
};

export const heroModes={
  sniff:{title:'Les pistes de la truffe',prompt:'Observe ce qui retient ton chien une fois sur une allée autorisée.'},
  calm:{title:'Une parenthèse calme',prompt:'Repère une allée où vous pouvez garder de l’espace et avancer tranquillement.'},
  explore:{title:'L’exploration du coin',prompt:'À une bifurcation autorisée, observe s’il veut continuer à explorer ou ralentir.'},
};

export const sensations={calm:'Plutôt calme',busy:'Plutôt animé',shade:'Ombre agréable',sun:'Très exposé au soleil',water:'Fontaine en service',dry:'Fontaine indisponible',wide:'Passages larges',narrow:'Passages étroits'};
export const slots={morning:'matin',afternoon:'après-midi',evening:'soir'};
const slotAt=date=>date.getHours()<12?'morning':date.getHours()<18?'afternoon':'evening';

export function experiencesState() {
  if(state) return state;
  let saved;
  try {saved=JSON.parse(localStorage.getItem(stateKey));} catch {}
  state={hero:saved?.hero,memories:Array.isArray(saved?.memories)?saved.memories:[],
    history:Array.isArray(saved?.history)?saved.history:[],relays:Array.isArray(saved?.relays)?saved.relays:[],device:saved?.device};
  return state;
}

export function saveExperience() {
  try {localStorage.setItem(stateKey,JSON.stringify(experiencesState()));return true;} catch {return false;}
}

export function clearExperiences() {
  state=undefined;
  try {localStorage.removeItem(stateKey);} catch {}
}

export function around(center,radiusKm=18) {
  return findOutings('dog',{center,radiusKm});
}

export function chooseHero(center,mode) {
  const places=around(center);
  return (mode==='calm'?places.filter(place=>place.tags.includes('quiet'))[0]:undefined)??places[0];
}

export function repeatHero(history,hero) {
  if(!hero.place.id) return [];
  return history.filter(walk=>walk.dog.id===hero.dog.id&&walk.place.id===hero.place.id&&walk.mood==='yes'&&slots[walk.slot]&&walk.branch===hero.branch);
}

export function completeHero(data,mood,now=new Date()) {
  if(!data.hero?.branch||!['yes','mixed','no'].includes(mood)) return;
  const entry={...data.hero,mood,date:now.getTime(),slot:slotAt(now)};
  data.history=[entry,...data.history].slice(0,100);
  data.hero=undefined;
  addStamp(data,{type:'hero',dog:entry.dog,note:'A choisi la suite de sa balade.',date:entry.date});
  return entry;
}

export function addStamp(data,{type,dog,note,date=Date.now()}) {
  if(!Object.hasOwn(stamps,type)||!dog?.id||!dog.name||data.memories.some(item=>item.type===type&&item.dog.id===dog.id)) return;
  const stamp={type,dog,note:String(note??'').trim().slice(0,120),date};
  data.memories=[stamp,...data.memories].slice(0,100);
  return stamp;
}

export function randomSecret() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
}

export function relayFromHash(hash) {
  if(!hash.startsWith('#relais=')) return;
  const [id,invite,key,...rest]=hash.slice(8).split('.');
  if(session.test(id)&&token.test(invite)&&token.test(key)&&!rest.length) return {id,invite,key};
}

export function relayLink(relay) {
  const url=new URL('/',publicWoofBase());
  url.hash='relais='+[relay.id,relay.invite,relay.key].join('.');
  return url.href;
}

const base64=bytes=>btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join('')).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const bytes=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),char=>char.charCodeAt(0));
const keyFor=key=>crypto.subtle.importKey('raw',Uint8Array.from(key.match(/../g),byte=>parseInt(byte,16)),'AES-GCM',false,['encrypt','decrypt']);
const branchContext=part=>new TextEncoder().encode('woof-relay-v1:'+part);

export async function sealRelay(part,fragment,key) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const plaintext=new TextEncoder().encode(JSON.stringify(fragment));
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:branchContext(part)},await keyFor(key),plaintext));
  const payload=new Uint8Array(12+encrypted.length);
  payload.set(iv);
  payload.set(encrypted,12);
  return base64(payload);
}

export async function openRelayPart(part,box,key) {
  const data=bytes(box);
  const opened=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12),additionalData:branchContext(part)},await keyFor(key),data.slice(12));
  const entry=JSON.parse(new TextDecoder().decode(opened));
  if(typeof entry?.name!=='string'||entry.name.length>40||typeof entry.note!=='string'||entry.note.length>120||
    (entry.photo&&(!/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(entry.photo)||entry.photo.length>30_000))) throw new Error('Chapitre illisible.');
  return entry;
}

export async function experienceRequest(path,{method='GET',credential,body}={}) {
  const headers={};
  if(credential) headers.Authorization='Bearer '+credential;
  if(body) headers['Content-Type']='application/json';
  const response=await fetch(new URL(apiPrefix+path,publicWoofBase()),{method,headers,body:body&&JSON.stringify(body),
    credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout?.(12_000)});
  const data=await response.json().catch(()=>({}));
  if(!response.ok) {
    const error=new Error(data.error||'Le service est momentanément indisponible.');
    error.status=response.status;
    throw error;
  }
  return data;
}
