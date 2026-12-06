import {inspectPhoto} from './photo-store.js?v=47';

export const maxBackupMB=64;
const maxPhotoBytes=36*1024*1024;
const maxPhotoCount=500;
const jpeg='image/jpeg';
const photoId=/^[a-z0-9:_-]{1,96}$/i;

function checkBudget(count,bytes) {
  if(count>maxPhotoCount||bytes>maxPhotoBytes) {
    throw new Error('La sauvegarde dépasse 500 photos ou 36 Mo d’images. Tu peux télécharger le carnet seul.');
  }
}

function references({dogs,walks}) {
  return {dogs:new Set(dogs.map(dog=>dog.id)),walks:new Map(walks.map(walk=>[walk.id,walk]))};
}

function linkedTo({dogId,walkId},refs) {
  if(walkId===null) return refs.dogs.has(dogId);
  return refs.walks.get(walkId)?.dog===dogId&&(dogId===null||refs.dogs.has(dogId));
}

function encode(bytes) {
  if(bytes.toBase64) return bytes.toBase64();
  let binary='';
  for(let offset=0;offset<bytes.length;offset+=8192) {
    binary+=String.fromCharCode(...bytes.subarray(offset,offset+8192));
  }
  return btoa(binary);
}

export async function includeBackupPhotos(backup,photos) {
  const refs=references(backup.profile);
  const included=photos.map(photo=>{
    const walk=photo.dogId===null&&photo.walkId!==null&&refs.walks.get(photo.walkId);
    return walk?{...photo,dogId:walk.dog}:photo;
  }).filter(photo=>linkedTo(photo,refs));
  checkBudget(included.length,included.reduce((total,photo)=>total+photo.blob.size,0));
  const items=[];
  for(const {id,dogId,walkId,createdAt,blob} of included) {
    items.push({id,dogId,walkId,createdAt,data:encode(new Uint8Array(await blob.arrayBuffer()))});
  }
  return {...backup,version:2,photos:items};
}

export async function parseBackupPhotos(items,profile) {
  const invalid=()=>new Error('Une photo de cette sauvegarde est illisible ou n’est pas rattachée au carnet.');
  if(!Array.isArray(items)) throw invalid();
  checkBudget(items.length,0);
  const refs=references(profile), ids=new Set(), photos=[];
  let bytes=0;
  for(const item of items) {
    if(!item||typeof item.id!=='string'||!photoId.test(item.id)||ids.has(item.id)||!linkedTo(item,refs)||
        !Number.isSafeInteger(item.createdAt)||item.createdAt<0||item.createdAt>8_640_000_000_000_000||
        typeof item.data!=='string'||item.data.length%4!==0||/[^A-Za-z0-9+/=]/.test(item.data)) throw invalid();
    const {id,dogId,walkId,createdAt,data}=item;
    const padding=data.endsWith('==')?2:data.endsWith('=')?1:0;
    bytes+=data.length/4*3-padding;
    checkBudget(items.length,bytes);
    if(data.length>20*1024*1024) throw invalid();
    try {
      const buffer=Uint8Array.fromBase64?.(data,{lastChunkHandling:'strict'})??Uint8Array.from(atob(data),char=>char.charCodeAt(0));
      const blob=new Blob([buffer],{type:jpeg});
      const {type,width,height}=await inspectPhoto(blob);
      if(type!==jpeg||Math.max(width,height)>1600) throw invalid();
      photos.push({id,dogId,walkId,createdAt,blob,type,width,height,bytes:blob.size});
      ids.add(id);
    } catch {throw invalid();}
  }
  return photos;
}

export function matchBackupPhotos(backup,profile,dogIds) {
  const target=references(profile), origin=references(backup);
  const matching=[];
  for(const photo of backup.photos??[]) {
    const dogId=photo.dogId===null?target.walks.get(photo.walkId)?.dog:dogIds[photo.dogId];
    const linked={...photo,dogId};
    if(!linkedTo(linked,target)) continue;
    if(photo.walkId!==null&&origin.walks.get(photo.walkId).started!==target.walks.get(photo.walkId).started) continue;
    matching.push(linked);
  }
  return matching;
}
