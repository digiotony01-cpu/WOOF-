import assert from 'node:assert/strict';
import test from 'node:test';
import {createAutomaticRelease,createReleaseCheck,releaseReloadUrl} from '../dist/release-update.js';

const current={version:'0.89.0',build:'aaaaaaaaaaaaaaaa'};
const next={version:'0.89.0',build:'bbbbbbbbbbbbbbbb'};

test('returning to WOOF detects a new release and groups overlapping checks',async ()=>{
  let now=100;
  let resolveLatest,calls=0;
  const check=createReleaseCheck(current.build,{
    load:()=>{calls++;return new Promise(resolve=>{resolveLatest=resolve;});},
    now:()=>now,
  });
  const pending=check.check();
  assert.equal(check.state.phase,'checking');
  assert.equal(check.check(),pending);
  await Promise.resolve();
  assert.equal(calls,1);
  resolveLatest(next);
  assert.deepEqual(await pending,{phase:'available',available:next});
  await check.check();
  assert.equal(calls,1);
  now+=60_001;
  const restored=check.check();
  await Promise.resolve();
  resolveLatest(current);
  assert.deepEqual(await restored,{phase:'current',available:null});
});

test('a manual check bypasses the foreground interval and reports offline failures',async ()=>{
  let failure=false;
  const check=createReleaseCheck(current.build,{
    load:async()=>{if(failure) throw new Error('offline');return next;},
    now:()=>100,
  });
  await check.check();
  failure=true;
  assert.deepEqual(await check.check(true),{phase:'unavailable',available:next});
  failure=false;
  assert.deepEqual(await check.check(true),{phase:'available',available:next});
});

test('the update URL skips the shell cache and restores the current screen',()=>{
  const url=new URL(releaseReloadUrl('https://woof.test/?pilote=paris#soutenir',1234));
  assert.equal(url.searchParams.get('woof-reload'),(1234).toString(36));
  assert.equal(url.searchParams.get('pilote'),'paris');
  assert.equal(url.hash,'#soutenir');
});

test('automatic updates recheck idle state and avoid repeating a reload after an offline fallback',t=>{
  t.mock.timers.enable({apis:['setTimeout','Date']});
  const values=new Map();
  const storage=()=>({getItem:key=>values.get(key),setItem:(key,value)=>values.set(key,value)});
  let idle=false,reloads=0;
  const options={current:current.build,state:()=>({phase:'available',available:next}),
    canApply:()=>idle,reload:()=>{reloads++;},storage};
  const schedule=createAutomaticRelease(options);
  assert.equal(schedule(),false);
  idle=true;
  assert.equal(schedule(),true);
  idle=false;
  t.mock.timers.tick(1000);
  assert.equal(reloads,0);
  idle=true;
  schedule();
  t.mock.timers.tick(1000);
  assert.equal(reloads,1);
  assert.equal(schedule(),false);
  const restored=createAutomaticRelease(options);
  assert.equal(restored(),false);
  t.mock.timers.tick(5*60_000);
  assert.equal(restored(),true);
});
