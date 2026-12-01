import {pointDistance,validPosition} from './footprint.js?v=20';

export const gpsMode='gps';
export const simulationMode='simulation';
const maxSilence=120_000;

export function isSimulatedWalk(walk, legacyDemo=false) {
  return walk?.mode===simulationMode || (walk?.mode!==gpsMode && legacyDemo);
}

export function walkElapsed(walk,now=Date.now(),simulated=false) {
  if(simulated||walk.ended!==undefined) return walk.elapsed??Math.max(0,(walk.ended??walk.started)-walk.started);
  return Math.max(0,(walk.pausedAt??now)-walk.started-(walk.pausedMs||0));
}

function lastCheckpoint(walk,now) {
  return Math.max(walk.started,Math.min(walk.checkpointAt??walk.started,now));
}

export function pauseGps(walk,now=Date.now(),status='Promenade en pause') {
  return {...walk,paused:true,pausedAt:now,checkpointAt:now,gap:true,status};
}

export function recoverGps(walk,now=Date.now()) {
  if(walk.ended!==undefined || walk.paused) return walk;
  return pauseGps(walk,lastCheckpoint(walk,now),'Balade récupérée. Reprends-la quand WOOF est à l’écran.');
}

export function resumeGps(walk,recorder,now=Date.now()) {
  if(walk.ended!==undefined) throw new Error('Cette promenade attend sa sauvegarde.');
  const paused=recoverGps(walk,now);
  const {pausedAt,...active}=paused;
  return {...active,recorder,paused:false,gap:true,checkpointAt:now,
    pausedMs:(paused.pausedMs||0)+Math.max(0,now-(pausedAt??lastCheckpoint(walk,now))),
    status:'Recherche du signal GPS…'};
}

export function classifyFix(walk,point,lastSeen) {
  if(!validPosition(point)||!Number.isFinite(point.t)||point.t<walk.started||
    (lastSeen && point.t<=lastSeen.t)) return {kind:'ignore'};
  if(!Number.isFinite(point.accuracy)||point.accuracy>50||point.accuracy<0) return {kind:'weak'};
  const previous=walk.points.at(-1);
  if(previous && point.t<=previous.t) return {kind:'ignore'};
  const recent=lastSeen??previous;
  const gap=Boolean(walk.gap || recent&&point.t-recent.t>=maxSilence);
  if(!previous||gap) return {kind:'record',gap,meters:0};
  const meters=pointDistance(previous,point);
  if(meters/((point.t-previous.t)/1000)>8) return {kind:'jump'};
  // A larger noise floor when uncertainty is high avoids accumulating distance while stopped.
  const floor=Math.max(8,Math.min(16,(point.accuracy+(previous.accuracy??point.accuracy))/3));
  if(meters<floor) return {kind:'near'};
  return {kind:'record',gap:false,meters};
}
