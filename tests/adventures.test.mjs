import assert from 'node:assert/strict';
import test from 'node:test';
import {cellCooldown, footprintStatus, recordedDistance} from '../dist/footprint.js';
import {collectRewards, rewardGain, rewardProgress, trophies} from '../dist/rewards.js';

const monday = Date.parse('2026-03-16T12:00:00Z');
const day = 86_400_000;
const walk = (id, when) => ({id, started:when-60_000, ended:when, savedAt:when});

test('three separate walking days give the weekly reward once and can reach the first trophy', () => {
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
  assert.deepEqual(rewardGain({},state.rewards).trophies,[trophies[0]]);
  assert.deepEqual(trophies.slice(0,8).map(trophy=>trophy.threshold),[125,250,375,500,625,750,875,1000]);
});

test('points, cosmetics and trophies still derive from existing ledgers', () => {
  const ledger={awards:['first-walk','weekly-walk@1773620000000','weekly-walk@1773620000000'],equipped:'compass'};
  const progress=rewardProgress(ledger);
  assert.equal(progress.points,30);
  assert.equal(progress.equipped.id,'compass');
  assert.equal(progress.nextTrophy.threshold,125);
  assert.deepEqual(progress.styles.map(style=>style.id),['classic']);
  for(let week=0;week<22;week++) {
    for(const id of ['weekly-walk','weekly-days','weekly-explore','weekly-complete']) {
      ledger.awards.push(id+'@'+(monday+week*7*day));
    }
  }
  assert.equal(rewardProgress(ledger).styles.length,5);
  assert.equal(rewardProgress(ledger).earnedTrophies.length,9);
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


test('the Grand Sentier keeps a next trophy after 3,500 points and bounds the visible history',()=>{
  const level=weeks=>({awards:Array.from({length:weeks},(_,i)=>'gps-week@'+(monday+i*7*day))});
  const old=rewardProgress(level(40));
  assert.equal(old.points,1000);
  assert.equal(old.nextTrophy.threshold,1250);
  const start=rewardProgress(level(140));
  assert.equal(start.earnedTrophyCount,13);
  assert.equal(start.nextTrophy.threshold,4000);
  assert.deepEqual(rewardGain(level(159),level(160)).trophies.map(trophy=>trophy.level),[1]);
  const late=rewardProgress(level(1000));
  assert.equal(late.earnedTrophyCount,56);
  assert.equal(late.nextTrophy.threshold,25_500);
  assert.equal(late.earnedTrophies.filter(trophy=>trophy.level).length,3);
  assert.ok(late.styles.some(style=>style.id==='wildflower'));
});
