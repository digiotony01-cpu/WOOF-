import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {friendsRequest} from '../worker/friends.js';

test('friend requests require acceptance and reveal presence only to selected friends',async t=>{
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  sqlite.exec(readFileSync(new URL('../drizzle/0004_friend_requests.sql',import.meta.url),'utf8'));
  sqlite.exec(readFileSync(new URL('../drizzle/0005_friend_acceptance_dates.sql',import.meta.url),'utf8'));
  const db={prepare(sql) {
    const statement=sqlite.prepare(sql);
    return {bind:(...args)=>({all:()=>({results:statement.all(...args)}),first:()=>statement.get(...args),
      run:()=>({meta:{changes:statement.run(...args).changes}})})};
  }};
  const shadow=crypto.randomUUID(),tony=crypto.randomUUID(),other=crypto.randomUUID();
  const now=Date.now();
  const call=(id,key,action,data,time=now)=>friendsRequest(new Request('https://woof.example/api/friends/v1/'+id+'/'+action,{
    method:data?'POST':'GET',headers:{Authorization:'Bearer '+key.repeat(64),'Content-Type':'application/json'},
    body:data&&JSON.stringify(data),
  }),db,time);
  const list=async(id,key,time=now)=>(await (await call(id,key,'list',undefined,time)).json()).items;
  for(const [id,key,name] of [[shadow,'a','Shadow'],[tony,'b','Tony'],[other,'c','Un autre chien']]) {
    assert.equal((await call(id,key,'register',{card:{id,name}})).status,200);
  }
  assert.equal((await call(shadow,'b','register',{card:{id:shadow,name:'Usurpé'}})).status,409);
  await call(tony,'b','invite',{target:shadow});
  assert.equal((await list(shadow,'a'))[0].incoming,true);
  await call(tony,'b','accept',{target:shadow});
  assert.equal((await list(shadow,'a'))[0].accepted,false);
  assert.equal((await call(shadow,'a','visibility',{target:tony,visible:true})).status,409);
  await call(shadow,'a','accept',{target:tony});
  assert.equal((await list(tony,'b'))[0].accepted,true);
  assert.equal((await list(tony,'b'))[0].acceptedAt,now);
  await call(shadow,'a','presence',{active:true});
  assert.equal((await list(tony,'b'))[0].walking,false);
  assert.equal((await call(shadow,'a','visibility',{target:tony,visible:true})).status,200);
  assert.equal((await list(tony,'b'))[0].walking,true);
  assert.deepEqual(await list(other,'c'),[]);
  assert.equal((await list(tony,'b',now+91_000))[0].walking,false);
  await call(shadow,'a','visibility',{target:tony,visible:false});
  assert.equal((await list(tony,'b'))[0].walking,false);
});
