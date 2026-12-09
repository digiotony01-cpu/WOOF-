import {listPhotos,photoAccountKey} from './photo-store.js?v=48';
import {recordedDistance} from './footprint.js?v=48';
import {demoApi,localProfileKey} from './demo.js?v=63';

let opening;
function openTracks() {
  if(opening) return opening;
  opening=new Promise((resolve,reject)=>{
    const request=indexedDB.open('woof-tracks-v1',1);
    let blocked=false;
    request.onupgradeneeded=()=>request.result.createObjectStore('tracks');
    request.onblocked=()=>{blocked=true;reject(new Error('Un autre onglet bloque le stockage des trajets.'));};
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      if(blocked) {db.close();return;}
      db.onversionchange=()=>{db.close();opening=undefined;};
      resolve(db);
    };
  }).catch(error=>{opening=undefined;throw error;});
  return opening;
}

async function transaction(mode, action) {
  const db=await openTracks();
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('tracks',mode);
    let result;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(tx.error??new Error('Stockage des trajets interrompu.'));
    try {result=action(tx.objectStore('tracks'));}
    catch(error) {tx.abort();reject(error);}
  });
}

function state() {
  return JSON.parse(localStorage.getItem(localProfileKey)||'null');
}

function eraseTracks(refs) {
  if(!refs.length) return;
  return transaction('readwrite',store=>{
    for(const ref of refs) store.delete(ref);
  });
}

async function storeTracks(walks) {
  const prepared=walks.filter(walk=>walk?.points?.length).map(walk=>{
    const {points,...rest}=walk;
    return {points,summary:{...rest,trackRef:crypto.randomUUID(),pointCount:points.length,trackDistance:recordedDistance(points)}};
  });
  if(prepared.length) await transaction('readwrite',store=>{
    for(const {points,summary} of prepared) store.add(points,summary.trackRef);
  });
  return prepared.map(({summary})=>summary);
}

async function restoreTracks(walks) {
  if(!walks.some(walk=>walk.trackRef)) return walks;
  const requests=await transaction('readonly',store=>walks.map(walk=>walk.trackRef&&store.get(walk.trackRef)));
  return walks.map((walk,index)=>{
    if(!walk.trackRef) return walk;
    const {trackRef,pointCount,trackDistance,...summary}=walk;
    const points=requests[index].result;
    if(!Array.isArray(points)||points.length!==pointCount) {
      throw new Error('Un trajet du carnet est inaccessible sur cet appareil.');
    }
    return {...summary,points};
  });
}

async function commitTracks(prepared,commit) {
  let result;
  try {result=commit();}
  finally {
    const used=new Set(state()?.walks.map(walk=>walk.trackRef));
    await eraseTracks(prepared.map(walk=>walk.trackRef).filter(ref=>!used.has(ref)))?.catch(()=>{});
  }
  return result;
}

async function migrateTracks() {
  const old=state()?.walks.filter(walk=>!walk.trackRef&&walk.points?.length)??[];
  if(!old.length) return;
  const prepared=await storeTracks(old);
  await commitTracks(prepared,()=>demoApi('walks/archive','PATCH',prepared));
}

export async function localWalkApi(path,method,data) {
  if(!globalThis.indexedDB) return demoApi(path,method,data);
  if(path==='me'&&method==='GET') {
    // Keep an older carnet usable if the browser blocks IndexedDB.
    await migrateTracks().catch(()=>{});
  } else if(path==='walks'&&method==='POST') {
    const [prepared]=await storeTracks([data]).catch(()=>[]);
    if(prepared) return commitTracks([prepared],()=>demoApi(path,method,prepared));
  } else if(path==='backup/import'&&method==='POST') {
    const previous=state();
    const existing=new Set(previous?.walks.map(walk=>walk.id));
    if(previous?.draft) existing.add(previous.draft.id);
    const prepared=await storeTracks(data.walks.filter(walk=>!existing.has(walk.id))).catch(()=>[]);
    const summaries=new Map(prepared.map(walk=>[walk.id,walk]));
    return commitTracks(prepared,()=>demoApi(path,method,{...data,walks:data.walks.map(walk=>summaries.get(walk.id)??walk)}));
  } else if(path==='rewards/claim'&&method==='POST'&&data?.key?.startsWith('trophy@photos-')) {
    const profile=state();
    const photos=await listPhotos(photoAccountKey(profile,{hosted:true}));
    return demoApi(path,method,{key:data.key,photos});
  } else if(path==='backup/export'&&method==='GET') {
    const backup=demoApi(path,method,data);
    backup.profile.walks=await restoreTracks(backup.profile.walks);
    return backup;
  } else if(path.startsWith('walks/')&&method==='GET') {
    const [walk]=await restoreTracks([demoApi(path,method,data)]);
    return walk;
  } else if(path.startsWith('walks/')&&method==='DELETE') {
    const {trackRef}=demoApi(path,'GET');
    const result=demoApi(path,method,data);
    if(trackRef) await eraseTracks([trackRef]);
    return result;
  } else if(path==='me'&&method==='DELETE') {
    const clearing=transaction('readwrite',store=>store.clear());
    if(state()?.walks.some(walk=>walk.trackRef)) await clearing;
    else await clearing.catch(()=>{});
  }
  return demoApi(path,method,data);
}
