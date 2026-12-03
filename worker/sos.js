import {body,cors,digest,originAllowed,response,secret,sessionId,token} from './live.js';

const sosPrefix='/api/sos/v1/';
const sosDay=86_400_000;
const sosRadiusKm=10;
const sosLatitudeMargin=0.1;
const sosEncoder=new TextEncoder();
const sosPushHosts=new Set(['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com']);
const sosUnavailable=()=>response({error:'Cette alerte est terminée ou indisponible.'},404);

function sosPosition(value) {
  const {lat,lng}=value??{};
  if(!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) return null;
  return {lat:Math.round(lat*100)/100,lng:Math.round(lng*100)/100};
}
function sosNear(a,b) {
  const radians=Math.PI/180;
  const haversine=Math.sin((a.lat-b.lat)*radians/2)**2+
    Math.cos(a.lat*radians)*Math.cos(b.lat*radians)*Math.sin((a.lng-b.lng)*radians/2)**2;
  return haversine<=Math.sin(sosRadiusKm/(2*6371))**2;
}
function sosEndpoint(value) {
  if(typeof value!=='string'||value.length>2048) return null;
  try {
    const url=new URL(value);
    if(url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.search||!sosPushHosts.has(url.hostname)) return null;
    const validPath={
      'fcm.googleapis.com':/^\/fcm\/send\/[A-Za-z0-9_:-]+$/,
      'updates.push.services.mozilla.com':/^\/wpush\/v[12]\/[A-Za-z0-9_-]+$/,
      'web.push.apple.com':/^\/[A-Za-z0-9_/-]+$/,
    };
    return validPath[url.hostname].test(url.pathname)?url:null;
  } catch {return null;}
}
function sosText(value,max) {
  return typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,max):'';
}
function sosCard(data) {
  const name=sosText(data.name,80), place=sosText(data.place,120);
  if(!name||!place) return null;
  const photo=typeof data.photo==='string'&&data.photo.length<=44_000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(data.photo)?data.photo:'';
  return {name,place,breed:sosText(data.breed,100),description:sosText(data.description,600),contact:sosText(data.contact,120),photo};
}

