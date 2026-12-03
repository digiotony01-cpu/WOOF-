import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {sosRequest} from '../worker/sos.js';

test('SOS shares a dog card within 10 km, encrypts the push and lets only the owner close the notice',async t=>{
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../drizzle/0002_woof_missing_dogs.sql',import.meta.url),'utf8'));
  const env={DB:{prepare(sql) {
    const statement=sqlite.prepare(sql);
    const bind=(...values)=>({first:()=>statement.get(...values),all:()=>({results:statement.all(...values)}),
      run:()=>({meta:{changes:statement.run(...values).changes}})});
    return {...bind(),bind};
  }}};
  const pending=[];
  const now=Date.now();
  const origin='https://woof.example';
  const api=(endpoint,method='GET',body,owner)=>sosRequest(new Request(origin+'/api/sos/v1/'+endpoint,{
    method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(owner?{Authorization:'Bearer '+owner}:{})},
    body:body&&JSON.stringify(body),
  }),env,{waitUntil:promise=>pending.push(promise)},now);

  const config=await (await api('config')).json();
  assert.equal(Buffer.from(config.publicKey,'base64url').length,65);
  const target=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
  const targetKey=Buffer.from(await crypto.subtle.exportKey('raw',target.publicKey));
  const auth=crypto.getRandomValues(new Uint8Array(16));
  const keys={p256dh:targetKey.toString('base64url'),auth:Buffer.from(auth).toString('base64url')};
  const close='https://fcm.googleapis.com/fcm/send/nearby';
  const far='https://fcm.googleapis.com/fcm/send/far';
  for(const [endpoint,lat] of [[close,46.24],[far,46.35]]) {
    assert.equal((await api('subscribe','POST',{endpoint,keys,position:{lat,lng:6.1}})).status,200);
  }
  assert.equal((await api('subscribe','POST',{endpoint:'https://example.com/push',keys,position:{lat:46.2,lng:6.1}})).status,400);
  const outbound=[];
  t.mock.method(globalThis,'fetch',async (url,options)=>{
    outbound.push({url:String(url),...options});
    return new Response(null,{status:201});
  });
  const owner='a'.repeat(64);
  const published=await api('alerts','POST',{position:{lat:46.20,lng:6.1},owner,name:'Krakow',place:'Le parc'});
  assert.equal(published.status,201);
  const {id}=await published.json();
  await Promise.all(pending);
  assert.equal(outbound.length,1);
  assert.equal(outbound[0].url,close);
  assert.match(outbound[0].headers.Authorization,/^vapid t=/);
  assert.equal(outbound[0].headers['Content-Encoding'],'aes128gcm');
  const bytes=Buffer.from(outbound[0].body);
  const senderKey=bytes.subarray(21,86);
  const sender=await crypto.subtle.importKey('raw',senderKey,{name:'ECDH',namedCurve:'P-256'},false,[]);
  const shared=await crypto.subtle.deriveBits({name:'ECDH',public:sender},target.privateKey,256);
  async function hkdf(input,salt,info,count) {
    const key=await crypto.subtle.importKey('raw',input,'HKDF',false,['deriveBits']);
    return crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},key,count*8);
  }
  const input=await hkdf(shared,auth,Buffer.concat([Buffer.from('WebPush: info\0'),targetKey,senderKey]),32);
  const contentKey=await hkdf(input,bytes.subarray(0,16),Buffer.from('Content-Encoding: aes128gcm\0'),16);
  const nonce=await hkdf(input,bytes.subarray(0,16),Buffer.from('Content-Encoding: nonce\0'),12);
  const decryptKey=await crypto.subtle.importKey('raw',contentKey,'AES-GCM',false,['decrypt']);
  const payload=Buffer.from(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},decryptKey,bytes.subarray(86)));
  assert.equal(payload.at(-1),2);
  assert.deepEqual(JSON.parse(payload.subarray(0,-1)),{id,name:'Krakow',place:'Le parc'});

  const inbox=async endpoint=>(await (await api('inbox','POST',{endpoint})).json()).alerts;
  assert.equal((await inbox(close))[0].id,id);
  assert.deepEqual(await inbox(far),[]);
  assert.equal((await (await api('alerts/'+id)).json()).name,'Krakow');
  assert.equal((await api('alerts/'+id,'DELETE',null,'b'.repeat(64))).status,404);
  assert.equal((await api('alerts/'+id,'DELETE',null,owner)).status,200);
  assert.equal((await api('alerts/'+id)).status,404);
  assert.deepEqual(await inbox(close),[]);
});
