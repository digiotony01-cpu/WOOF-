import {body,cors,digest,originAllowed,response,token} from './live.js';

const territoryLife = 7*86_400_000;
const territoryPath = '/api/territories/v1/marks';
const territoryId = /^[a-f0-9-]{36}$/;

function territoryCoordinate(lat,lng) {
  return Number.isFinite(lat)&&Math.abs(lat)<=89&&Number.isFinite(lng)&&Math.abs(lng)<=180;
}

async function nearTerritories(db,lat,lng,radius,now) {
  const dLat=radius/111_195;
  const dLng=dLat/Math.cos(lat*Math.PI/180);
  const rows=await db.prepare(`SELECT id, actor, lat, lng, diameter, expires_at FROM woof_public_marks
    WHERE expires_at>? AND lat BETWEEN ? AND ?
    AND (lng BETWEEN ? AND ? OR lng BETWEEN ? AND ?)
    ORDER BY expires_at DESC LIMIT 300`).bind(now,lat-dLat,lat+dLat,lng-dLng,lng+dLng,
      lng>0?lng-dLng-360:lng-dLng+360,lng>0?lng+dLng-360:lng+dLng+360).all();
  return rows.results;
}

export async function territoriesRequest(request,db,now=Date.now()) {
  if(!originAllowed(request)) return response({error:'Origine invalide.'},403);
  const url=new URL(request.url);
  const reply=(value,status)=>cors(request,response(value,status));
  if(request.method==='OPTIONS') return cors(request,new Response(null,{status:204}));
  if(url.pathname!==territoryPath) return reply({error:'Action inconnue.'},404);
  if(!db) return reply({error:'Territoires momentanément indisponibles.'},503);
  const credential=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  try {
    const actor=typeof credential==='string'&&token.test(credential)?await digest(credential):null;
    if(request.method==='GET') {
      const lat=Number(url.searchParams.get('lat')),lng=Number(url.searchParams.get('lng'));
      if(!url.searchParams.has('lat')||!url.searchParams.has('lng')||!territoryCoordinate(lat,lng)) return reply({error:'Position invalide.'},400);
      const rows=await nearTerritories(db,lat,lng,2500,now);
      const owners=new Map(await Promise.all([...new Set(rows.map(row=>row.actor))].map(async id=>[id,(await digest('territory-display:'+id)).slice(0,20)])));
      return reply({marks:rows.map(({id,actor:owner,expires_at,...mark})=>({id,...mark,at:expires_at-territoryLife,mine:owner===actor,owner:owners.get(owner)}))});
    }
    if(request.method!=='POST') return reply({error:'Action indisponible.'},405);
    const {id,lat,lng,diameter}=await body(request)??{};
    if(!actor||typeof id!=='string'||!territoryId.test(id)||!territoryCoordinate(lat,lng)||![10,50,100,150].includes(diameter)) {
      return reply({error:'Marquage invalide.'},400);
    }
    const previous=await db.prepare('SELECT actor, contested, expires_at FROM woof_public_marks WHERE id=? AND expires_at>?').bind(id,now).first();
    if(previous) return previous.actor===actor?reply({contested:Boolean(previous.contested),at:previous.expires_at-territoryLife}):reply({error:'Marquage déjà utilisé.'},409);
    const rows=await nearTerritories(db,lat,lng,150,now);
    const contested=rows.some(row=>row.actor!==actor&&Math.hypot((row.lat-lat)*111_195,
      (((row.lng-lng+540)%360)-180)*111_195*Math.cos(lat*Math.PI/180))<(diameter+row.diameter)/2);
    await db.prepare('DELETE FROM woof_public_marks WHERE expires_at<=?').bind(now).run();
    const result=await db.prepare(`INSERT INTO woof_public_marks (id, actor, lat, lng, diameter, contested, expires_at)
      SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM woof_public_marks WHERE actor=?)<150
      AND (SELECT COUNT(*) FROM woof_public_marks)<15000 ON CONFLICT(id) DO NOTHING`)
      .bind(id,actor,lat,lng,diameter,Number(contested),now+territoryLife,actor).run();
    if(!result.meta.changes) {
      const existing=await db.prepare('SELECT actor, contested, expires_at FROM woof_public_marks WHERE id=?').bind(id).first();
      return existing?.actor===actor?reply({contested:Boolean(existing.contested),at:existing.expires_at-territoryLife}):reply({error:'Limite de marquages publics atteinte.'},429);
    }
    return reply({contested,at:now},201);
  } catch {
    return reply({error:'Territoires momentanément indisponibles.'},503);
  }
}
