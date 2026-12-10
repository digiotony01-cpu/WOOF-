import test from 'node:test';
import assert from 'node:assert/strict';
import {adventureCalendar} from '../dist/daily-adventures.js';
import {rewardProgress} from '../dist/rewards.js';

const time=(day,hour=12,minute=0)=>new Date(2026,11,day,hour,minute).getTime();
const today=calendar=>calendar.dailyChallenges.find(item=>item.today);
const walk=(day,hour,minute=0)=>{
  const started=time(day,hour,minute);
  return {mode:'gps',started,ended:started+60_000,pointCount:2};
};

test('Woofies vary across days and weeks while month goals keep their IDs',()=>{
  const calendars=Array.from({length:7},(_,i)=>adventureCalendar({},time(7+i)));
  assert.equal(new Set(calendars.map(day=>today(day).label)).size,7);
  assert.ok(new Set(calendars.map(day=>today(day).points)).size>1);
  const next=adventureCalendar({},time(14));
  assert.notEqual(today(calendars[0]).label,today(next).label);
  assert.notDeepEqual(calendars[0].challenges.filter(x=>x.weekly).map(x=>x.label),next.challenges.filter(x=>x.weekly).map(x=>x.label));
  assert.deepEqual(calendars[0].challenges.filter(x=>!x.weekly).map(x=>x.key),next.challenges.filter(x=>!x.weekly).map(x=>x.key));
});

test('Rotating rewards count eligible time windows and stay claimable in the same week',()=>{
  const profile={walks:[walk(7,8),walk(7,17),walk(8,4,59),walk(8,6,59),walk(8,7),walk(9,6)]};
  const calendar=adventureCalendar(profile,time(9));
  const [double,dawn]=calendar.dailyChallenges;
  assert.equal(double.value,2);
  assert.equal(dawn.value,1);
  assert.ok(double.ready&&dawn.ready&&!dawn.today);
  assert.equal(rewardProgress({awards:[double.key,dawn.key,dawn.key]}).points,double.points+dawn.points);
});
