import {mergeAdventureActivity} from './daily-adventures.js?v=66';
import {cleanFriend,dogProfile} from './dog-friends.js?v=65';
import {parseBackupPhotos} from './backup-photos.js?v=48';
import {cleanFavorites} from './favorites.js?v=48';
import {territoryDiameters,validPosition} from './footprint.js?v=48';
import {gpsMode,simulationMode} from './gps-session.js?v=48';
import {mergeRewardLedgers} from './rewards.js?v=66';
import {cleanWalkTitle} from './walk-history.js?v=48';
import {publicOutingId} from './walk-links.js?v=48';

const format='woof-backup';
const version=1;
const identity=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const cellPattern=/^[0-9a-f]{15}$/i;
const markKinds=new Set(['conquis','renforcé','contesté']);
const isRecord=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const numericId=value=>Number.isSafeInteger(value)&&value>0;
const recordId=value=>typeof value==='string'&&/^[a-z0-9_-]{1,120}$/i.test(value);
const timestamp=value=>Number.isSafeInteger(value)&&value>=0&&value<=8_640_000_000_000_000;
const measurement=value=>Number.isFinite(value)&&value>=0&&value<=Number.MAX_SAFE_INTEGER;
const text=(value,n)=>typeof value==='string'?value.trim().slice(0,n):'';

export function createBackup(profile,savedOutings,now=Date.now()) {
  const {dogs,walks,markLog,friends,rewards,adventureActivity}=profile;
  return {format,version,exportedAt:new Date(now).toISOString(),
    profile:{dogs,walks,markLog:markLog??profile.claims??[],friends:friends??[],rewards,...(adventureActivity?.length?{adventureActivity}:{}),savedOutings:cleanFavorites(savedOutings)}};
}

function invalid(item) {
  throw new Error('Une donnée ne peut pas être lue dans cette sauvegarde · '+item+'.');
}

async function legacyDogIdentity(id,dog) {
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([id,dog])));
  const hex=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
  return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20,32);
}

async function normalizeDog(value) {
  if(!isRecord(value)||!numericId(value.id)) invalid('fiche chien');
  let fields;
  try {fields=dogProfile(value);}
  catch {invalid('fiche chien');}
  const sid=value.socialId;
  if(sid!==undefined&&(typeof sid!=='string'||!identity.test(sid))) invalid('identifiant du chien');
  return {...fields,id:value.id,socialId:sid?.toLowerCase()??await legacyDogIdentity(value.id,fields)};
}

