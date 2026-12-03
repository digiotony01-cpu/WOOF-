import assert from 'node:assert/strict';
import test from 'node:test';
import {createBackup,mergeBackup,parseBackup} from '../dist/backup.js';
import {includeBackupPhotos,matchBackupPhotos} from '../dist/backup-photos.js';
import {demoApi,localProfileKey} from '../dist/demo.js';
import {savedOutingsKey} from '../dist/favorites.js';

const time=Date.parse('2026-03-16T12:00:00Z');
const firstIdentity='db114ccb-fba8-4efb-9506-ed8748a0d6ed';
const otherIdentity='15bec22b-0b0d-437c-ab2c-4c45c7513c49';
const dog=(name,socialId)=>({id:1,name,avatar:'sun',socialId});
const walk=(id,mode='gps')=>({id,dog:1,started:time,ended:time+5_000,mode,elapsed:5000,meters:20,
  points:[{lat:46,lng:6,t:time},{lat:46.00017,lng:6,t:time+5000}]});
const profile=(name,identity)=>({demo:true,dogs:[dog(name,identity)],walks:[],friends:[],markLog:[],claims:[],draft:null});

test('a backup preserves completed tracks and excludes the active draft',async()=>{
  const current=profile('Tan',firstIdentity);
  const territoryPoints=[{lat:46,lng:6},{lat:46.001,lng:6,diameter:50}];
  current.walks=[{...walk('done'),territoryPoints}];
  current.draft=walk('pending');
  const file=createBackup(current,['parc-des-evaux'],time);
  const decoded=await parseBackup(JSON.stringify(file));
  assert.equal(decoded.walks.length,1);
  assert.equal(decoded.walks[0].id,'done');
  assert.equal(decoded.walks[0].points[1].lat,46.00017);
  assert.equal(decoded.walks[0].mode,'gps');
  assert.deepEqual(decoded.walks[0].territoryPoints,territoryPoints);
  assert.deepEqual(decoded.savedOutings,['parc-des-evaux']);
  assert.equal(file.profile.draft,undefined);
});

test('fusion keeps local records, remaps another dog’s walks and friends, and is repeatable',async()=>{
  const destination=profile('Moka',firstIdentity);
  destination.walks=[walk('existing')];
  destination.draft={...walk('in-progress'),ended:undefined};
  destination.rewards={awards:['first-walk'],equipped:null};
  const source=profile('Tan',otherIdentity);
  source.walks=[walk('new'),walk('in-progress')];
  source.rewards={awards:['first-walk','weekly-walk@1773619200000'],equipped:'compass'};
  source.friends=[{dogId:1,friend:{id:'e3b08f01-1633-4fef-ae8a-9a9aac87c847',name:'Pablo'}}];
  const saved=['parc-des-evaux'];
  const archive=await parseBackup(JSON.stringify(createBackup(source,['montsouris'],time)));
  const result=mergeBackup(destination,archive,saved);
  assert.deepEqual(result.counts,{dogs:1,walks:1,walkEdits:0,friends:1,favorites:1});
  assert.equal(result.profile.dogs[0],destination.dogs[0]);
  assert.equal(result.profile.walks.find(item=>item.id==='new').dog,2);
  assert.equal(result.profile.friends[0].dogId,2);
  assert.equal(result.profile.draft,destination.draft);
  assert.deepEqual(result.profile.rewards,{awards:['first-walk','weekly-walk@1773619200000'],equipped:'compass'});
  const twice=mergeBackup(result.profile,archive,result.profile.savedOutings);
  assert.deepEqual(twice.counts,{dogs:0,walks:0,walkEdits:0,friends:0,favorites:0});
  assert.deepEqual(twice.profile,result.profile);
});

test('legacy exports are recognized with a stable identity and invalid GPS is rejected',async()=>{
  const old=profile('Tan',undefined);
  old.walks=[{...walk('old'),mode:undefined}];
  const one=await parseBackup(JSON.stringify(old)), two=await parseBackup(JSON.stringify(old));
  assert.equal(one.dogs[0].socialId,two.dogs[0].socialId);
  assert.equal(one.walks[0].mode,'simulation');
  old.walks[0].points[0].lat=100;
  await assert.rejects(parseBackup(JSON.stringify(old)),/tracé GPS/);
  await assert.rejects(parseBackup('{"walks": []}'),/sauvegarde WOOF/);
});

test('one API write preserves imported favorites from the legacy key and survives a quota refusal',async()=>{
  const records=new Map([[savedOutingsKey,'["parc-des-evaux"]']]);
  let reject=false;
  globalThis.localStorage={
    getItem:key=>records.get(key)??null,
    setItem:(key,value)=>{if(reject) throw new DOMException('Full','QuotaExceededError');records.set(key,value);},
    removeItem:key=>records.delete(key),
  };
  const src=profile('Tan',otherIdentity);
  src.walks=[walk('record')];
  const archive=await parseBackup(JSON.stringify(createBackup(src,['montsouris'],time)));
  reject=true;
  assert.throws(()=>demoApi('backup/import','POST',archive),error=>error.name==='QuotaExceededError');
  assert.equal(records.has(localProfileKey),false);
  assert.deepEqual(demoApi('saved-outings','GET'),['parc-des-evaux']);
  reject=false;
  const result=demoApi('backup/import','POST',archive);
  assert.equal(result.profile.dogs.length,1);
  assert.equal(result.profile.walks.length,1);
  assert.deepEqual(demoApi('saved-outings','GET'),['parc-des-evaux','montsouris']);
  assert.equal(demoApi('backup/export','GET').profile.savedOutings.length,2);
  assert.deepEqual(demoApi('saved-outings','PATCH',{ids:['montsouris']}),['montsouris']);
  assert.deepEqual(demoApi('saved-outings','GET'),['montsouris']);
  assert.deepEqual(demoApi('backup/import','POST',archive).counts,{dogs:0,walks:0,walkEdits:0,friends:0,favorites:0,points:0});
});

