const prefix='/api/live/v1';
const sessionId=/^[a-f0-9]{32}$/;
const token=/^[a-f0-9]{64}$/;
const boxPattern=/^[A-Za-z0-9_-]{40,640}$/;
const durations=new Set([15,30,60]);
const freshFor=75_000;

const hex=bytes=>Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
const secret=length=>hex(crypto.getRandomValues(new Uint8Array(length)));
const digest=async value=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value)));
const response=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}});
const missing=()=>response({error:'Ce partage est terminé ou indisponible.'},404);

function originAllowed(request) {
  const origin=request.headers.get('Origin');
  return !origin||[new URL(request.url).origin,'capacitor://localhost','https://localhost','http://localhost'].includes(origin);
}

function cors(request,result) {
  const origin=request.headers.get('Origin');
  if(!origin) return result;
  const headers=new Headers(result.headers);
  headers.set('Access-Control-Allow-Origin',origin);
  headers.set('Vary','Origin');
  headers.set('Access-Control-Allow-Headers','Authorization, Content-Type');
  headers.set('Access-Control-Allow-Methods','GET, POST, PATCH, DELETE, OPTIONS');
  return new Response(result.body,{status:result.status,headers});
}

async function body(request,limit=900) {
  if(request.headers.get('Content-Type')?.split(';')[0]!=='application/json') return null;
  const reader=request.body?.getReader();
  if(!reader) return null;
  const decoder=new TextDecoder();
  let text='', size=0;
  try {
    while(true) {
      const {value,done}=await reader.read();
      if(done) break;
      size+=value.byteLength;
      if(size>limit) {await reader.cancel();return null;}
      text+=decoder.decode(value,{stream:true});
    }
    return JSON.parse(text+decoder.decode());
  } catch {return null;}
}

async function create(request,db,now) {
  const duration=(await body(request))?.duration;
  if(!durations.has(duration)) return response({error:'Choisis une durée de partage.'},400);
  await db.prepare('DELETE FROM live_sessions WHERE expires_at <= ?').bind(now).run();
  const id=secret(16), owner=secret(32), invite=secret(32);
  const [ownerHash,inviteHash]=await Promise.all([digest(owner),digest(invite)]);
  const expires=now+duration*60_000;
  const saved=await db.prepare(`
    INSERT INTO live_sessions (id, owner_hash, invite_hash, expires_at)
    SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM live_sessions) < 500
  `).bind(id,ownerHash,inviteHash,expires).run();
  if(!saved.meta.changes) return response({error:'Le service de partage est occupé. Réessaie bientôt.'},503);
  return response({id,owner,invite,expires},201);
}

async function handle(request, db, path, now) {
  if(request.method==='OPTIONS') return new Response(null,{status:204});
  if(!db) return response({error:'Le service de partage est momentanément indisponible.'},503);
  if(path===prefix+'/health'&&request.method==='GET') {
    await db.prepare('SELECT id FROM live_sessions LIMIT 1').first();
    return response({available:true});
  }
  if(path===prefix+'/sessions'&&request.method==='POST') return create(request,db,now);
  if(!path.startsWith(prefix+'/sessions/')) return missing();
  const [id,action,extra]=path.slice((prefix+'/sessions/').length).split('/');
  if(!sessionId.test(id)||extra!==undefined) return missing();
  const auth=request.headers.get('Authorization')??'';
  const credential=auth.startsWith('Bearer ')?auth.slice(7):'';
  if(!token.test(credential)) return missing();
  const hash=await digest(credential);
  if(action==='join'&&request.method==='POST') {
    const viewer=secret(32), viewerHash=await digest(viewer);
    const joined=await db.prepare(`
      UPDATE live_sessions SET viewer_hash = ?, invite_hash = NULL
      WHERE id = ? AND invite_hash = ? AND viewer_hash IS NULL AND expires_at > ?
      RETURNING expires_at
    `).bind(viewerHash,id,hash,now).first();
    return joined?response({viewer,expires:joined.expires_at}):missing();
  }
  if(action!==undefined) return missing();
  if(request.method==='PATCH') {
    const box=(await body(request))?.box;
    if(typeof box!=='string'||!boxPattern.test(box)) return response({error:'Position illisible.'},400);
    const updated=await db.prepare(`
      UPDATE live_sessions SET box = ?, updated_at = ?
      WHERE id = ? AND owner_hash = ? AND expires_at > ?
      RETURNING expires_at
    `).bind(box,now,id,hash,now).first();
    return updated?response({expires:updated.expires_at}):missing();
  }
  if(request.method==='GET') {
    const row=await db.prepare(`
      SELECT expires_at, box, updated_at FROM live_sessions
      WHERE id = ? AND viewer_hash = ? AND expires_at > ?
    `).bind(id,hash,now).first();
    if(!row) return missing();
    const fresh=row.updated_at!==null&&row.updated_at>now-freshFor;
    return response({expires:row.expires_at,box:fresh?row.box:null,updated:fresh?row.updated_at:null});
  }
  if(request.method==='DELETE') {
    // Removing the row drops the shared position and both capabilities together.
    const removed=await db.prepare('DELETE FROM live_sessions WHERE id = ? AND owner_hash = ?').bind(id,hash).run();
    return removed.meta.changes?new Response(null,{status:204,headers:{'Cache-Control':'no-store'}}):missing();
  }
  return missing();
}

export async function liveRequest(request,db,now=Date.now()) {
  if(!originAllowed(request)) return response({error:'Origine du partage invalide.'},403);
  try {
    return cors(request,await handle(request,db,new URL(request.url).pathname,now));
  } catch {
    return cors(request,response({error:'Le service de partage est momentanément indisponible.'},503));
  }
}

export {body,cors,digest,originAllowed,response,secret,sessionId,token};
