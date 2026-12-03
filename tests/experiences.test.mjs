import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import test from 'node:test';
import {addStamp,chooseHero,completeHero,repeatHero,openRelayPart,sealRelay} from '../dist/experience-data.js';
import {experiencesRequest} from '../worker/experiences.js';

const root='https://woof.test/api/experiences/v1';
const fixtureTime=Date.parse('2026-12-03T08:13:00Z');

function fixture(t) {
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(readFileSync(new URL('../drizzle/0001_woof_experiences.sql',import.meta.url),'utf8'));
  t.after(()=>sqlite.close());
  const db={prepare(sql){const stmt=sqlite.prepare(sql);return {bind(...params){return {
    all:async()=>({results:stmt.all(...params)}),first:async()=>stmt.get(...params),run:async()=>({meta:{changes:stmt.run(...params).changes}}),
  };}};}};
  return async (path,{method='GET',body,token,now=fixtureTime}={})=>{
    const request=new Request(root+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:'Bearer '+token}:{})},
      body:body&&JSON.stringify(body)});
    const result=await experiencesRequest(request,db,now);
    return {status:result.status,data:await result.json()};
  };
}

test('hero memories retain the selected branch and only stamp the first for each dog',()=>{
  const dog={id:'dog1',name:'Moka'};
  const place=chooseHero({lat:48.859,lng:2.341},'sniff');
  assert.ok(place.dogAccessDocumented);
  const hero={dog,place,branch:'pause',minutes:20,mode:'sniff'};
  const data={hero,history:[],memories:[]};
  assert.equal(completeHero(data,'yes',new Date(fixtureTime)).branch,'pause');
  data.hero={...hero,branch:'continue'};
  completeHero(data,'yes',new Date(fixtureTime));
  data.hero=hero;
  completeHero(data,'yes',new Date(fixtureTime+86_400_000));
  assert.equal(data.memories.length,1);
  assert.equal(repeatHero(data.history,hero).length,2);
  assert.ok(addStamp(data,{type:'train',dog,note:'Premier trajet'}));
  assert.equal(addStamp(data,{type:'train',dog,note:'Doublon'}),undefined);
});

test('sensory observations use public places, local time, aggregation and a limited window',async t=>{
  const request=fixture(t);
  const place='jardin-nelson-mandela-1765';
  const device='a'.repeat(64), other='b'.repeat(64);
  const add=(value,actor=device)=>request('/senses',{method:'POST',body:{place,value,device:actor}});
  assert.equal((await add('calm')).status,201);
  assert.equal((await add('busy')).status,201);
  assert.equal((await add('busy',other)).status,201);
  const {data}=await request('/senses?places='+place);
  assert.deepEqual(data.notes.map(({value,slot,count})=>[value,slot,count]),[['busy','morning',2]]);
  assert.equal((await request('/senses?places=private-home')).status,400);
  assert.equal((await add('custom free text')).status,400);
  const old=await request('/senses?places='+place,{now:fixtureTime+28*86_400_000});
  assert.deepEqual(old.data.notes,[]);
});

test('relay encryption and permissions allow one guest chapter and owner revocation',async t=>{
  const request=fixture(t), key='18'.repeat(32);
  const first={name:'Moka',note:'Le bruit des feuilles.'}, second={name:'Tan',note:'Le vent dans les arbres.'};
  const box=await sealRelay('first',first,key);
  assert.ok(!box.includes(first.name));
  assert.deepEqual(await openRelayPart('first',box,key),first);
  await assert.rejects(openRelayPart('second',box,key));
  const created=await request('/relays',{method:'POST',body:{chapter:'pause',box}});
  assert.equal(created.status,201);
  const {id,owner,invite,expires}=created.data, path='/relays/'+id;
  assert.equal((await request(path)).status,404);
  const guest=await request(path,{token:invite});
  assert.equal(guest.data.first,box);
  const answer=await sealRelay('second',second,key);
  assert.equal((await request(path,{method:'PATCH',token:owner,body:{box:answer}})).status,409);
  assert.equal((await request(path,{method:'PATCH',token:invite,body:{box:answer}})).status,200);
  assert.equal((await request(path,{method:'PATCH',token:invite,body:{box:answer}})).status,409);
  assert.deepEqual(await openRelayPart('second',(await request(path,{token:owner})).data.second,key),second);
  assert.equal((await request(path,{token:invite,now:expires})).status,404);
  assert.equal((await request(path,{method:'DELETE',token:invite})).status,404);
  assert.equal((await request(path,{method:'DELETE',token:owner})).status,200);
  assert.equal((await request(path,{token:invite})).status,404);
});
