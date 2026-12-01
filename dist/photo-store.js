export const PHOTO_ACCEPT='image/jpeg,image/png,image/webp';
export const PHOTO_MAX_BYTES=15*1024*1024;
const maxPixels=25_000_000;
const maxEdge=1600;
const maxHeader=1024*1024;
const outputType='image/jpeg';
const photoName='woof-photo.jpg';
const idPattern=/^[a-z0-9:_-]{1,96}$/i;

export function photoAccountKey(profile,{hosted=false}={}) {
  if (profile?.demo===true && hosted) return 'hosted:demo';
  const email=typeof profile?.email==='string' ? profile.email.trim().toLowerCase() : '';
  return email ? 'local:'+email : null;
}

function ascii(bytes,at,length) {
  return String.fromCharCode(...bytes.subarray(at,at+length));
}

function jpegSize(bytes,view) {
  let offset=2;
  while (offset+4<=bytes.length && bytes[offset]===255) {
    while (bytes[offset]===255) offset++;
    const marker=bytes[offset++];
    if (marker===0xd9 || marker===0xda || offset+2>bytes.length) break;
    if (marker===0xd8 || marker===0x01 || (marker>=0xd0 && marker<=0xd7)) continue;
    const length=view.getUint16(offset);
    if (length<2 || offset+length>bytes.length) break;
    const startOfFrame=marker>=0xc0 && marker<=0xcf && ![0xc4,0xc8,0xcc].includes(marker);
    if (startOfFrame && length>=8) return [view.getUint16(offset+5),view.getUint16(offset+3)];
    offset+=length;
  }
  return [];
}

function webpSize(bytes,view) {
  const chunk=ascii(bytes,12,4), size=view.getUint32(16,true);
  if (chunk==='VP8X' && size>=10 && bytes.length>=30 && !(bytes[20]&2)) {
    const dimension=at=>1+bytes[at]+bytes[at+1]*256+bytes[at+2]*65_536;
    return [dimension(24),dimension(27)];
  }
  if (chunk==='VP8L' && size>=5 && bytes[20]===0x2f && bytes.length>=25) {
    const packed=view.getUint32(21,true);
    return [(packed&0x3fff)+1,((packed>>>14)&0x3fff)+1];
  }
  if (chunk==='VP8 ' && size>=10 && bytes.length>=30 &&
      bytes[23]===0x9d && bytes[24]===0x01 && bytes[25]===0x2a) {
    return [view.getUint16(26,true)&0x3fff,view.getUint16(28,true)&0x3fff];
  }
  return [];
}

function checkDimensions(width,height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width<1 || height<1) {
    throw new Error('Le format de cette image est illisible.');
  }
  if (Math.max(width,height)>12_000 || width*height>maxPixels) {
    throw new Error('Cette photo dépasse 25 mégapixels. Essayez une version réduite.');
  }
}

export async function inspectPhoto(file) {
  if (!(file instanceof Blob) || file.size<1) throw new Error('Choisissez un fichier image.');
  if (file.size>PHOTO_MAX_BYTES) throw new Error('Cette photo dépasse la limite de 15 Mo.');
  const buffer=await file.slice(0,maxHeader).arrayBuffer();
  const bytes=new Uint8Array(buffer), view=new DataView(buffer);
  let type, dimensions;
  if (bytes[0]===255 && bytes[1]===216) {
    type='image/jpeg';
    dimensions=jpegSize(bytes,view);
  } else if (bytes.length>=24 && bytes[0]===137 && ascii(bytes,1,7)==='PNG\r\n\x1a\n' &&
      view.getUint32(8)===13 && ascii(bytes,12,4)==='IHDR') {
    type='image/png';
    dimensions=[view.getUint32(16),view.getUint32(20)];
  } else if (bytes.length>=20 && ascii(bytes,0,4)==='RIFF' && ascii(bytes,8,4)==='WEBP') {
    type='image/webp';
    dimensions=webpSize(bytes,view);
  } else throw new Error('Choisissez une photo au format JPEG, PNG ou WebP.');
  const [width,height]=dimensions;
  checkDimensions(width,height);
  return {type,width,height};
}

