import assert from 'node:assert/strict';
import test from 'node:test';
import {cellCooldown, footprintStatus, recordedDistance} from '../dist/footprint.js';
import {collectRewards, nextAdventureMilestone, rewardProgress, rewardTarget} from '../dist/rewards.js';

const monday = Date.parse('2026-03-16T12:00:00Z');
const day = 86_400_000;
const walk = (id, when) => ({id, started:when-60_000, ended:when, savedAt:when});

test('three separate walking days give the weekly reward once', () => {
  const state = {
    game: true,
    walks: [walk('mon',monday),walk('tue',monday+day),walk('wed',monday+day*2)],
    markLog: [{cell:'89283470a93ffff',kind:'conquis',at:monday}],
  };
  state.rewards = collectRewards(state,monday+day*2);
  assert.equal(rewardProgress(state.rewards).points,130);
  assert.deepEqual(collectRewards(state,monday+day*2),state.rewards);
  const old = collectRewards(state,monday+day*7);
  assert.equal(rewardProgress(old).points,130);
});

test('points and cosmetics still derive from existing ledgers', () => {
  const ledger={awards:['first-walk','weekly-walk@1773620000000','weekly-walk@1773620000000'],equipped:'compass'};
  const progress=rewardProgress(ledger);
  assert.equal(progress.points,30);
  assert.equal(progress.equipped.id,'compass');
  assert.equal(progress.styles.filter(style=>!style.threshold).length,4);
  assert.ok(progress.styles.every(style=>!style.art));
  for(let week=0;week<22;week++) {
    for(const id of ['weekly-walk','weekly-days','weekly-explore','weekly-complete']) {
      ledger.awards.push(id+'@'+(monday+week*7*day));
    }
  }
  assert.equal(rewardProgress(ledger).styles.length,13);
});

test('a footprint needs recorded distance, separation, another cell and a daily allowance', () => {
  const position={lat:46.2,lng:6.14,accuracy:10};
  const cell='89283470a93ffff';
  const recent={...position,cell,at:monday-1000};
  assert.match(footprintStatus({meters:90},position,[],cell,monday),/10 m/);
  assert.match(footprintStatus({meters:250},position,[recent],cell,monday),/déjà reçu/);
  assert.match(footprintStatus({meters:250},{...position,lat:46.20009},[recent],'other',monday),/150 m/);
  assert.equal(footprintStatus({meters:250},{...position,lat:46.20145},[recent],'other',monday),'');
  assert.equal(footprintStatus({meters:250},position,[{...recent,at:monday-cellCooldown}],cell,monday),'');
  assert.match(footprintStatus({meters:250},position,Array(4).fill(recent),'other',monday),/24 h/);
  assert.equal(recordedDistance([{lat:46,lng:6,t:1},{lat:46.1,lng:6,t:2}]),0);
  assert.equal(recordedDistance([{lat:46,lng:6,t:1},{lat:46.01,lng:6,t:100000,gap:true}]),0);
});


test('existing points still unlock high-tier styles',()=>{
  const ledger={awards:Array.from({length:140},(_,i)=>'gps-week@'+(monday+i*7*day))};
  assert.equal(rewardProgress(ledger).points,3500);
  assert.ok(rewardProgress(ledger).styles.some(style=>style.id==='moon-story'));
});

test('cumulative milestones continue past 3500 points in 500 point steps',()=>{
  assert.deepEqual(nextAdventureMilestone(124),{next:125,previous:0});
  assert.deepEqual(nextAdventureMilestone(125),{next:250,previous:125});
  assert.deepEqual(nextAdventureMilestone(1000),{next:1500,previous:1000});
  assert.deepEqual(nextAdventureMilestone(3500),{next:4000,previous:3500,level:1});
  assert.deepEqual(nextAdventureMilestone(5125),{next:5500,previous:5000,level:4});
});

test('tracking a reward uses available points and excludes owned items',()=>{
  const ledger={awards:['daily@1','daily@2']};
  const earned=rewardProgress(ledger);
  assert.equal(rewardTarget(earned).item.id,'trail');
  assert.equal(rewardTarget(earned,'copper').missing,25);
  const afterPurchase=rewardProgress({...ledger,purchases:['trail'],gifts:['pisseur']});
  assert.equal(afterPurchase.points,earned.points);
  assert.equal(afterPurchase.balance,20);
  assert.equal(rewardTarget(afterPurchase,'copper').missing,55);
  assert.equal(rewardTarget(afterPurchase,'copper').tracked,true);
  assert.equal(rewardTarget(afterPurchase,'trail').item.id,'sniffer');
  assert.equal(rewardTarget(afterPurchase,'trail').tracked,false);
});
