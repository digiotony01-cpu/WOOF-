import test from 'node:test';
import assert from 'node:assert/strict';
import {fieldChallenges} from '../dist/field-challenges.js';
import {collectRewards,mergeRewardLedgers,rewardProgress} from '../dist/rewards.js';

const monday=new Date(2026,2,2,12);
function date(days) {
  const local=new Date(monday);
  local.setDate(local.getDate()+days);
  return local.getTime();
}
function walk(day,id,routeName,mode='gps') {
  const ended=date(day);
  return {id,routeName,mode,ended,started:ended-900_000,elapsed:900_000,meters:90,points:[
    {lat:45,lng:4,t:ended-60_000},{lat:45.001,lng:4,t:ended},
  ]};
}

test('rotating challenges have three variants and the month counts distinct GPS days',()=>{
  const rotations=[6,13,20].map(day=>fieldChallenges({},date(day))[0].label);
  assert.equal(new Set(rotations).size,3);
  const walks=[...Array.from({length:6},(_,day)=>walk(day,'real-'+day,day%2?'Parc':'Lac')),
    walk(1,'same-day','parc'),walk(7,'simulation','Bois','simulation'),walk(9,'future','Bois')];
  const state={walks};
  assert.equal(fieldChallenges(state,date(6))[0].unlocked,true);
  assert.equal(fieldChallenges({walks:[walk(1,'sim-only','Parc','simulation')]},date(6))[0].progress,0);
  const challenges=fieldChallenges(state,date(8));
  assert.equal(challenges[1].progress,6);
  assert.equal(challenges[1].unlocked,true);
  const ledger=collectRewards(state,date(8));
  assert.ok(ledger.awards.includes('monthly-rhythm@'+Date.UTC(2026,2,1)));
  const again=collectRewards({...state,rewards:ledger},date(8));
  assert.deepEqual(again,ledger);
  assert.equal(rewardProgress(mergeRewardLedgers(ledger,again)).points,rewardProgress(ledger).points);
  assert.equal(fieldChallenges(state,date(31))[1].progress,0);
});
