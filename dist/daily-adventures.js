import {trackPointCount} from './footprint.js?v=48';

const dayMs=86_400_000;
const dayName=new Intl.DateTimeFormat('fr-FR',{weekday:'short',timeZone:'UTC'});
export const dailyPoints=25;
export const trophyPoints=25;

function localDay(time, offset=new Date(time).getTimezoneOffset()) {
  return Math.floor((time-offset*60_000)/dayMs)*dayMs;
}

export const bonusDefinitions = {
  'week-walks':['Le triple Woof',3,50,walks=>walks.length],
  'week-territory':['Trois signatures sur la carte',3,75,walks=>walks.reduce((n,walk)=>n+(walk.territoryPoints?.length??0),0)],
  'week-distance':['Le rallye des 5 km',5000,75,walks=>walks.reduce((n,walk)=>n+(walk.trackDistance??walk.meters??0),0)],
  'month-walks':['Dix fois dehors',10,100,walks=>walks.length],
  'month-days':['Six jours, quatre pattes',6,100,walks=>new Set(walks.map(walk=>walk.day)).size],
  'month-territory':['Le grand tour des poteaux',10,125,walks=>walks.reduce((n,walk)=>n+(walk.territoryPoints?.length??0),0)],
  'month-distance':['Les 20 bornes de la truffe',20000,150,walks=>walks.reduce((n,walk)=>n+(walk.trackDistance??walk.meters??0),0)],
  'month-duo':['Mission duo',1,100,walks=>walks.filter(walk=>walk.withWoofer).length],
  'month-contested':['Le retour de la patte',1,125,walks=>walks.filter(walk=>walk.territoryPoints?.some(point=>point.contested)).length],
};

export function adventureCalendar(profile,now=Date.now()) {
  const today=localDay(now), date=new Date(today);
  const monday=today-((date.getUTCDay()+6)%7)*dayMs;
  const month=Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),1);
  const awards=new Set(profile?.rewards?.awards??[]);
  const walks=(profile?.walks??[]).filter(walk=>walk.mode==='gps'&&trackPointCount(walk)>=2&&
    Number.isFinite(walk.ended)&&walk.ended<=now).map(walk=>({...walk,day:localDay(walk.ended,walk.localOffset)}));
  const walked=new Set(walks.map(walk=>walk.day));
  const days=Array.from({length:7},(_,i)=>{
    const day=monday+i*dayMs;
    const key='daily@'+day;
    return {key,day,label:dayName.format(day),claimed:awards.has(key),ready:day<=today&&walked.has(day),today:day===today};
  });
  const challenges=Object.entries(bonusDefinitions).map(([id,[label,goal,points,count]])=>{
    const weekly=id.startsWith('week-');
    const start=weekly?monday:month;
    const key=id+'@'+start;
    const value=count(walks.filter(walk=>walk.day>=start&&walk.day<=today));
    return {key,label,goal,points,value,weekly,claimed:awards.has(key),ready:value>=goal};
  });
  return {days,challenges};
}