async function browserDecode(source) {
  if (typeof globalThis.createImageBitmap==='function') {
    try {
      const bitmap=await globalThis.createImageBitmap(source,{imageOrientation:'from-image'});
      return {image:bitmap,width:bitmap.width,height:bitmap.height,release:()=>bitmap.close()};
    } catch {
      // Some image decoders are available only through an HTML image element.
    }
  }
  if (typeof globalThis.Image!=='function') throw new Error('Le navigateur ne peut pas ouvrir cette image.');
  const url=URL.createObjectURL(source);
  try {
    const image=new Image();
    await new Promise((resolve,reject)=>{
      image.onload=resolve;
      image.onerror=()=>reject(new Error('Le navigateur ne peut pas ouvrir cette image.'));
      image.src=url;
    });
    return {image,width:image.naturalWidth,height:image.naturalHeight,release:()=>URL.revokeObjectURL(url)};
  } catch(error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

const makeCanvas=()=>document.createElement('canvas');

export async function preparePhoto(file,{decode=browserDecode,canvasFactory=makeCanvas}={}) {
  const {type}=await inspectPhoto(file);
  const source=file.slice(0,file.size,type);
  const decoded=await decode(source);
  let canvas;
  try {
    checkDimensions(decoded.width,decoded.height);
    const scale=Math.min(1,maxEdge/Math.max(decoded.width,decoded.height));
    const width=Math.max(1,Math.round(decoded.width*scale));
    const height=Math.max(1,Math.round(decoded.height*scale));
    canvas=canvasFactory();
    canvas.width=width;
    canvas.height=height;
    const context=canvas.getContext('2d');
    if (!context) throw new Error('Le traitement des photos est indisponible dans ce navigateur.');
    context.fillStyle='#fff';
    context.fillRect(0,0,width,height);
    context.drawImage(decoded.image,0,0,width,height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,outputType,.83));
    if (!blob || blob.type!==outputType || !blob.size) throw new Error('Impossible de préparer cette photo.');
    return {blob,type:blob.type,width,height,bytes:blob.size};
  } finally {
    decoded.release();
    if (canvas) canvas.width=canvas.height=1;
  }
}

function accountScope(scope) {
  if (typeof scope!=='string' || !scope || scope.length>320) throw new Error('Ouvrez votre profil pour accéder à vos photos.');
  return scope;
}

function dogIdentifier(value) {
  if (value===null) return null;
  const id=typeof value==='string' && /^[1-9]\d*$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(id) || id<1) throw new Error('Ce chien est introuvable.');
  return id;
}

function identifier(value) {
  if (typeof value!=='string' || !idPattern.test(value)) throw new Error('Identifiant de photo ou de promenade invalide.');
  return value;
}

function filters({dogId,walkId}={}) {
  const dog=dogId===undefined ? undefined : dogIdentifier(dogId);
  const walk=walkId===undefined || walkId===null ? walkId : identifier(walkId);
  return {dog,walk};
}

function matches(record,filter) {
  return (filter.dog===undefined || record.dogId===filter.dog) &&
    (filter.walk===undefined || record.walkId===filter.walk);
}

function query(store,scope,filter) {
  if (filter.walk) return [store.index('by-walk'),[scope,filter.walk]];
  if (filter.dog) return [store.index('by-dog'),[scope,filter.dog]];
  return [store.index('by-scope'),scope];
}

function publicPhoto({scope,...photo}) {
  return photo;
}

function randomId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('');
}

function readFailure(error) {
  if (error?.name==='QuotaExceededError') return new Error('L’espace de stockage du navigateur est plein.');
  return new Error('Le stockage local des photos est indisponible.',{cause:error});
}