function sosBase64(bytes) {
  return btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
const sosDecode=value=>Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
let sosSigningKey;
async function sosLoadKey(db) {
  let stored=await db.prepare('SELECT private_jwk FROM woof_sos_signing_key WHERE id=1').first();
  if(!stored) {
    const {privateKey}=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
    const jwk=await crypto.subtle.exportKey('jwk',privateKey);
    await db.prepare('INSERT OR IGNORE INTO woof_sos_signing_key (id,private_jwk) VALUES (1,?)').bind(JSON.stringify(jwk)).run();
    stored=await db.prepare('SELECT private_jwk FROM woof_sos_signing_key WHERE id=1').first();
  }
  return JSON.parse(stored.private_jwk);
}
async function sosVapid(env) {
  const jwk=sosSigningKey??=await sosLoadKey(env.DB);
  const raw=new Uint8Array(65);
  raw[0]=4;
  raw.set(sosDecode(jwk.x),1);
  raw.set(sosDecode(jwk.y),33);
  return {publicKey:sosBase64(raw),networkSalt:jwk.d,key:await crypto.subtle.importKey('jwk',jwk,{name:'ECDSA',namedCurve:'P-256'},false,['sign'])};
}
function sosJoin(...parts) {
  const output=new Uint8Array(parts.reduce((size,part)=>size+part.byteLength,0));
  let offset=0;
  for(const part of parts) {
    const bytes=new Uint8Array(part);
    output.set(bytes,offset);
    offset+=bytes.length;
  }
  return output;
}
async function sosHkdf(key,salt,info,size) {
  const material=await crypto.subtle.importKey('raw',key,'HKDF',false,['deriveBits']);
  return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},material,size*8);
}
async function sosEncryptPush(receiver,alert) {
  const publicKey=sosDecode(receiver.public_key), auth=sosDecode(receiver.auth_secret);
  const target=await crypto.subtle.importKey('raw',publicKey,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const sender=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const senderKey=await crypto.subtle.exportKey('raw',sender.publicKey);
  const shared=await crypto.subtle.deriveBits({name:'ECDH',public:target},sender.privateKey,256);
  const input=await sosHkdf(shared,auth,sosJoin(sosEncoder.encode('WebPush: info\0'),publicKey,senderKey),32);
  const salt=crypto.getRandomValues(new Uint8Array(16));
  const contentKey=await sosHkdf(input,salt,sosEncoder.encode('Content-Encoding: aes128gcm\0'),16);
  const nonce=await sosHkdf(input,salt,sosEncoder.encode('Content-Encoding: nonce\0'),12);
  const key=await crypto.subtle.importKey('raw',contentKey,'AES-GCM',false,['encrypt']);
  const plain=sosJoin(sosEncoder.encode(JSON.stringify(alert)),Uint8Array.of(2));
  const ciphertext=await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,plain);
  return sosJoin(salt,Uint8Array.of(0,0,16,0,65),senderKey,ciphertext);
}
async function sosSendPush(receiver,alert,vapid,origin,now,authorizations) {
  const url=sosEndpoint(receiver.endpoint);
  if(!url) return false;
  try {
    if(!authorizations.has(url.origin)) authorizations.set(url.origin,(async()=>{
      const header=sosBase64(sosEncoder.encode(JSON.stringify({typ:'JWT',alg:'ES256'})));
      const claims=sosBase64(sosEncoder.encode(JSON.stringify({aud:url.origin,sub:origin,exp:Math.floor(now/1000)+3600})));
      const unsigned=header+'.'+claims;
      const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},vapid.key,sosEncoder.encode(unsigned));
      return 'vapid t='+unsigned+'.'+sosBase64(signature)+', k='+vapid.publicKey;
    })());
    const authorization=await authorizations.get(url.origin);
    const payload=await sosEncryptPush(receiver,alert);
    const result=await fetch(url,{method:'POST',redirect:'error',body:payload,headers:{
      Authorization:authorization,TTL:'3600',Urgency:'high','Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',
    },signal:AbortSignal.timeout(4500)});
    return result.status===404||result.status===410?'expired':result.ok;
  } catch {return false;}
}
async function sosNotify(db,position,alert,vapid,origin,now,exclude) {
  const {results}=await db.prepare('SELECT endpoint, public_key, auth_secret, lat, lng FROM woof_sos_receivers WHERE expires_at>? AND lat BETWEEN ? AND ?')
    .bind(now,position.lat-sosLatitudeMargin,position.lat+sosLatitudeMargin).all();
  const nearby=results.filter(item=>item.endpoint!==exclude&&sosNear(item,position));
  const authorizations=new Map();
  for(let offset=0;offset<nearby.length;offset+=10) {
    await Promise.all(nearby.slice(offset,offset+10).map(async item=>{
      const result=await sosSendPush(item,alert,vapid,origin,now,authorizations);
      if(result==='expired') await db.prepare('DELETE FROM woof_sos_receivers WHERE endpoint=?').bind(item.endpoint).run();
    }));
  }
}
async function sosPublish(request,env,ctx,now) {
  const data=await body(request,48_000);
  const position=sosPosition(data?.position), card=data&&sosCard(data);
  const owner=data?.owner;
  if(!position||!card||typeof owner!=='string'||!token.test(owner)) return response({error:'Renseigne le chien et le lieu de disparition.'},400);
  const origin=new URL(request.url).origin;
  const vapid=await sosVapid(env);
  const ownerHash=await digest(owner);
  const networkHash=await digest((request.headers.get('CF-Connecting-IP')??'local')+vapid.networkSalt);
  await env.DB.prepare('DELETE FROM woof_missing_dogs WHERE expires_at<=? AND created_at<=?').bind(now,now-2*sosDay).run();
  const id=secret(16), expires=now+2*sosDay;
  const inserted=await env.DB.prepare(`INSERT INTO woof_missing_dogs (id, owner_hash, network_hash, lat, lng, card, created_at, expires_at)
    SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE
    (SELECT COUNT(*) FROM woof_missing_dogs WHERE (owner_hash=? AND (expires_at>? OR created_at>?)) OR (network_hash=? AND created_at>?)) < 3
    AND (SELECT COUNT(*) FROM woof_missing_dogs WHERE expires_at>?) < 400`)
    .bind(id,ownerHash,networkHash,position.lat,position.lng,JSON.stringify(card),now,expires,ownerHash,now,now-3_600_000,networkHash,now-3_600_000,now).run();
  if(!inserted.meta.changes) return response({error:'Limite de signalements atteinte. Réessaie plus tard.'},429);
  ctx.waitUntil(sosNotify(env.DB,position,{id,name:card.name,place:card.place},vapid,origin,now,sosEndpoint(data.endpoint)?.href).catch(()=>{}));
  return response({id,expires},201);
}
async function sosReceivers(request,db,action,now) {
  const data=await body(request,3000);
  const endpoint=sosEndpoint(data?.endpoint)?.href;
  if(!endpoint) return response({error:'Notifications indisponibles sur cet appareil.'},400);
  if(action==='unsubscribe') {
    await db.prepare('DELETE FROM woof_sos_receivers WHERE endpoint=?').bind(endpoint).run();
    return response({removed:true});
  }
  if(action==='subscribe') {
    const position=sosPosition(data.position);
    if(!position) return response({error:'Choisis ta zone de réception.'},400);
    const {p256dh,auth}=data.keys??{};
    if(typeof p256dh!=='string'||typeof auth!=='string'||!/^[A-Za-z0-9_-]{87}$/.test(p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(auth)) {
      return response({error:'Abonnement aux notifications invalide.'},400);
    }
    await db.prepare('DELETE FROM woof_sos_receivers WHERE expires_at<=?').bind(now).run();
    await db.prepare(`INSERT INTO woof_sos_receivers (endpoint, public_key, auth_secret, lat, lng, expires_at) VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(endpoint) DO UPDATE SET public_key=excluded.public_key,auth_secret=excluded.auth_secret,lat=excluded.lat,lng=excluded.lng,expires_at=excluded.expires_at`)
      .bind(endpoint,p256dh,auth,position.lat,position.lng,now+90*sosDay).run();
    return response({subscribed:true});
  }
  const position=await db.prepare('SELECT lat,lng FROM woof_sos_receivers WHERE endpoint=? AND expires_at>?').bind(endpoint,now).first();
  if(!position) return response({alerts:[],subscribed:false});
  const found=await db.prepare(`SELECT id,lat,lng,json_extract(card,'$.name') AS name,json_extract(card,'$.place') AS place
    FROM woof_missing_dogs WHERE expires_at>? AND lat BETWEEN ? AND ? ORDER BY created_at DESC`)
    .bind(now,position.lat-sosLatitudeMargin,position.lat+sosLatitudeMargin).all();
  return response({alerts:found.results.filter(item=>sosNear(item,position)).slice(0,20).map(({id,name,place})=>({id,name,place})),subscribed:true});
}
export async function sosRequest(request,env,ctx,now=Date.now()) {
  if(!originAllowed(request)) return response({error:'Origine invalide.'},403);
  const action=new URL(request.url).pathname.slice(sosPrefix.length);
  const {method}=request;
  try {
    let result;
    if(method==='OPTIONS') result=new Response(null,{status:204});
    else if(!env.DB) result=response({error:'Le service SOS est momentanément indisponible.'},503);
    else if(method==='GET'&&action==='config') {
      await env.DB.prepare('SELECT id FROM woof_missing_dogs LIMIT 1').first();
      result=response({publicKey:(await sosVapid(env)).publicKey});
    } else if(method==='POST'&&action==='alerts') result=await sosPublish(request,env,ctx,now);
    else if(method==='POST'&&['subscribe','unsubscribe','inbox'].includes(action)) result=await sosReceivers(request,env.DB,action,now);
    else if(action.startsWith('alerts/')&&sessionId.test(action.slice(7))) {
      const id=action.slice(7);
      if(method==='GET') {
        const match=await env.DB.prepare('SELECT card,created_at,expires_at FROM woof_missing_dogs WHERE id=? AND expires_at>?')
          .bind(id,now).first();
        result=match?response({...JSON.parse(match.card),id,created:match.created_at,expires:match.expires_at}):sosUnavailable();
      } else if(method==='DELETE') {
        const owner=request.headers.get('Authorization')?.slice(7)??'';
        if(!token.test(owner)) result=sosUnavailable();
        else {
          const deleted=await env.DB.prepare('UPDATE woof_missing_dogs SET expires_at=?,card=? WHERE id=? AND owner_hash=? AND expires_at>?')
            .bind(now,'{}',id,await digest(owner),now).run();
          result=deleted.meta.changes?response({removed:true}):sosUnavailable();
        }
      }
    }
    return cors(request,result??sosUnavailable());
  } catch {
    return cors(request,response({error:'Le service SOS est momentanément indisponible.'},503));
  }
}
