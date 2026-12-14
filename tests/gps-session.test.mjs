import {adventureCalendar} from '../dist/daily-adventures.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {canAutoResumeGps,classifyFix,gpsMode,isSimulatedWalk,pauseGps,recoverGps,resumeGps,simulationMode,walkElapsed} from '../dist/gps-session.js';
import {demoApi,localProfileKey} from '../dist/demo.js';
import {rewardProgress} from '../dist/rewards.js';

const start=1_800_000_000_000;
const origin={lat:46.2,lng:6.14,accuracy:10,t:start+5000};
const base={id:'gps-1',dog:1,started:start,checkpointAt:start+20_000,mode:gpsMode,recorder:'tab1',points:[origin],meters:0};

test('recovery stops time at the checkpoint and resumes with a new segment',()=>{
  const entered=start+150_000;
  const paused=recoverGps(base,entered);
  assert.equal(paused.paused,true);
  assert.equal(paused.pausedAt,base.checkpointAt);
  assert.equal(walkElapsed(paused,entered),20_000);
  const resumed=resumeGps(paused,'tab2',entered);
  assert.equal(resumed.recorder,'tab2');
  assert.equal(resumed.gap,true);
  assert.equal(resumed.backgroundMs,130_000);
  assert.equal(walkElapsed(resumed,entered+3000),23_000);
  assert.equal(walkElapsed(pauseGps(resumed,entered+7000),entered+40_000),27_000);
  assert.equal(isSimulatedWalk(base,true),false);
  assert.equal(isSimulatedWalk({mode:simulationMode},false),true);
  assert.equal(isSimulatedWalk({},true),true);
});

test('a finished walk survives a failed archive and can be saved exactly once',()=>{
  const previousStorage=globalThis.localStorage;
  const records=new Map();
  let canArchive=false;
  globalThis.localStorage={
    getItem:key=>records.get(key)??null,
    setItem(key,value) {
      if(!canArchive&&JSON.parse(value).walks.length) throw new DOMException('Carnet plein','QuotaExceededError');
      records.set(key,value);
    },
  };
  try {
    demoApi('auth/local','POST');
    demoApi('dogs','POST',{name:'Tan',avatar:'sun'});
    demoApi('walks/start','POST',base);
    const stopped={...base,ended:start+20_000,elapsed:20_000,title:'Tour des quais'};
    assert.throws(()=>demoApi('walks/finalize','POST',{walk:{...stopped,checkpointAt:start+1},recorder:'tab2'}),/autre onglet/);
    const staged=demoApi('walks/finalize','POST',{walk:stopped,recorder:'tab2'});
    assert.equal(staged.recorder,'tab2');
    assert.throws(()=>demoApi('walks','POST',staged),{name:'QuotaExceededError'});
    const {draft}=demoApi('me','GET');
    assert.deepEqual(draft,staged);
    assert.throws(()=>demoApi('walks/resume','POST',{id:base.id,recorder:'tab1'}),/attend sa sauvegarde/);
    assert.deepEqual(demoApi('walks/finalize','POST',{walk:{...stopped,title:'Écriture tardive'},recorder:'tab3'}),staged);
    canArchive=true;
    assert.equal(demoApi('walks','POST',draft).walks[0].title,'Tour des quais');
    assert.equal(demoApi('walks','POST',draft).walks.length,1);
    assert.equal(demoApi('me','GET').draft,null);
  } finally {globalThis.localStorage=previousStorage;}
});

test('rejects GPS drift, weak fixes and impossible jumps without charging distance for gaps',()=>{
  assert.equal(classifyFix(base,{...origin,lat:46.200015,t:start+12_000}).kind,'near');
  assert.equal(classifyFix(base,{...origin,accuracy:65,t:start+12_000}).kind,'weak');
  assert.equal(classifyFix(base,{...origin,lat:46.26,t:start+12_000}).kind,'jump');
  assert.equal(classifyFix(base,origin).kind,'ignore');
  assert.equal(classifyFix(base,{...origin,lat:46.2003,t:start+30_000}).kind,'record');
  assert.deepEqual(classifyFix({...base,gap:true},{...origin,lat:46.26,t:start+25_000}),{kind:'record',gap:true,meters:0});
  assert.deepEqual(classifyFix(base,{...origin,lat:46.26,t:start+150_000}),{kind:'record',gap:true,meters:0});
  assert.equal(classifyFix(base,{...origin,lat:46.2002,t:start+160_000},{...origin,t:start+140_000}).gap,false);
});