export function createPhotoStore({
  indexedDB=globalThis.indexedDB,name='woof-photos-v1',compress=preparePhoto,clock=Date.now,makeId=randomId,
}={}) {
  let opening;
  const pending=new Set();

  function open() {
    if (!indexedDB) return Promise.reject(readFailure());
    if (opening) return opening;
    opening=new Promise((resolve,reject)=>{
      const request=indexedDB.open(name,1);
      let blocked=false;
      request.onupgradeneeded=()=>{
        const store=request.result.createObjectStore('photos',{keyPath:'id'});
        store.createIndex('by-scope','scope');
        store.createIndex('by-dog',['scope','dogId']);
        store.createIndex('by-walk',['scope','walkId']);
      };
      request.onsuccess=()=>{
        const db=request.result;
        if (blocked) {db.close();return;}
        db.onversionchange=()=>{db.close();opening=undefined;};
        resolve(db);
      };
      request.onerror=()=>reject(readFailure(request.error));
      request.onblocked=()=>{
        blocked=true;
        reject(new Error('Une autre page WOOF bloque le stockage des photos. Fermez-la et réessayez.'));
      };
    }).catch(error=>{opening=undefined;throw error;});
    return opening;
  }

  async function transaction(mode,action) {
    const db=await open();
    return new Promise((resolve,reject)=>{
      let tx;
      try { tx=db.transaction('photos',mode); }
      catch(error) { reject(readFailure(error));return; }
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(readFailure(tx.error));
      tx.onerror=event=>reject(readFailure(event.target.error ?? tx.error));
      try { action(tx.objectStore('photos'),value=>{result=value;}); }
      catch(error) {tx.abort();reject(readFailure(error));}
    });
  }

  function visitOwned(store,scope,filter,fn,done) {
    const [index,key]=query(store,scope,filter);
    const request=index.openCursor(key);
    request.onsuccess=()=>{
      const cursor=request.result;
      if (!cursor) {done();return;}
      const record=cursor.value;
      if (record.scope===scope && matches(record,filter)) fn(cursor);
      cursor.continue();
    };
  }

  async function listPhotos(scope,options) {
    accountScope(scope);
    const filter=filters(options);
    return transaction('readonly',(store,finish)=>{
      const photos=[];
      visitOwned(store,scope,filter,cursor=>photos.push(publicPhoto(cursor.value)),()=>{
        finish(photos.sort((a,b)=>b.createdAt-a.createdAt || b.id.localeCompare(a.id)));
      });
    });
  }

  async function getPhoto(scope,id) {
    accountScope(scope);
    identifier(id);
    return transaction('readonly',(store,finish)=>{
      const request=store.get(id);
      request.onsuccess=()=>finish(request.result?.scope===scope ? publicPhoto(request.result) : null);
    });
  }

  async function addPhoto(scope,file,{dogId=null,walkId=null,replace=false}={}) {
    accountScope(scope);
    const filter=filters({dogId,walkId});
    const write={scope,dogId:filter.dog,walkId:filter.walk,cancelled:false};
    pending.add(write);
    try {
      const image=await compress(file);
      if (write.cancelled) throw new Error('Cette photo n’a pas été enregistrée.');
      const record={
        ...image,id:identifier(makeId()),scope,dogId:filter.dog,
        walkId:filter.walk,createdAt:clock(),
      };
      return await transaction('readwrite',(store,finish)=>{
        const save=()=>{store.add(record);finish(publicPhoto(record));};
        if (replace) visitOwned(store,scope,filter,cursor=>cursor.delete(),save);
        else save();
      });
    } finally {
      pending.delete(write);
    }
  }

  async function restorePhotos(scope,photos) {
    accountScope(scope);
    const counts={photos:0,kept:0};
    if(!photos.length) return counts;
    return transaction('readwrite',(store,finish)=>{
      const portraits=new Set();
      visitOwned(store,scope,{walk:null},cursor=>portraits.add(cursor.value.dogId),()=>{
        // The index read and all additions share a write transaction with normal photo edits.
        for(const photo of photos) {
          const request=store.get(photo.id);
          request.onsuccess=()=>{
            if(request.result||(photo.walkId===null&&portraits.has(photo.dogId))) {
              counts.kept++;
              return;
            }
            store.add({...photo,scope});
            if(photo.walkId===null) portraits.add(photo.dogId);
            counts.photos++;
          };
        }
        finish(counts);
      });
    });
  }

  async function deletePhoto(scope,id) {
    accountScope(scope);
    identifier(id);
    return transaction('readwrite',(store,finish)=>{
      const request=store.get(id);
      request.onsuccess=()=>{
        const owned=request.result?.scope===scope;
        if (owned) store.delete(id);
        finish(owned);
      };
    });
  }

  async function clearPhotos(scope,options) {
    accountScope(scope);
    const filter=filters(options);
    for (const write of pending) {
      if (write.scope===scope && matches(write,filter)) write.cancelled=true;
    }
    return transaction('readwrite',(store,finish)=>{
      let removed=0;
      visitOwned(store,scope,filter,cursor=>{cursor.delete();removed++;},()=>finish(removed));
    });
  }

  return {listPhotos,getPhoto,addPhoto,restorePhotos,deletePhoto,clearPhotos};
}

export const {listPhotos,getPhoto,addPhoto,restorePhotos,deletePhoto,clearPhotos}=createPhotoStore();

// Keep one URL manager per displayed view, then clear it on rerender, logout or unmount.
export function createPhotoUrls(urls=globalThis.URL) {
  const entries=new Map();
  function revoke(id) {
    if (!entries.has(id)) return;
    urls.revokeObjectURL(entries.get(id));
    entries.delete(id);
  }
  return {
    url(photo){
      if (!entries.has(photo.id)) entries.set(photo.id,urls.createObjectURL(photo.blob));
      return entries.get(photo.id);
    },
    revoke,
    clear(){for (const id of entries.keys()) revoke(id);},
  };
}

export async function sharePhoto(photo,{
  platform=globalThis.navigator,document=globalThis.document,urls=globalThis.URL,
  defer=callback=>setTimeout(callback,30_000),
}={}) {
  if (!(photo?.blob instanceof Blob) || photo.blob.type!==outputType) {
    throw new Error('Cette photo est indisponible.');
  }
  const file=new File([photo.blob],photoName,{type:outputType,lastModified:0});
  const data={files:[file]};
  if (typeof platform?.share==='function') {
    try {
      if (platform.canShare?.(data)) {
        await platform.share(data);
        return 'shared';
      }
    } catch(error) {
      if (error?.name==='AbortError') return 'cancelled';
    }
  }
  if (!document) throw new Error('Le téléchargement est indisponible dans ce navigateur.');
  const url=urls.createObjectURL(photo.blob);
  try {
    const link=document.createElement('a');
    link.href=url;
    link.download=photoName;
    document.body?.append(link);
    try {link.click();}
    finally {link.remove();}
  } finally {
    defer(()=>urls.revokeObjectURL(url));
  }
  return 'downloaded';
}
