import assert from 'node:assert/strict';
import test from 'node:test';
import {seasonForDate,timeUntilLocalMidnight} from '../dist/seasonal-panorama.js';

test('meteorological seasons switch at midnight on the first of each month',()=>{
  for(const [month,before,after] of [
    [2,'winter','spring'],[5,'spring','summer'],[8,'summer','autumn'],[11,'autumn','winter'],
  ]) {
    const boundary=new Date(2026,month,1);
    assert.equal(seasonForDate(new Date(boundary-1)),before);
    assert.equal(seasonForDate(boundary),after);
  }
  assert.equal(seasonForDate(new Date(2027,0,1)),'winter');
});

test('the refresh uses the next local date, including month and year changes',()=>{
  for(const date of [new Date(2026,11,31,23,59,59,990),new Date(2028,1,29,23,59,59,990)]) {
    assert.equal(timeUntilLocalMidnight(date),10);
  }
  const date=new Date(2026,2,29,0);
  const next=new Date(date.getTime()+timeUntilLocalMidnight(date));
  assert.equal(next.getDate(),30);
  assert.equal(next.getHours(),0);
});