function normalizeWalk(value,dogs) {
  if(!isRecord(value)||!recordId(value.id)||(value.dog!==null&&!dogs.has(value.dog))||
    !timestamp(value.started)||!timestamp(value.ended)||value.ended<value.started||!measurement(value.meters)||
    (value.elapsed!==undefined&&!measurement(value.elapsed))||(!Array.isArray(value.points)||value.points.length>5000)||
    (value.savedAt!==undefined&&!timestamp(value.savedAt))||
    (value.mode!==undefined&&value.mode!==gpsMode&&value.mode!==simulationMode)) invalid('promenade');
  let last=-1;
  const points=value.points.map(point=>{
    if(!validPosition(point)||!timestamp(point.t)||point.t<=last) invalid('tracé GPS');
    last=point.t;
    const {lat,lng,t}=point;
    return {lat,lng,t,gap:Boolean(point.gap),...(measurement(point.accuracy)?{accuracy:point.accuracy}:{})};
  });
  const dogIds=value.dogIds;
  if(dogIds!==undefined&&(!Array.isArray(dogIds)||dogIds.length>12||
    new Set(dogIds).size!==dogIds.length||!dogIds.every(dog=>dogs.has(dog)))) invalid('chiens de la promenade');
  const territoryPoints=value.territoryPoints;
  if(territoryPoints!==undefined&&(!Array.isArray(territoryPoints)||territoryPoints.length>500||
    !territoryPoints.every(point=>validPosition(point)&&(point.diameter===undefined||[10,50,100,150].includes(point.diameter))))) invalid('zones de la promenade');
  const city=text(value.city,24), routeName=text(value.routeName,160);
  return {id:value.id,dog:value.dog,started:value.started,ended:value.ended,meters:value.meters,
    elapsed:value.elapsed??value.ended-value.started,mode:value.mode??simulationMode,points,
    ...(dogIds?{dogIds}:{}),
    ...(territoryPoints?{territoryPoints:territoryPoints.map(({lat,lng,diameter,contested,at,publicId})=>({lat,lng,...(diameter===undefined?{}:{diameter}),...(contested===true?{contested:true}:{}),...(timestamp(at)?{at}:{}),...(recordId(publicId)?{publicId}:{})}))}:{}),
    ...(value.withWoofer===true?{withWoofer:true}:{}),
    ...(Number.isInteger(value.localOffset)&&Math.abs(value.localOffset)<=840?{localOffset:value.localOffset}:{}),
    ...(timestamp(value.editedAt)?{editedAt:value.editedAt,title:cleanWalkTitle(value.title),favorite:value.favorite===true}:{}),
    ...(measurement(value.backgroundMs)&&value.backgroundMs>0?{backgroundMs:value.backgroundMs}:{}),
    ...(value.savedAt!==undefined?{savedAt:value.savedAt}:{}),
    ...(city?{city}:{}),...(routeName?{routeName}:{}),...(publicOutingId(value.outingId)?{outingId:value.outingId}:{}),
    marks:Number.isSafeInteger(value.marks)&&value.marks>0?value.marks:0};
}

function normalizeMark(value) {
  if(!isRecord(value)||!recordId(value.id)||typeof value.cell!=='string'||!cellPattern.test(value.cell)||
    !timestamp(value.at)||!markKinds.has(value.kind)) invalid('empreinte');
  return {id:value.id,cell:value.cell.toLowerCase(),at:value.at,kind:value.kind,
    ...(validPosition(value)?{lat:value.lat,lng:value.lng}:{}),
    ...(Object.values(territoryDiameters).includes(value.diameter)?{diameter:value.diameter}:{})};
}

function normalizeFriend(value,dogs) {
  const friend=isRecord(value)?cleanFriend(value.friend):undefined;
  if(!friend||!dogs.has(value.dogId)) invalid('fiche du carnet d’amis');
  return {dogId:value.dogId,friend,...(timestamp(value.notedAt)?{note:text(value.note,240),notedAt:value.notedAt}:{})};
}

export async function parseBackup(value) {
  let payload;
  try {payload=JSON.parse(value.replace(/^\uFEFF/,''));}
  catch {throw new Error('Choisis un fichier JSON exporté par WOOF.');}
  let data;
  if(payload?.format===format&&[version,2].includes(payload.version)) data=payload.profile;
  else if(payload?.format===undefined&&payload?.demo===true) data=payload;
  if(!isRecord(data)||!Array.isArray(data.dogs)||!Array.isArray(data.walks)||data.dogs.length>12) {
    throw new Error('Ce fichier ne correspond pas à une sauvegarde WOOF prise en charge.');
  }
  const normalized=await Promise.all(data.dogs.map(normalizeDog));
  const dogs=new Set(normalized.map(dog=>dog.id));
  if(dogs.size!==normalized.length||new Set(normalized.map(dog=>dog.socialId)).size!==normalized.length) invalid('identifiants des chiens');
  const friends=data.friends??[], marks=data.markLog??data.claims??[];
  if(!Array.isArray(friends)||!Array.isArray(marks)) invalid('carnet');
  const walks=data.walks.map(walk=>normalizeWalk(walk,dogs));
  if(new Set(walks.map(walk=>walk.id)).size!==walks.length) invalid('identifiants des promenades');
  const profile={
    dogs:normalized,walks,friends:friends.map(friend=>normalizeFriend(friend,dogs)),
    markLog:marks.map(normalizeMark),rewards:mergeRewardLedgers(undefined,data.rewards),savedOutings:cleanFavorites(data.savedOutings),
  };
  const adventureActivity=mergeAdventureActivity([],data.adventureActivity);
  if(adventureActivity.length) profile.adventureActivity=adventureActivity;
  if(payload.format===format&&payload.version===2) profile.photos=await parseBackupPhotos(payload.photos,profile);
  return profile;
}

