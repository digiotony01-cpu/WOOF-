import assert from 'node:assert/strict';
import test from 'node:test';
import {gpsWeekProgress} from '../dist/gps-week.js';
import {collectRewards,mergeRewardLedgers,rewardGain,rewardProgress} from '../dist/rewards.js';

const at=(day,hour=12)=>new Date(2026,2,day,hour).getTime();
function walk(id,dog,date,changes={}) {
  return {id,dog,mode:'gps',started:date-60_000,ended:date,meters:22,
    points:[{lat:46,lng:6,t:date-20_000},{lat:46.0002,lng:6,t:date}],...changes};
}
const dogs=[{id:1,name:'Tan'},{id:2,name:'Moka'}];

test('the weekly goal counts real walking days per dog, with local dates and no duplicates',()=>{
  const uncertain=walk('gap',1,at(18));
  uncertain.points[1].gap=true;
  const profile={dogs,walks:[walk('sunday',1,at(15,23)),walk('monday',1,at(16,0)),
    walk('second-monday',1,at(16)),walk('tuesday',1,at(17)),uncertain,
    walk('wednesday-demo',1,at(18),{mode:'simulation'}),walk('wednesday-moka',2,at(18)),
    walk('later',1,at(19)),walk('missing-dog',3,at(18))]};
  const week=gpsWeekProgress(profile,at(18,15));
  assert.equal(week.key,Date.UTC(2026,2,16));
  assert.equal(week.days.findIndex(day=>day.today),2);
  assert.deepEqual(week.dogs.map(dog=>[...dog.days]),[[0,1],[2]]);
  assert.equal(week.complete,false);
});

test('25 points are awarded only once per week even when both dogs qualify or backups are merged',()=>{
  const profile={dogs,walks:dogs.flatMap(dog=>[16,17,18].map(day=>walk(dog.id+'-'+day,dog.id,at(day))))};
  const now=at(18,14);
  const key='gps-week@'+Date.UTC(2026,2,16);
  const before=collectRewards({...profile,dogs:[]},now);
  profile.rewards=before;
  const after=collectRewards(profile,now);
  assert.equal(after.awards.filter(id=>id===key).length,1);
  assert.equal(rewardProgress(after).points-rewardProgress(before).points,25);
  assert.equal(rewardGain(before,after).gpsWeek,true);
  profile.rewards=after;
  assert.deepEqual(collectRewards(profile,now),after);
  assert.deepEqual(mergeRewardLedgers(after,after),after);
  assert.equal(rewardGain(after,after).gpsWeek,false);
  assert.equal(gpsWeekProgress(profile,at(23,0)).complete,false);
  assert.ok(collectRewards(profile,at(23,0)).awards.includes(key));
});