test('a newer walk title and favorite survive export and merge without replacing the local track',async()=>{
  const destination=profile('Tan',firstIdentity);
  destination.walks=[{...walk('existing'),title:'Le parc',favorite:true,editedAt:time}];
  const source=profile('Tan',firstIdentity);
  source.walks=[{...walk('existing'),title:'  Tour   du lac 🐾 ',favorite:false,editedAt:time+1,points:[]}];
  const backup=await parseBackup(JSON.stringify(createBackup(source,[],time+1)));
  const result=mergeBackup(destination,backup,[]);
  assert.equal(result.counts.walkEdits,1);
  assert.equal(result.counts.walks,0);
  assert.deepEqual(result.profile.walks,[{...destination.walks[0],title:'Tour du lac 🐾',favorite:false,editedAt:time+1}]);
  assert.equal(mergeBackup(result.profile,backup,[]).counts.walkEdits,0);
  const old=await parseBackup(JSON.stringify(createBackup(destination,[],time+2)));
  assert.equal(mergeBackup(result.profile,old,[]).profile.walks[0].favorite,false);
  assert.equal(mergeBackup(destination,{...backup,dogs:[dog('Moka',otherIdentity)]},[]).counts.walkEdits,0);
});

test('editing the carnet leaves the route unchanged and stores deliberate removal of a title',()=>{
  const own=profile('Tan',firstIdentity);
  own.walks=[{...walk('done'),routeName:'Parcours du parc'}];
  let contents=JSON.stringify(own);
  globalThis.localStorage={getItem:()=>contents,setItem:(_,value)=>{contents=value;}};
  const [named]=demoApi('walks/done','PATCH',{title:'Le lac',favorite:true,routeName:'Supplanté',meters:0}).walks;
  const [cleared]=demoApi('walks/done','PATCH',{title:'   '}).walks;
  assert.deepEqual(named,{...own.walks[0],title:'Le lac',favorite:true,editedAt:named.editedAt});
  assert.equal(cleared.title,'');
  assert.equal(cleared.favorite,true);
  assert.ok(cleared.editedAt>named.editedAt);
});

// A JPEG start-of-frame header with a 2 × 1 image for the header inspection tests.
const photoBlob=new Blob([Uint8Array.of(255,216,255,192,0,8,8,0,1,0,2,1,255,217)],{type:'image/jpeg'});
const photo=(id,walkId=null)=>({id,walkId,dogId:1,createdAt:time,blob:photoBlob});

test('a photo backup transfers portraits and completed walk images to the remapped dog',async()=>{
  const source=profile('Tan',otherIdentity);
  source.walks=[walk('new')];
  source.draft=walk('pending');
  const destination=profile('Moka',firstIdentity);
  const archive=await includeBackupPhotos(createBackup(source,[],time),[
    photo('portrait'),photo('walk-image','new'),photo('draft-image','pending'),
  ]);
  assert.equal(archive.version,2);
  assert.deepEqual(archive.photos.map(item=>item.id),['portrait','walk-image']);
  const backup=await parseBackup(JSON.stringify(archive));
  const {profile:merged,dogIds}=mergeBackup(destination,backup,[]);
  const restored=matchBackupPhotos(backup,merged,dogIds);
  assert.deepEqual(restored.map(({dogId,walkId})=>[dogId,walkId]),[[2,null],[2,'new']]);
  assert.equal(restored[1].width,2);
  assert.deepEqual(await restored[1].blob.bytes(),await photoBlob.bytes());
  destination.walks=[walk('new')];
  const conflict=mergeBackup(destination,backup,[]);
  assert.deepEqual(matchBackupPhotos(backup,conflict.profile,conflict.dogIds).map(item=>item.id),['portrait']);
});

test('a corrupt, duplicate or orphaned photo is rejected before any restore',async()=>{
  const source=profile('Tan',otherIdentity);
  source.walks=[walk('new')];
  const base=await includeBackupPhotos(createBackup(source,[],time),[photo('pic','new')]);
  const item=base.photos[0];
  for(const photos of [[{...item,data:'SGVsbG8='}],[item,item],[{...item,walkId:'unknown'}]]) {
    await assert.rejects(parseBackup(JSON.stringify({...base,photos})),/photo de cette sauvegarde/);
  }
  await assert.rejects(includeBackupPhotos(createBackup(source,[],time),Array(501).fill(photo('pic'))),/500 photos/);
});

test('a photo taken before choosing a dog survives backup and later assignment',async()=>{
  const source=profile('Tan',otherIdentity);
  source.walks=[{...walk('solo'),dog:null}];
  const savedPhoto={...photo('scene','solo'),dogId:null};
  const archive=await includeBackupPhotos(createBackup(source,[],time),[savedPhoto]);
  const backup=await parseBackup(JSON.stringify(archive));
  assert.equal(backup.photos[0].dogId,null);
  assert.equal(matchBackupPhotos(backup,source,{})[0].dogId,null);
  source.walks[0].dog=1;
  assert.equal(matchBackupPhotos(backup,source,{})[0].dogId,1);
  const assigned=await includeBackupPhotos(createBackup(source,[],time),[savedPhoto]);
  assert.equal((await parseBackup(JSON.stringify(assigned))).photos[0].dogId,1);
});
