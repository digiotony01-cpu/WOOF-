import {pointDistance,validPosition} from './footprint.js?v=48';

export const gpsMode='gps';
export const simulationMode='simulation';
const maxSilence=120_000;
const maxTraceAccuracy=30;
const maxAnchorAccuracy=20;
const maxWalkSpeed=8;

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

export function pauseGps(walk,now=Date.now(),status='Promenade en pause',reason='manual') {
  return {...walk,paused:true,pausedAt:now,checkpointAt:now,gap:true,status,pauseReason:reason};
}

export function recoverGps(walk,now=Date.now()) {
  if(walk.ended!==undefined || walk.paused) return walk;
  return pauseGps(walk,lastCheckpoint(walk,now),'Balade récupérée. Reprends-la quand WOOF est à l’écran.','recovered');
}

export function resumeGps(walk,recorder,now=Date.now()) {
  if(walk.ended!==undefined) throw new Error('Cette promenade attend sa sauvegarde.');
  const paused=recoverGps(walk,now);
  const {pausedAt,pauseReason,...active}=paused;
  const interruption=Math.max(0,now-(pausedAt??lastCheckpoint(walk,now)));
  const interrupted=pauseReason==='background'||pauseReason==='recovered';
  return {...active,recorder,paused:false,gap:true,checkpointAt:now,
    pausedMs:(paused.pausedMs||0)+interruption,
    ...(interrupted?{backgroundMs:(paused.backgroundMs||0)+interruption}:{}),
    status:pauseReason==='background'?'Reprise du GPS après retour à l’écran…':'Recherche du signal GPS…'};
}

export function canAutoResumeGps(walk,recorder) {
  return walk?.mode===gpsMode&&walk.paused===true&&walk.pauseReason==='background'&&
    walk.recorder===recorder&&walk.ended===undefined&&walk.points.length<5000;
}

export function classifyFix(walk,point,lastSeen,silenceLimit=maxSilence) {
  if(!validPosition(point)||!Number.isFinite(point.t)||point.t<walk.started||
    (lastSeen && point.t<=lastSeen.t)) return {kind:'ignore'};
  const previous=walk.points.at(-1);
  if(previous && point.t<=previous.t) return {kind:'ignore'};
  const recent=lastSeen??previous;
  const gap=Boolean(walk.gap || recent&&point.t-recent.t>=silenceLimit);
  const maxAccuracy=!previous||gap?maxAnchorAccuracy:maxTraceAccuracy;
  if(!Number.isFinite(point.accuracy)||point.accuracy>maxAccuracy||point.accuracy<0) return {kind:'weak'};
  if(!previous||gap) return {kind:'record',gap,meters:0};
  const meters=pointDistance(previous,point);
  if(meters/((point.t-previous.t)/1000)>maxWalkSpeed) return {kind:'jump'};
  // The trace may have an older anchor than the latest reliable GPS reading.
  if(lastSeen&&lastSeen.t>previous.t) {
    const elapsed=(point.t-lastSeen.t)/1000;
    const tolerance=Math.max(point.accuracy,lastSeen.accuracy??0);
    if(pointDistance(lastSeen,point)>elapsed*maxWalkSpeed+tolerance) return {kind:'jump'};
  }
  // A larger noise floor when uncertainty is high avoids accumulating distance while stopped.
  const priorAccuracy=previous.accuracy??point.accuracy;
  const floor=point.accuracy<=8&&priorAccuracy<=8?
    Math.max(4,(point.accuracy+priorAccuracy)*.6):
    Math.max(8,Math.min(26,(point.accuracy+priorAccuracy)/2));
  if(meters<floor) return {kind:'near'};
  return {kind:'record',gap:false,meters};
}
