import {trackPointCount} from './footprint.js?v=48';

const dayMs=86_400_000;
const dayName=new Intl.DateTimeFormat('fr-FR',{weekday:'short',timeZone:'UTC'});
export const dailyPoints=25;
export const trophyPoints=25;

function localDay(time, offset=new Date(time).getTimezoneOffset()) {
  return Math.floor((time-offset*60_000)/dayMs)*dayMs;
}

function recordedWalk(walk,now) {
  return walk.mode==='gps'&&trackPointCount(walk)>=2&&Number.isFinite(walk.ended)&&walk.ended<=now;
}

const walkDay=walk=>localDay(walk.ended,walk.localOffset);

export function dailyWalkGoal(profile,now=Date.now(),recap) {
  const today=localDay(now);
  if(recap&&(!recordedWalk(recap,now)||walkDay(recap)!==today)) return;
  const key='daily@'+today;
  return {key,points:dailyPoints,claimed:profile?.rewards?.awards?.includes(key)===true,
    ready:(profile?.walks??[]).some(walk=>recordedWalk(walk,now)&&walkDay(walk)===today)};
}

function dayWithMostWalks(walks) {
  const counts=new Map();
  for(const walk of walks) counts.set(walk.day,(counts.get(walk.day)??0)+1);
  return Math.max(0,...counts.values());
}

const distance=walks=>walks.reduce((sum,walk)=>sum+(walk.trackDistance??walk.meters??0),0);
const points=(walks,where)=>walks.reduce((sum,walk)=>sum+(walk.territoryPoints??[]).filter(where).length,0);
const events=(activity,kind)=>activity.filter(entry=>entry.kind===kind).length;

const differentDays=walks=>new Set(walks.map(walk=>walk.day)).size;
const startsBetween=(walks,from,to)=>walks.filter(walk=>walk.hour>=from&&walk.hour<to).length;

export const bonusDefinitions = {
  'rot-double':['Deux tours de laisse',2,45,'Enregistre 2 balades aujourd’hui.',walks=>walks.length],
  'rot-dawn':['La truffe à l’aube',1,40,'Démarre une balade entre 5 h et 7 h, aujourd’hui.',walks=>startsBetween(walks,5,7)],
  'rot-mile':['Le kilomètre des truffes',1000,30,'Parcours 1 km aujourd’hui, toutes balades confondues.',distance,'distance'],
  'rot-marks':['Double signature',2,35,'Marque 2 territoires pendant tes balades du jour.',walks=>points(walks,()=>true)],
  'rot-late':['Les pattes de minuit',1,45,'Démarre une balade entre 22 h et minuit, aujourd’hui.',walks=>startsBetween(walks,22,24)],
  'rot-story':['Une story qui a du chien',1,35,'Partage une story de balade aujourd’hui depuis son récap.',(_,activity)=>events(activity,'story')],
  'rot-brunch':['Le brunch des truffes',1,30,'Démarre une balade entre 8 h et 11 h, aujourd’hui.',walks=>startsBetween(walks,8,11)],
  'rot-three':['Le triplé des pattes',3,55,'Enregistre 3 balades aujourd’hui.',walks=>walks.length],
  'rot-lunch':['La pause croquettes',1,30,'Démarre une balade entre midi et 14 h, aujourd’hui.',walks=>startsBetween(walks,12,14)],
  'rot-long':['Trois bornes et une truffe',3000,45,'Parcours 3 km aujourd’hui, toutes balades confondues.',distance,'distance'],
  'rot-public':['Sur la carte',1,40,'Partage un marquage sur la carte WOOF pendant une balade aujourd’hui.',walks=>points(walks,mark=>Boolean(mark.publicId))],
  'rot-contested':['Qui va à la chasse…',1,60,'Reprends une partie du territoire d’un autre Woofeur aujourd’hui.',walks=>points(walks,mark=>Boolean(mark.contested))],
  'rot-evening':['Les pattes au crépuscule',1,35,'Démarre une balade entre 18 h et 20 h, aujourd’hui.',walks=>startsBetween(walks,18,20)],
  'rot-friend':['Truffe à truffe',1,55,'Ajoute un chien dans Amis. L’invitation doit être acceptée aujourd’hui.',(_,activity)=>events(activity,'friend')],
  'week-four-days':['Quatre jours dehors',4,90,'Enregistre une balade sur 4 jours différents cette semaine.',differentDays],
  'week-eight-km':['Le grand détour',8000,100,'Parcours 8 km au total cette semaine.',distance,'distance'],
  'week-five-walks':['Cinq sorties, quatre pattes',5,85,'Enregistre 5 balades cette semaine.',walks=>walks.length],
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

const dailyRotation=[
  'rot-double','rot-dawn','rot-mile','rot-marks','rot-late','rot-story','rot-brunch',
  'rot-long','rot-lunch','rot-three','rot-public','rot-contested','rot-evening','rot-friend',
];
const weeklyRotation=[
  ['week-walks','week-territory','week-sunday'],
  ['week-four-days','week-distance','week-story'],
  ['week-five-walks','week-double','week-eight-km'],
];
const firstMonday=Date.UTC(2026,11,7);
const cyclingIndex=(value,length)=>((value%length)+length)%length;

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
  const walks=(profile?.walks??[]).filter(walk=>recordedWalk(walk,now)).map(walk=>{
    const startDay=localDay(walk.started,walk.localOffset);
    const offset=walk.localOffset??new Date(walk.started).getTimezoneOffset();
    return {...walk,day:walkDay(walk),startDay,
      hour:new Date(walk.started-offset*60_000).getUTCHours(),weekday:new Date(startDay).getUTCDay()};
  });
  const walked=new Set(walks.map(walk=>walk.day));
  const days=Array.from({length:7},(_,i)=>{
    const day=monday+i*dayMs;
    const key='daily@'+day;
    return {key,day,label:dayName.format(day),claimed:awards.has(key),ready:day<=today&&walked.has(day),today:day===today};
  });
  const weekIndex=Math.floor((monday-firstMonday)/(7*dayMs));
  const weekly=weeklyRotation[cyclingIndex(weekIndex,weeklyRotation.length)];
  const monthly=Object.keys(bonusDefinitions).filter(id=>id.startsWith('month-'));
  const timed=new Set(['week-sunday','month-dawn','rot-dawn','rot-brunch','rot-lunch','rot-evening','rot-late']);
  const activity=mergeAdventureActivity([],profile?.adventureActivity).filter(entry=>entry.at<=now);
  function challenge(id,start,end) {
    const [label,goal,points,description,count,unit]=bonusDefinitions[id];
    const key=id+'@'+start;
    const period=day=>day>=start&&day<=end;
    const value=count(walks.filter(walk=>period(timed.has(id)?walk.startDay:walk.day)),
      activity.filter(entry=>period(localDay(entry.at))));
    return {key,label,goal,points,description,value,unit,weekly:id.startsWith('week-'),claimed:awards.has(key),ready:value>=goal};
  }
  const rotation=dailyRotation.slice(cyclingIndex(weekIndex,2)*7,cyclingIndex(weekIndex,2)*7+7);
  const dailyChallenges=days.filter(day=>day.day<=today).map((day,index)=>({
    ...challenge(rotation[index],day.day,day.day),today:day.today,dayLabel:day.label,
  }));
  const challenges=[...weekly.map(id=>challenge(id,monday,today)),...monthly.map(id=>challenge(id,month,today))];
  return {days,challenges,dailyChallenges};
}
