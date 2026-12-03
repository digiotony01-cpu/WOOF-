import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {nearbyMapOutings} from '../dist/map-discovery.js';
import {outingTrack} from '../dist/traced-outings.js';

const paris={lat:48.861,lng:2.333};

test('keeps documented landmarks when the public route catalog is unavailable',async t=>{
  t.mock.method(globalThis,'fetch',async()=>{throw new Error('offline');});
  const {outings,incomplete}=await nearbyMapOutings(paris);
  assert.equal(incomplete,true);
  assert.equal(outings.length,6);
  assert.ok(outings.every(outing=>outing.dogAccessDocumented&&!outing.trace));
});

test('mixes nearby documented stops and real public traces without conflating dog access',async t=>{
  t.mock.method(globalThis,'fetch',async path=>{
    const url=new URL('../dist/'+path,import.meta.url);
    return new Response(await readFile(url));
  });
  const {outings,incomplete}=await nearbyMapOutings(paris);
  assert.equal(incomplete,false);
  assert.equal(outings.length,6);
  assert.ok(outings.every(outing=>outing.distanceFromCenterKm<=8));
  assert.ok(outings.slice(0,3).every(outing=>outing.dogAccessDocumented));
  for(const trace of outings.slice(3)) {
    assert.ok(trace.trace&&!trace.dogAccessDocumented);
    assert.ok(outingTrack(trace).length>2);
  }
  assert.deepEqual(await nearbyMapOutings({lat:0,lng:0}),{outings:[],incomplete:false});
});
