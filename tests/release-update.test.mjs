import assert from 'node:assert/strict';
import test from 'node:test';
import {createReleaseCheck,releaseReloadUrl} from '../dist/release-update.js';

test('returning to WOOF detects a new release and groups overlapping checks',async ()=>{
  let now=100;
  let resolveLatest,calls=0;
  const check=createReleaseCheck('0.87.0',{
    load:()=>{calls++;return new Promise(resolve=>{resolveLatest=resolve;});},
    now:()=>now,
  });
  const pending=check.check();
  assert.equal(check.state.phase,'checking');
  assert.equal(check.check(),pending);
  await Promise.resolve();
  assert.equal(calls,1);
  resolveLatest('0.88.0');
  assert.deepEqual(await pending,{phase:'available',available:'0.88.0'});
  await check.check();
  assert.equal(calls,1);
  now+=60_001;
  const restored=check.check();
  await Promise.resolve();
  resolveLatest('0.87.0');
  assert.deepEqual(await restored,{phase:'current',available:null});
});

test('a manual check bypasses the foreground interval and reports offline failures',async ()=>{
  let failure=false;
  const check=createReleaseCheck('0.87.0',{
    load:async()=>{if(failure) throw new Error('offline');return '0.88.0';},
    now:()=>100,
  });
  await check.check();
  failure=true;
  assert.deepEqual(await check.check(true),{phase:'unavailable',available:'0.88.0'});
  failure=false;
  assert.deepEqual(await check.check(true),{phase:'available',available:'0.88.0'});
});

test('the update URL skips the shell cache and restores the current screen',()=>{
  const url=new URL(releaseReloadUrl('https://woof.test/?pilote=paris#soutenir',1234));
  assert.equal(url.searchParams.get('woof-reload'),(1234).toString(36));
  assert.equal(url.searchParams.get('pilote'),'paris');
  assert.equal(url.hash,'#soutenir');
});
