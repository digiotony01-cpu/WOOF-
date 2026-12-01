import assert from 'node:assert/strict';
import test from 'node:test';
import {cleanWalkTitle,filterWalkHistory,walkTitleLimit} from '../dist/walk-history.js';

test('history filters by dog and by local calendar dates without changing walk order',()=>{
  const at=(month,day,hour=0)=>new Date(2026,month-1,day,hour).getTime();
  const now=at(3,4,10);
  const walks=[
    {id:'tomorrow',dog:1,started:at(3,5)},
    {id:'today',dog:1,started:at(3,4,8),favorite:true},
    {id:'sunday',dog:2,started:at(3,1),favorite:true},
    {id:'last-week',dog:1,started:at(2,26)},
    {id:'older',dog:2,started:at(2,25,23),favorite:true},
  ];
  const ids=items=>items.map(walk=>walk.id);
  assert.deepEqual(ids(filterWalkHistory(walks,{dogId:1,period:'month'},now)),['today']);
  assert.deepEqual(ids(filterWalkHistory(walks,{period:'recent'},now)),['today','sunday','last-week']);
  assert.deepEqual(ids(filterWalkHistory(walks,{dogId:2},now)),['sunday','older']);
  assert.deepEqual(ids(filterWalkHistory(walks,{dogId:2,period:'month',favoritesOnly:true},now)),['sunday']);
  assert.equal(walks.length,5);
});

test('carnet titles trim whitespace without cutting an emoji in half',()=>{
  assert.equal(cleanWalkTitle('  Mon\n parcours   🐾 '),'Mon parcours 🐾');
  assert.equal(cleanWalkTitle('a'.repeat(walkTitleLimit-1)+'🐾!'),'a'.repeat(walkTitleLimit-1)+'🐾');
});

test('carnet search combines words across a title, place and dog, including unaccented queries',()=>{
  const walks=[
    {id:'one',dog:1,title:'Près du lac',favorite:true},
    {id:'two',dog:1,routeName:'Au cœur du parc'},
    {id:'three',dog:2,title:'Près du lac',favorite:true},
  ];
  const names=new Map([[1,'Moka'],[2,'Tan']]);
  const searchLabel=walk=>names.get(walk.dog);
  assert.deepEqual(filterWalkHistory(walks,{query:'  PRES moka ',searchLabel,favoritesOnly:true}),[walks[0]]);
  assert.deepEqual(filterWalkHistory(walks,{query:'coeur',searchLabel}),[walks[1]]);
});
