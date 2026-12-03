import {body,cors,digest,originAllowed,response,secret,sessionId,token} from './live.js';
import {outings} from '../dist/outings.js';

const experiencePrefix='/api/experiences/v1';
const dayMs=86_400_000;
const observationFields=new Set(['calm','busy','shade','sun','water','dry','wide','narrow']);
const sensoryPlaces=new Set(outings.filter(outing=>outing.dogAccessDocumented).map(outing=>outing.id));
const cipherPattern=/^[A-Za-z0-9_-]{40,44000}$/;
const localHour=new Intl.DateTimeFormat('fr-FR',{hour:'numeric',hourCycle:'h23',timeZone:'Europe/Paris'});
const localDate=new Intl.DateTimeFormat('fr-FR',{year:'numeric',month:'numeric',day:'numeric',timeZone:'Europe/Paris'});
const relayUnavailable=()=>response({error:'Ce relais est introuvable ou a expiré.'},404);

async function observations(request,db,now) {
  const parts=Object.fromEntries(localDate.formatToParts(now).map(({type,value})=>[type,Number(value)]));
  const day=Date.UTC(parts.year,parts.month-1,parts.day)/dayMs;
  if(request.method==='GET') {
    const ids=[...new Set((new URL(request.url).searchParams.get('places')??'').split(','))];
    if(ids.length>24||ids.some(id=>!sensoryPlaces.has(id))) return response({error:'Choisis un repère de la carte.'},400);
    const placeholders=ids.map(()=>'?').join(',');
    const notes=await db.prepare(`SELECT place, value, slot, COUNT(*) AS count, MAX(day) AS day
      FROM woof_observations WHERE day >= ? AND place IN (${placeholders})
      GROUP BY place, value, slot ORDER BY day DESC`).bind(day-27,...ids).all();
    return response({notes:notes.results});
  }
  if(request.method!=='POST') return response({error:'Action indisponible.'},405);
  const {place,value,device}=await body(request)??{};
  if(typeof device!=='string'||!token.test(device)||!sensoryPlaces.has(place)||!observationFields.has(value)) {
    return response({error:'Observation incomplète.'},400);
  }
  const hour=Number(localHour.formatToParts(now).find(part=>part.type==='hour')?.value);
  const slot=hour<12?'morning':hour<18?'afternoon':'evening';
  const category=[['calm','busy'],['shade','sun'],['water','dry'],['wide','narrow']].findIndex(pair=>pair.includes(value));
  const actor=await digest(day+device);
  await db.prepare('DELETE FROM woof_observations WHERE day < ?').bind(day-27).run();
  await db.prepare(`INSERT INTO woof_observations (place, category, slot, value, day, actor)
    SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM woof_observations WHERE day = ?) < 1000
    AND (SELECT COUNT(*) FROM woof_observations WHERE actor = ?) < 24
    ON CONFLICT(place, category, slot, actor) DO UPDATE SET value=excluded.value`)
    .bind(place,category,slot,value,day,actor,day,actor).run().then(result=>{
      if(!result.meta.changes) throw new RangeError('observation limit');
    });
  return response({saved:true},201);
}

async function createRelay(request,db,now) {
  const {chapter,box}=await body(request,45_000)??{};
  if(!['pause','flair','horizon'].includes(chapter)||typeof box!=='string'||!cipherPattern.test(box)) {
    return response({error:'Le premier chapitre est incomplet.'},400);
  }
  const id=secret(16), owner=secret(32), invite=secret(32), expires=now+7*dayMs;
  const [ownerHash,inviteHash]=await Promise.all([digest(owner),digest(invite)]);
  await db.prepare('DELETE FROM woof_relays WHERE expires_at <= ?').bind(now).run();
  const inserted=await db.prepare(`INSERT INTO woof_relays (id, owner_hash, invite_hash, chapter, first_box, expires_at)
    SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM woof_relays) < 1200`)
    .bind(id,ownerHash,inviteHash,chapter,box,expires).run();
  return inserted.meta.changes?response({id,owner,invite,expires},201):response({error:'Les relais sont momentanément complets.'},503);
}

async function relay(request,db,path,now) {
  if(path===experiencePrefix+'/relays'&&request.method==='POST') return createRelay(request,db,now);
  const id=path.slice((experiencePrefix+'/relays/').length);
  const credential=request.headers.get('Authorization')?.match(/^Bearer ([a-f0-9]{64})$/)?.[1];
  if(!sessionId.test(id)||!credential) return relayUnavailable();
  const hash=await digest(credential);
  if(request.method==='GET') {
    const found=await db.prepare(`SELECT chapter, first_box AS first, second_box AS second, expires_at AS expires FROM woof_relays
      WHERE id=? AND expires_at>? AND (owner_hash=? OR invite_hash=?)`).bind(id,now,hash,hash).first();
    return found?response(found):relayUnavailable();
  }
  if(request.method==='PATCH') {
    const {box}=await body(request,45_000)??{};
    if(typeof box!=='string'||!cipherPattern.test(box)) return response({error:'Le deuxième chapitre est incomplet.'},400);
    const saved=await db.prepare(`UPDATE woof_relays SET second_box=? WHERE id=? AND invite_hash=? AND expires_at>? AND second_box IS NULL`)
      .bind(box,id,hash,now).run();
    return saved.meta.changes?response({saved:true}):response({error:'Ce relais est déjà complété ou indisponible.'},409);
  }
  if(request.method==='DELETE') {
    const deleted=await db.prepare('DELETE FROM woof_relays WHERE id=? AND owner_hash=?').bind(id,hash).run();
    return deleted.meta.changes?response({removed:true}):relayUnavailable();
  }
  return relayUnavailable();
}

export async function experiencesRequest(request,db,now=Date.now()) {
  if(!originAllowed(request)) return response({error:'Origine invalide.'},403);
  try {
    const path=new URL(request.url).pathname;
    if(request.method==='OPTIONS') return cors(request,new Response(null,{status:204}));
    if(!db) return cors(request,response({error:'Service momentanément indisponible.'},503));
    if(path===experiencePrefix+'/senses') return cors(request,await observations(request,db,now));
    if(path===experiencePrefix+'/relays'||path.startsWith(experiencePrefix+'/relays/')) return cors(request,await relay(request,db,path,now));
    return cors(request,response({error:'Action inconnue.'},404));
  } catch(error) {
    return cors(request,error instanceof RangeError?response({error:'Limite de contributions atteinte. Réessaie demain.'},429):
      response({error:'Service momentanément indisponible.'},503));
  }
}