test('a web walk resumes a lost signal in a new segment without adding distance',()=>{
  const noisy={...origin,lat:46.26,accuracy:120,t:origin.t+21_000};
  const recovered={...noisy,accuracy:8,t:origin.t+46_000};
  assert.equal(classifyFix(base,noisy,origin,45_000).kind,'weak');
  assert.deepEqual(classifyFix(base,recovered,origin,45_000),{kind:'record',gap:true,meters:0});
  assert.equal(classifyFix(base,recovered,origin).kind,'jump');
});

test('a rough first or resumed fix can show the area but cannot anchor the trace',()=>{
  const rough={...origin,accuracy:24,t:start+7_000};
  assert.equal(classifyFix({...base,points:[]},rough).kind,'weak');
  assert.equal(classifyFix({...base,gap:true},rough).kind,'weak');
  assert.equal(classifyFix(base,{...rough,accuracy:37}).kind,'weak');
  const precise={...rough,accuracy:7,t:start+9_000};
  assert.deepEqual(classifyFix({...base,gap:true},precise),{kind:'record',gap:true,meters:0});
});

test('an isolated jump is rejected even when the last recorded trail point is old',()=>{
  const recent={...origin,lat:46.200018,accuracy:5,t:start+31_000};
  const jumped={...recent,lat:46.20045,t:start+32_000};
  assert.equal(classifyFix(base,jumped,recent).kind,'jump');
  const nearby={...recent,lat:46.200052,t:start+35_000};
  assert.notEqual(classifyFix(base,nearby,recent).kind,'jump');
});

test('a resumed local walk rejects stale writers and is saved once after recovery',()=>{
  const records=new Map();
  globalThis.localStorage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)};
  const originalNow=Date.now;
  try {
    let now=start+30_000;
    Date.now=()=>now;
    demoApi('auth/local','POST');
    let profile=demoApi('dogs','POST',{name:'Tan',avatar:'sun'});
    assert.throws(()=>demoApi('walks/start','POST',{...base,dog:999}),/chien enregistré/);
    const walk={...base,dog:profile.dogs[0].id};
    demoApi('walks/start','POST',walk);
    const paused=pauseGps({...walk,points:[origin,{...origin,lat:46.2003,t:start+30_000}],meters:33},now);
    assert.equal(demoApi('walks/checkpoint','PATCH',paused),undefined);
    now+=120_000;
    profile=demoApi('walks/resume','POST',{id:base.id,recorder:'tab2'});
    assert.throws(()=>demoApi('walks/checkpoint','PATCH',paused),/autre onglet/);
    assert.throws(()=>demoApi('walks/discard-empty','POST',{id:base.id}),/contient déjà/);
    assert.throws(()=>demoApi('marks','POST',{id:'gps-mark',walk:base.id}),/parcours simulés/);
    const ended={...profile.draft,ended:now,elapsed:walkElapsed(profile.draft,now)};
    demoApi('walks/progress','PATCH',ended);
    assert.throws(()=>demoApi('walks/progress','PATCH',profile.draft),/déjà terminée/);
    assert.throws(()=>demoApi('walks','POST',{...paused,ended:now}),/autre onglet/);
    const first=demoApi('walks','POST',ended);
    const again=demoApi('walks','POST',ended);
    assert.equal(first.walks[0].mode,gpsMode);
    assert.equal(first.walks[0].elapsed,30_000);
    assert.equal(first.walks[0].recorder,undefined);
    assert.equal(again.walks.length,1);
    assert.equal(rewardProgress(again.rewards).points,0);
    const ready=adventureCalendar(again,now).days.find(day=>day.ready);
    assert.ok(ready);
    assert.equal(rewardProgress(demoApi('rewards/claim','POST',{key:ready.key}).rewards).points,25);
    assert.equal(rewardProgress(demoApi('rewards/claim','POST',{key:ready.key}).rewards).points,25);
    assert.equal(JSON.parse(records.get(localProfileKey)).draft,null);
  } finally {Date.now=originalNow;}
});


