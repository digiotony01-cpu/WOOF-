import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {decryptLive,encryptLive,liveInvite,newLiveKey,pointToShare} from '../dist/live-crypto.js';
import {liveRequest} from '../worker/live.js';

function database() {
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../.openai/migrations/0000_live_sessions.sql',import.meta.url),'utf8'));
  const db={prepare(sql) {
    const statement=sqlite.prepare(sql);
    const bound=(...params)=>({
      first:async()=>statement.get(...params),
      run:async()=>({meta:{changes:statement.run(...params).changes}}),
    });
    return {...bound(),bind:bound};
  }};
  return {db,sqlite};
}

test('an invite is redeemed once and only its owner or authorized viewer can act',async()=>{
  const {db,sqlite}=database();
  const origin='https://woof.test', prefix='/api/live/v1/sessions', now=1_800_000_000_000;
  const call=(path='',method='GET',token,body,offset=0,from=origin)=>liveRequest(
    new Request(origin+prefix+path,{method,headers:{Origin:from,'Content-Type':'application/json',
      ...(token?{Authorization:'Bearer '+token}:{})},body:body&&JSON.stringify(body)}),db,now+offset);
  assert.equal((await call('','POST',null,{duration:15},0,'https://other.invalid')).status,403);
  assert.equal((await call('','POST',null,{duration:1})).status,400);
  const session=await (await call('','POST',null,{duration:15})).json();
  const path='/'+session.id;
  assert.equal((await call(path)).status,404);
  const key=newLiveKey();
  const payload=pointToShare({latitude:48.858896,longitude:2.269648,accuracy:10},false,'Moka');
  assert.deepEqual(payload,{lat:48.86,lng:2.27,precise:false,name:'Moka'});
  const box=await encryptLive(payload,key,session.id);
  assert.equal((await call(path,'PATCH',session.invite,{box})).status,404);
  assert.equal((await call(path,'PATCH',session.owner,{box})).status,200);
  assert.equal((await call(path,'GET',session.invite)).status,404);
  const joined=await (await call(path+'/join','POST',session.invite)).json();
  assert.equal((await call(path+'/join','POST',session.invite)).status,404);
  const result=await (await call(path,'GET',joined.viewer)).json();
  assert.deepEqual(await decryptLive(result.box,key,session.id),payload);
  assert.equal(await decryptLive(result.box,key,'00000000000000000000000000000000'),undefined);
  const row=sqlite.prepare('SELECT * FROM live_sessions').get();
  assert.notEqual(row.owner_hash,session.owner);
  assert.equal(row.invite_hash,null);
  assert.equal(row.box.includes('Moka'),false);
  assert.equal((await (await call(path,'GET',joined.viewer,undefined,75_001)).json()).box,null);
  assert.equal((await call(path,'DELETE',joined.viewer)).status,404);
  assert.equal((await call(path,'DELETE',session.owner)).status,204);
  assert.equal((await call(path,'GET',joined.viewer)).status,404);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM live_sessions').get().count,0);
});

test('a session expires, and an invalid fragment or weak fix cannot become a position',async()=>{
  const {db}=database();
  const origin='https://woof.test/api/live/v1/sessions', now=1_800_000_000_000;
  const create=new Request(origin,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"duration":30}'});
  const session=await (await liveRequest(create,db,now)).json();
  const join=()=>new Request(origin+'/'+session.id+'/join',{method:'POST',headers:{Authorization:'Bearer '+session.invite}});
  assert.equal((await liveRequest(join(),db,now+1_800_000)).status,404);
  const key=newLiveKey();
  assert.deepEqual(liveInvite('#direct='+[session.id,session.invite,key].join('.')),{id:session.id,invite:session.invite,key});
  assert.equal(liveInvite('#direct='+[session.id,session.invite,key,'extra'].join('.')),undefined);
  assert.equal(pointToShare({latitude:45,longitude:2,accuracy:80},true,'Moka'),undefined);
});
