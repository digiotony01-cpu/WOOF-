import test from 'node:test';
import assert from 'node:assert/strict';
import {buildPilotReport,clearPilotMeasures,recordPilotMeasure} from '../dist/pilot.js';

test('pilot export reports repeat GPS use only on another day and contains no identifying details',()=>{
  const existing=new Map();
  globalThis.localStorage={getItem:k=>existing.get(k),setItem:(k,v)=>existing.set(k,v),removeItem:k=>existing.delete(k)};
  recordPilotMeasure('gpsPrepared');
  recordPilotMeasure('gpsStarted');
  recordPilotMeasure('ignored');
  const day=86_400_000, now=new Date(2026,1,1,12).getTime();
  function walk(id,ended,mode='gps') {
    return {id,dog:4,ended,mode,city:'example-private',points:[{lat:46,lng:6,t:ended-30_000},{lat:46.001,lng:6,t:ended}]};
  }
  const first=walk('private-a',now);
  const recent=[first,first,walk('private-b',now+day),walk('sim',now+day,'simulation')];
  const output=buildPilotReport(recent,{installed:true});
  assert.deepEqual(output,{
    format:'woof-pilot',version:1,installed:true,counts:{gpsPrepared:1,gpsStarted:1,gpsInterrupted:0},
    completedGps:2,returnedInSevenDays:true,
  });
  assert.equal(buildPilotReport([first,walk('same-day',now+60_000)]).returnedInSevenDays,false);
  assert.equal(buildPilotReport([first,walk('too-late',now+day*8)]).returnedInSevenDays,false);
  clearPilotMeasures();
  assert.equal(buildPilotReport([]).counts.gpsStarted,0);
});