test('an automatic GPS resume keeps the gap off the clock and requires the same tab',()=>{
  const hidden=pauseGps(base,start+30_000,'GPS suspendu','background');
  assert.equal(canAutoResumeGps(hidden,'tab1'),true);
  assert.equal(canAutoResumeGps(hidden,'other'),false);
  assert.equal(canAutoResumeGps(pauseGps(base,start+30_000),'tab1'),false);
  assert.equal(canAutoResumeGps(recoverGps(base,start+40_000),'tab1'),false);
  const resumed=resumeGps(hidden,'tab1',start+95_000);
  assert.equal(resumed.backgroundMs,65_000);
  assert.equal(resumed.pauseReason,undefined);
  assert.equal(walkElapsed(resumed,start+100_000),35_000);
  const point={...origin,lat:46.25,t:start+100_000};
  assert.deepEqual(classifyFix(resumed,point),{kind:'record',gap:true,meters:0});
  const afterManual=resumeGps(pauseGps(resumed,start+110_000),'tab1',start+150_000);
  assert.equal(afterManual.backgroundMs,65_000);
  assert.equal(walkElapsed(afterManual,start+150_000),45_000);
});

test('opening an existing carnet preserves both dog names and their recorded walks',()=>{
  const originalStorage=globalThis.localStorage;
  let stored;
  globalThis.localStorage={getItem:()=>stored??null,setItem:(key,value)=>{stored=value;}};
  try {
    demoApi('auth/local','POST');
    demoApi('dogs','POST',{name:'Moka',breed:'Croisé',avatar:'sun'});
    const original=demoApi('dogs','POST',{name:'Shadow',avatar:'sun'});
    const walk={...base,ended:start+10_000};
    globalThis.localStorage.setItem(localProfileKey,JSON.stringify({...original,walks:[walk],preferredDogId:2}));
    const profile=demoApi('me','GET');
    assert.deepEqual(profile.dogs,original.dogs);
    assert.deepEqual(profile.walks,[walk]);
    assert.equal(profile.preferredDogId,2);
    assert.deepEqual(demoApi('me','GET').dogs,original.dogs);
  } finally {globalThis.localStorage=originalStorage;}
});

test('a new carnet accepts a solo GPS walk and a simulation, but rejects an unknown dog',()=>{
  const originalStorage=globalThis.localStorage;
  const records=new Map();
  globalThis.localStorage={getItem:key=>records.get(key)??null,setItem:(key,value)=>records.set(key,value)};
  try {
    assert.deepEqual(demoApi('auth/local','POST').dogs,[]);
    assert.deepEqual(demoApi('me','GET').dogs,[]);
    assert.throws(()=>demoApi('walks/start','POST',base),/chien enregistré/);
    const simulation={...base,dog:null,mode:simulationMode};
    demoApi('walks/start','POST',simulation);
    const profile=demoApi('walks','POST',{...simulation,ended:start+20_000});
    assert.deepEqual(profile.dogs,[]);
    assert.equal(profile.walks[0].mode,simulationMode);
    assert.equal(rewardProgress(profile.rewards).points,0);
    const solo={...base,id:'solo-gps',dog:null,dogIds:[]};
    assert.deepEqual(demoApi('walks/start','POST',solo).draft,solo);
    const completed=demoApi('walks','POST',{...solo,ended:start+20_000});
    assert.deepEqual(completed.dogs,[]);
    assert.equal(completed.walks[0].dog,null);
    assert.equal(completed.walks[0].mode,gpsMode);
    assert.deepEqual(completed.walks[0].points,[origin]);
  } finally {globalThis.localStorage=originalStorage;}
});
