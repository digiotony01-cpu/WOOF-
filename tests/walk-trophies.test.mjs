import assert from 'node:assert/strict';
import test from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {markedArea,trophyGroups,walkTrophies} from '../dist/walk-trophies.js';
import {rewardProgress} from '../dist/rewards.js';
import {demoApi,localProfileKey} from '../dist/demo.js';
import {territoriesRequest} from '../worker/territories.js';

test('walk trophies use true distance, local time, consecutive days and circle union',()=>{
  const mark={lat:48.86,lng:2.33,diameter:50};
  const walk=(id,day,hour,trackDistance,extra={})=>({id,mode:'gps',started:Date.UTC(2026,1,day,hour),
    localOffset:0,trackDistance,pointCount:5,dog:1,...extra});
  const profile={walks:[
    walk('a',1,5,500,{territoryPoints:[mark],withWoofer:true}),
    walk('b',1,7,500,{territoryPoints:[{...mark,contested:true}]}),
    walk('c',2,23,1100),walk('d',3,6,150),
    {...walk('sim',4,6,100000),mode:'simulation'},
  ],friends:[{friend:{id:'friend'}}]};
  const trophies=Object.fromEntries(walkTrophies(profile,[{walkId:'a'},{walkId:'a'}])
    .flatMap(group=>group.trophies).map(trophy=>[trophy.id,trophy]));
  assert.equal(trophies['total-1000'].value,2250);
  assert.equal(trophies['longest-1000'].earned,true);
  assert.equal(trophies['streak-3'].earned,true);
  assert.equal(trophies['perDay-2'].earned,true);
  assert.equal(trophies.dawn.earned,true);
  assert.equal(trophies.night.earned,true);
  assert.equal(trophies['marks-1'].value,1);
  assert.equal(trophies['area-500'].value,1965);
  assert.equal(trophies['contests-1'].earned,true);
  assert.equal(trophies.return.earned,true);
  assert.equal(trophies['together-1'].earned,true);
  assert.equal(trophies['friends-1'].earned,true);
  assert.equal(trophies['photos-1'].value,1);
});

test('a shop purchase spends points once and enables equipping the item',()=>{
  const original=globalThis.localStorage;
  let stored;
  globalThis.localStorage={getItem:()=>stored??null,setItem:(key,value)=>{stored=value;}};
  try {
    demoApi('auth/local','POST');
    const profile=demoApi('dogs','POST',{name:'Tan',avatar:'sun'});
    assert.throws(()=>demoApi('dogs/1/cosmetics','PATCH',{title:'trail'}),/verrouillée/);
    const awards=['first-walk','walk-again'];
    globalThis.localStorage.setItem(localProfileKey,JSON.stringify({...profile,rewards:{awards}}));
    assert.throws(()=>demoApi('rewards/shop','POST',{id:'gold'}),/assez de points/);
    const bought=demoApi('rewards/shop','POST',{id:'trail'});
    assert.equal(rewardProgress(bought.rewards).balance,20);
    const again=demoApi('rewards/shop','POST',{id:'trail'});
    assert.equal(rewardProgress(again.rewards).balance,20);
    const updated=demoApi('dogs/1/cosmetics','PATCH',{title:'trail'});
    assert.deepEqual(updated.dogs[0].cosmetics,{title:'trail'});
    assert.deepEqual(updated.rewards.awards,awards);
    assert.equal(demoApi('dogs/1/cosmetics','PATCH',{}).dogs[0].cosmetics,undefined);
  } finally {globalThis.localStorage=original;}
});

test('public territory detects only another owner and expires after seven days',async t=>{
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../drizzle/0003_public_territories.sql',import.meta.url),'utf8'));
  const db={prepare(sql) {
    const statement=sqlite.prepare(sql);
    return {bind:(...args)=>({all:()=>({results:statement.all(...args)}),first:()=>statement.get(...args),
      run:()=>({meta:{changes:statement.run(...args).changes}})})};
  }};
  const now=Date.now();
  const endpoint='https://woof.example/api/territories/v1/marks';
  const position={lat:48.86,lng:2.33,diameter:50};
  const mark=async(actor,id=crypto.randomUUID(),changes={})=>{
    const response=await territoriesRequest(new Request(endpoint,{method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+actor.repeat(64)},
      body:JSON.stringify({id,...position,...changes})}),db,now);
    assert.ok(response.ok);
    return response.json();
  };
  const id=crypto.randomUUID();
  assert.equal((await mark('a',id)).contested,false);
  assert.equal((await mark('a')).contested,false);
  assert.equal((await mark('b')).contested,true);
  assert.equal((await mark('a',id)).contested,false);
  const list=new Request(endpoint+'?lat=48.86&lng=2.33',{headers:{Authorization:'Bearer '+'a'.repeat(64)}});
  const {marks}=await (await territoriesRequest(list,db,now)).json();
  assert.equal(marks.length,3);
  assert.equal(marks.filter(mark=>mark.mine).length,2);
  assert.ok(marks.every(mark=>!mark.actor));
  assert.equal((await mark('c',crypto.randomUUID(),{diameter:150,lat:48.8615})).contested,false);
  assert.equal((await mark('d',crypto.randomUUID(),{diameter:150,lat:48.8625})).contested,true);
  assert.deepEqual(await (await territoriesRequest(list,db,now+7*86_400_000)).json(),{marks:[]});
});

test('every trophy has a distinct badge asset',()=>{
  const images=trophyGroups.flatMap(([, ,trophies])=>trophies.map(({id})=>
    readFileSync(new URL('../dist/trophies/badges/'+id+'.webp',import.meta.url)).toString('base64')));
  assert.equal(images.length,61);
  assert.equal(new Set(images).size,images.length);
});

test('the latest circle takes the overlap from the previous dog',()=>{
  const base={lat:48.86,lng:2.33,diameter:150};
  const orange={...base,dogId:1};
  const blue={...base,dogId:2,lng:2.331};
  const whole=markedArea([orange],1);
  assert.ok(whole>17_600&&whole<17_750);
  assert.equal(markedArea([orange,blue],2),whole);
  const old=markedArea([orange,blue],1);
  assert.ok(old>0&&old<whole);
  assert.equal(markedArea([blue,orange],1),whole);
  assert.equal(markedArea([blue,orange],2),old);
});
