import assert from 'node:assert/strict';
import test from 'node:test';
import {filterWalkHistory} from '../dist/walk-history.js';

test('history filters by dog and by local calendar dates without changing walk order',()=>{
  const at=(month,day,hour=0)=>new Date(2026,month-1,day,hour).getTime();
  const now=at(3,4,10);
  const walks=[
    {id:'tomorrow',dog:1,started:at(3,5)},
    {id:'today',dog:1,started:at(3,4,8)},
    {id:'sunday',dog:2,started:at(3,1)},
    {id:'last-week',dog:1,started:at(2,26)},
    {id:'older',dog:2,started:at(2,25,23)},
  ];
  const ids=items=>items.map(walk=>walk.id);
  assert.deepEqual(ids(filterWalkHistory(walks,{dogId:1,period:'month'},now)),['today']);
  assert.deepEqual(ids(filterWalkHistory(walks,{period:'recent'},now)),['today','sunday','last-week']);
  assert.deepEqual(ids(filterWalkHistory(walks,{dogId:2},now)),['sunday','older']);
  assert.equal(walks.length,5);
});
