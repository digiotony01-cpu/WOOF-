const id=/^[a-f0-9]{32}$/;
const secret=/^[a-f0-9]{64}$/;
const hex=bytes=>Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
const unhex=value=>Uint8Array.from(value.match(/../g),byte=>Number.parseInt(byte,16));
const encode=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const decode=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),letter=>letter.charCodeAt(0));
const importKey=value=>crypto.subtle.importKey('raw',unhex(value),'AES-GCM',false,['encrypt','decrypt']);

export function newLiveKey() {
  return hex(crypto.getRandomValues(new Uint8Array(32)));
}

export function liveInvite(hash) {
  const [session,invite,key,...rest]=hash.startsWith('#direct=')?hash.slice(8).split('.'):[];
  if(rest.length||!id.test(session)||!secret.test(invite)||!secret.test(key)) return;
  return {id:session,invite,key};
}

export function livePoint(value) {
  if(!Number.isFinite(value?.lat)||Math.abs(value.lat)>90||!Number.isFinite(value?.lng)||Math.abs(value.lng)>180||
    typeof value.precise!=='boolean'||typeof value.name!=='string'||value.name.length>40) return;
  return value;
}

export function pointToShare(coords,precise,name) {
  if(!Number.isFinite(coords?.accuracy)||coords.accuracy<0||coords.accuracy>(precise?75:850)||
    !Number.isFinite(coords.latitude)||!Number.isFinite(coords.longitude)) return;
  const digits=precise?5:2;
  return livePoint({lat:Number(coords.latitude.toFixed(digits)),lng:Number(coords.longitude.toFixed(digits)),precise,name});
}

export async function encryptLive(point,value,session) {
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const plain=new TextEncoder().encode(JSON.stringify(point));
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(session)},await importKey(value),plain));
  const boxed=new Uint8Array(12+encrypted.length);
  boxed.set(iv);
  boxed.set(encrypted,12);
  return encode(boxed);
}

export async function decryptLive(box,value,session) {
  if(typeof box!=='string'||box.length>640||!secret.test(value)) return;
  try {
    const bytes=decode(box);
    const plain=await crypto.subtle.decrypt({
      name:'AES-GCM',iv:bytes.slice(0,12),additionalData:new TextEncoder().encode(session),
    },await importKey(value),bytes.slice(12));
    return livePoint(JSON.parse(new TextDecoder().decode(plain)));
  } catch {}
}
