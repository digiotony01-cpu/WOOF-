import {trackPointCount} from './footprint.js?v=48';

const dayMs=86_400_000;
const dayName=new Intl.DateTimeFormat('fr-FR',{weekday:'short',timeZone:'UTC'});
export const dailyPoints=25;
export const trophyPoints=25;

function localDay(time, offset=new Date(time).getTimezoneOffset()) {
  return Math.floor((time-offset*60_000)/dayMs)*dayMs;
}

function dayWithMostWalks(walks) {
  const counts=new Map();
  for(const walk of walks) counts.set(walk.day,(counts.get(walk.day)??0)+1);
  return Math.max(0,...counts.values());
}

const distance=walks=>walks.reduce((sum,walk)=>sum+(walk.trackDistance??walk.meters??0),0);
const points=(walks,where)=>walks.reduce((sum,walk)=>sum+(walk.territoryPoints??[]).filter(where).length,0);
const events=(activity,kind)=>activity.filter(entry=>entry.kind===kind).length;

export const bonusDefinitions = {
  'week-walks':['Le triple Woof',3,50,'Enregistre 3 balades cette semaine.',walks=>walks.length],
  'week-territory':['Trois signatures sur la carte',3,75,'Marque 3 territoires pendant tes balades de la semaine.',walks=>points(walks,()=>true)],
  'week-distance':['Le rallye des 5 km',5000,75,'Parcours 5 km au total cette semaine.',distance,'distance'],
  'week-double':['Le doublé de la laisse',2,50,'Enregistre 2 balades le même jour cette semaine.',dayWithMostWalks],
  'week-sunday':['Le brunch des truffes',1,60,'Démarre une balade dimanche entre 8 h et 11 h, heure locale.',walks=>walks.filter(w=>w.weekday===0&&w.hour>=8&&w.hour<11).length],
  'week-story':['La balade fait sa story',1,50,'Depuis le récap d’une balade, partage une story avec le bouton Partager.',(_,activity)=>events(activity,'story')],
  'month-walks':['Dix fois dehors',10,100,'Enregistre 10 balades pendant le mois.',walks=>walks.length],
  'month-days':['Six jours, quatre pattes',6,100,'Enregistre une balade sur 6 jours différents ce mois-ci.',walks=>new Set(walks.map(walk=>walk.day)).size],
  'month-territory':['Le grand tour des poteaux',10,125,'Marque 10 territoires pendant tes balades du mois.',walks=>points(walks,()=>true)],
  'month-distance':['Les 20 bornes de la truffe',20000,150,'Parcours 20 km au total ce mois-ci.',distance,'distance'],
  'month-duo':['Mission duo',1,100,'Balade-toi 5 min près d’un Woofeur dont tu as ouvert le partage précis.',walks=>walks.filter(walk=>walk.withWoofer).length],
  'month-contested':['Le retour de la patte',1,125,'Partage un marquage qui recouvre une partie du territoire d’un autre Woofeur.',walks=>walks.filter(walk=>walk.territoryPoints?.some(point=>point.contested)).length],
  'month-dawn':['Les truffes se lèvent tôt',3,100,'Démarre une balade entre 6 h et 9 h sur 3 jours différents ce mois-ci.',walks=>new Set(walks.filter(walk=>walk.hour>=6&&walk.hour<9).map(walk=>walk.startDay)).size],
  'month-public':['Le domaine sur la carte',5,125,'Partage 5 marquages sur la carte WOOF pendant tes balades du mois.',walks=>points(walks,mark=>Boolean(mark.publicId))],
  'month-friend':['Un copain de plus',1,100,'Ajoute un chien dans Amis. Le défi compte une fois l’invitation acceptée.',(_,activity)=>events(activity,'friend')],
};

export function mergeAdventureActivity(previous,incoming) {
  const events=new Map();
  for(const entry of [...(Array.isArray(previous)?previous:[]),...(Array.isArray(incoming)?incoming:[])]) {
    if(!['story','friend'].includes(entry?.kind)||typeof entry.id!=='string'||!/^[a-z0-9_-]{1,120}$/i.test(entry.id)||
      !Number.isSafeInteger(entry.at)||entry.at<0||entry.at>8_640_000_000_000_000) continue;
    const key=entry.kind+':'+entry.id;
    if(!events.has(key)||entry.at<events.get(key).at) events.set(key,{kind:entry.kind,id:entry.id,at:entry.at});
  }
  return [...events.values()].sort((a,b)=>a.at-b.at).slice(-2000);
}

export function adventureCalendar(profile,now=Date.now()) {
  const today=localDay(now), date=new Date(today);
  const monday=today-((date.getUTCDay()+6)%7)*dayMs;
  const month=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1);
  const awards=new Set(profile?.rewards?.awards??[]);
  const walks=(profile?.walks??[]).filter(walk=>walk.mode==='gps'&&trackPointCount(walk)>=2&&
    Number.isFinite(walk.ended)&&walk.ended<=now).map(walk=>{
    const startDay=localDay(walk.started,walk.localOffset);
    const offset=walk.localOffset??new Date(walk.started).getTimezoneOffset();
    return {...walk,day:localDay(walk.ended,walk.localOffset),startDay,
      hour:new Date(walk.started-offset*60_000).getUTCHours(),weekday:new Date(startDay).getUTCDay()};
  });
  const walked=new Set(walks.map(walk=>walk.day));
  const days=Array.from({length:7},(_,i)=>{
    const day=monday+i*dayMs;
    const key='daily@'+day;
    return {key,day,label:dayName.format(day),claimed:awards.has(key),ready:day<=today&&walked.has(day),today:day===today};
  });
  const challenges=Object.entries(bonusDefinitions).map(([id,[label,goal,points,description,count,unit]])=>{
    const weekly=id.startsWith('week-');
    const start=weekly?monday:month;
    const key=id+'@'+start;
    const period=day=>day>=start&&day<=today;
    const useDeparture=id==='week-sunday'||id==='month-dawn';
    const activity=(profile?.adventureActivity??[]).filter(entry=>entry.at<=now&&period(localDay(entry.at)));
    const value=count(walks.filter(walk=>period(useDeparture?walk.startDay:walk.day)),activity);
    return {key,label,goal,points,description,value,unit,weekly,claimed:awards.has(key),ready:value>=goal};
  });
  return {days,challenges};
}
