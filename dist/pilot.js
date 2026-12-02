import {gpsMode} from './gps-session.js?v=29';
import {recordedDistance} from './footprint.js?v=29';

const key='woof-pilot-v1';
const measures=['gpsPrepared','gpsStarted','gpsInterrupted'];
const weekMs=7*86_400_000;

function localCounts() {
  try {
    const data=JSON.parse(localStorage.getItem(key)??'{}');
    return Object.fromEntries(measures.map(name=>[name,Number.isSafeInteger(data?.[name])&&data[name]>=0?data[name]:0]));
  } catch {return Object.fromEntries(measures.map(name=>[name,0]));}
}

export function recordPilotMeasure(name) {
  if(!measures.includes(name)) return;
  const counts=localCounts();
  counts[name]++;
  try {localStorage.setItem(key,JSON.stringify(counts));} catch {}
}

export function clearPilotMeasures() {
  localStorage.removeItem(key);
}

export function buildPilotReport(walks,{installed=false}={}) {
  const finishes=new Map();
  for(const walk of walks??[]) {
    if(walk.mode===gpsMode&&typeof walk.id==='string'&&Number.isFinite(walk.ended)&&
      Array.isArray(walk.points)&&recordedDistance(walk.points)>=8) {
      finishes.set(walk.id,walk.ended);
    }
  }
  const ends=Array.from(finishes.values()).sort((a,b)=>a-b);
  const first=ends[0];
  const firstDay=first===undefined?'':new Date(first).toDateString();
  return {format:'woof-pilot',version:1,installed,counts:localCounts(),completedGps:ends.length,
    returnedInSevenDays:ends.some(time=>time>first&&time-first<=weekMs&&new Date(time).toDateString()!==firstDay)};
}