export function mergeBackup(current,backup,savedOutings) {
  const dogs=[...current.dogs], walks=[...current.walks], friends=[...(current.friends??[])], markLog=[...(current.markLog??[])];
  const identities=new Map(dogs.filter(dog=>dog.socialId).map(dog=>[dog.socialId,dog.id]));
  const remap=new Map();
  let nextId=Math.max(0,...dogs.map(dog=>dog.id))+1;
  for(const dog of backup.dogs) {
    let id=identities.get(dog.socialId);
    if(id===undefined) {
      id=nextId++;
      dogs.push({...dog,id});
      identities.set(dog.socialId,id);
    }
    remap.set(dog.id,id);
  }
  if(dogs.length>12) throw new Error('Ce carnet peut conserver jusqu’à 12 chiens. La restauration dépasserait cette limite.');
  const walkIndices=new Map(walks.map((walk,index)=>[walk.id,index]));
  let walkEdits=0;
  for(const walk of backup.walks) {
    if(current.draft?.id===walk.id) continue;
    const dog=walk.dog===null?null:remap.get(walk.dog);
    const index=walkIndices.get(walk.id);
    if(index===undefined) {
      walkIndices.set(walk.id,walks.length);
      walks.push({...walk,dog,...(walk.dogIds?{dogIds:walk.dogIds.map(id=>remap.get(id))}:{})});
    } else {
      const local=walks[index];
      const associated=local.dog===null&&dog!==null;
      if((!associated&&local.dog!==dog)||local.started!==walk.started) continue;
      const newer=walk.editedAt>(local.editedAt??0);
      if(!associated&&!newer) continue;
      walks[index]={...local,dog,...(newer?{title:walk.title,favorite:walk.favorite,editedAt:walk.editedAt}:{})};
      walkEdits++;
    }
  }
  walks.sort((a,b)=>(b.savedAt??b.ended)-(a.savedAt??a.ended));
  const friendKey=({dogId,friend})=>dogId+'|'+friend.id;
  const usedFriends=new Map(friends.map((friend,index)=>[friendKey(friend),index]));
  for(const record of backup.friends) {
    const next={...record,dogId:remap.get(record.dogId)};
    const key=friendKey(next);
    if(identities.has(next.friend.id)) continue;
    if(usedFriends.has(key)) {
      const index=usedFriends.get(key);
      if(next.notedAt>(friends[index].notedAt??0)) friends[index]={...friends[index],note:next.note,notedAt:next.notedAt};
      continue;
    }
    usedFriends.set(key,friends.length);
    friends.push(next);
  }
  const marks=new Set(markLog.map(mark=>mark.id));
  for(const mark of backup.markLog) {
    if(!marks.has(mark.id)) {marks.add(mark.id);markLog.push(mark);}
  }
  const favorites=cleanFavorites([...savedOutings,...backup.savedOutings]);
  const adventureActivity=mergeAdventureActivity(current.adventureActivity,backup.adventureActivity);
  return {
    profile:{...current,dogs,walks,friends,markLog,...(adventureActivity.length?{adventureActivity}:{}),savedOutings:favorites,rewards:mergeRewardLedgers(current.rewards,backup.rewards)},
    dogIds:Object.fromEntries(remap),
    counts:{dogs:dogs.length-current.dogs.length,walks:walks.length-current.walks.length,walkEdits,
      friends:friends.length-(current.friends?.length??0),favorites:favorites.length-savedOutings.length},
  };
}
