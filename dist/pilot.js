import {gpsMode} from './gps-session.js?v=32';
import {measuredTrackDistance} from './footprint.js?v=32';

const key='woof-pilot-v1';
const measures=['gpsPrepared','gpsStarted','gpsInterrupted'];
const shareMeasures=['shareSheetsCompleted','shareLinksCopied','walkLinksOpened'];
const weekMs=7*86_400_000;

function localCounts() {
  try {
    const data=JSON.parse(localStorage.getItem(key)??'{}');
    const valid=name=>Number.isSafeInteger(data?.[name])&&data[name]>0?data[name]:0;
    return {...Object.fromEntries(measures.map(name=>[name,valid(name)])),
      ...Object.fromEntries(shareMeasures.filter(name=>valid(name)).map(name=>[name,valid(name)]))};
  } catch {return Object.fromEntries(measures.map(name=>[name,0]));}
}

export function recordPilotMeasure(name) {
  if(!measures.includes(name)&&!shareMeasures.includes(name)) return;
  const counts=localCounts();
  counts[name]=(counts[name]??0)+1;
  try {localStorage.setItem(key,JSON.stringify(counts));} catch {}
}

export function clearPilotMeasures() {
  localStorage.removeItem(key);
}

export function buildPilotReport(walks,{installed=false}={}) {
  const finishes=new Map();
  for(const walk of walks??[]) {
    if(walk.mode===gpsMode&&typeof walk.id==='string'&&Number.isFinite(walk.ended)&&
      measuredTrackDistance(walk)>=8) {
      finishes.set(walk.id,walk.ended);
    }
  }
  const ends=Array.from(finishes.values()).sort((a,b)=>a-b);
  const first=ends[0];
  const firstDay=first===undefined?'':new Date(first).toDateString();
  return {format:'woof-pilot',version:1,installed,counts:localCounts(),completedGps:ends.length,
    returnedInSevenDays:ends.some(time=>time>first&&time-first<=weekMs&&new Date(time).toDateString()!==firstDay)};
}
