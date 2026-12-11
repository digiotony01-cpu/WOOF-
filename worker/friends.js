import {body,cors,digest,originAllowed,response,token} from './live.js';

const friendsPrefix='/api/friends/v1/';
const dogIdentity=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

export async function friendsRequest(request,db,now=Date.now()) {
  if(!originAllowed(request)) return response({error:'Origine invalide.'},403);
  const reply=(value,status)=>cors(request,response(value,status));
  if(request.method==='OPTIONS') return cors(request,new Response(null,{status:204}));
  if(!db) return reply({error:'Service temporairement indisponible.'},503);
  const url=new URL(request.url);
  const [id,action,extra]=url.pathname.slice(friendsPrefix.length).split('/');
  const credential=request.headers.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if(!dogIdentity.test(id)||!token.test(credential??'')||extra!==undefined) return reply({error:'Fiche introuvable.'},404);
  try {
    const hash=await digest(credential);
    if(action==='register'&&request.method==='POST') {
      const card=(await body(request,5000))?.card;
      if(card?.id!==id||typeof card.name!=='string'||!card.name.trim()||card.name.length>40) return reply({error:'Fiche invalide.'},400);
      const existing=await db.prepare('SELECT owner_hash FROM woof_friend_profiles WHERE id=?').bind(id).first();
      if(existing&&existing.owner_hash!==hash) return reply({error:'Cette fiche est liée à un autre navigateur.'},409);
      const saved=await db.prepare(`INSERT INTO woof_friend_profiles(id,owner_hash,card)
        SELECT ?,?,? WHERE (SELECT COUNT(*) FROM woof_friend_profiles)<50000 OR EXISTS (SELECT 1 FROM woof_friend_profiles WHERE id=?)
        ON CONFLICT(id) DO UPDATE SET card=excluded.card WHERE owner_hash=excluded.owner_hash`).bind(id,hash,JSON.stringify(card),id).run();
      return saved.meta.changes?reply({ok:true}):reply({error:'Fiche indisponible.'},409);
    }
    const owner=await db.prepare('SELECT id FROM woof_friend_profiles WHERE id=? AND owner_hash=?').bind(id,hash).first();
    if(!owner) return reply({error:'Fiche non activée.'},404);
    if(action==='list'&&request.method==='GET') {
      const {results}=await db.prepare(`SELECT p.card,p.walking_until,f.accepted,f.accepted_at,f.requested_by,
        CASE WHEN f.a=? THEN f.visible_a ELSE f.visible_b END AS visible,
        CASE WHEN f.a=? THEN f.visible_b ELSE f.visible_a END AS can_see
        FROM woof_friend_links f JOIN woof_friend_profiles p ON p.id=CASE WHEN f.a=? THEN f.b ELSE f.a END
        WHERE f.a=? OR f.b=? LIMIT 200`).bind(id,id,id,id,id).all();
      return reply({items:results.map(row=>({card:JSON.parse(row.card),accepted:Boolean(row.accepted),acceptedAt:row.accepted_at,
        incoming:row.requested_by!==id,visible:Boolean(row.visible),walking:Boolean(row.accepted&&row.can_see&&row.walking_until>now)}))});
    }
    if(action==='presence'&&request.method==='POST') {
      const active=(await body(request))?.active===true;
      await db.prepare(`UPDATE woof_friend_profiles SET walking_until=? WHERE id=?`).bind(active?now+90_000:0,id).run();
      return reply({ok:true});
    }
    const data=await body(request);
    const target=data?.target;
    if(request.method!=='POST'||!dogIdentity.test(target??'')||id===target) return reply({error:'Demande invalide.'},400);
    const [a,b]=[id,target].sort();
    if(action==='invite') {
      const recipient=await db.prepare('SELECT id FROM woof_friend_profiles WHERE id=?').bind(target).first();
      if(!recipient) return reply({error:'Cette fiche doit être repartagée depuis la dernière version de WOOF.'},404);
      await db.prepare(`INSERT INTO woof_friend_links(a,b,requested_by)
        SELECT ?,?,? WHERE (SELECT COUNT(*) FROM woof_friend_links WHERE a=? OR b=?)<200
        AND (SELECT COUNT(*) FROM woof_friend_links WHERE a=? OR b=?)<200
        ON CONFLICT(a,b) DO NOTHING`).bind(a,b,id,id,id,target,target).run();
      return reply({ok:true});
    }
    if(action==='accept') {
      await db.prepare('UPDATE woof_friend_links SET accepted=1, accepted_at=COALESCE(accepted_at,?) WHERE a=? AND b=? AND requested_by<>?').bind(now,a,b,id).run();
      return reply({ok:true});
    }
    if(action==='visibility') {
      const column=a===id?'visible_a':'visible_b';
      const updated=await db.prepare(`UPDATE woof_friend_links SET ${column}=? WHERE a=? AND b=? AND accepted=1`).bind(Number(data.visible===true),a,b).run();
      return updated.meta.changes?reply({ok:true}):reply({error:'Cette amitié n’est pas encore confirmée.'},409);
    }
    if(action==='remove') {
      await db.prepare('DELETE FROM woof_friend_links WHERE a=? AND b=?').bind(a,b).run();
      return reply({ok:true});
    }
    return reply({error:'Action inconnue.'},404);
  } catch {
    return reply({error:'Service temporairement indisponible.'},503);
  }
}
