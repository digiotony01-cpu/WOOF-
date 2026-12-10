import assert from 'node:assert/strict';
import test from 'node:test';
import {mascotMood} from '../dist/mascot-welcome.js';

const day=86_400_000;
const now=1_800_000_000_000;

test('only a genuine absence changes the opening expression',()=>{
  assert.equal(mascotMood(now-2*day+1,now),'awake');
  assert.equal(mascotMood(now-2*day,now),'sleepy');
  assert.equal(mascotMood(now-5*day+1,now),'sleepy');
  assert.equal(mascotMood(now-5*day,now),'waiting');
});

test('a first visit, unavailable storage or a future timestamp gets the normal greeting',()=>{
  for(const previous of [undefined,0,NaN,Infinity,now+1]) {
    assert.equal(mascotMood(previous,now),'awake');
  }
});
