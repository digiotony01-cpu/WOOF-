export const territoryDiameters=Object.freeze({quiet:20,busy:10,crowded:5});

export const minWalkMeters=100;
export const minSpacingMeters=150;
export const cellCooldown=20*3_600_000;
const quotaWindow=24*3_600_000;
const dailyLimit=4;

export function pointDistance(a,b) {
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+
    Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lng-a.lng)*rad/2)**2;
  return 12_742_000*Math.asin(Math.sqrt(Math.min(1,h)));
}

export function validPosition(point) {
  return Number.isFinite(point?.lat)&&Math.abs(point.lat)<=90&&Number.isFinite(point?.lng)&&Math.abs(point.lng)<=180;
}

export function recordedDistance(points) {
  let total=0, previous;
  for(const point of points??[]) {
    if(validPosition(point)&&validPosition(previous)&&!point.gap&&point.t>previous.t) {
      const length=pointDistance(previous,point);
      if(length/((point.t-previous.t)/1000)<=8) total+=length;
    }
    previous=point;
  }
  return total;
}

export function footprintStatus(walk,position,marks,cell,now=Date.now()) {
  if(!walk||walk.paused||walk.ended) return 'Reprends ta balade pour laisser une empreinte.';
  if(!validPosition(position)) return 'Attends une position sur ton trajet.';
  if(position.accuracy>50) return 'Attends un signal GPS plus précis.';
  const diff=minWalkMeters-(Number.isFinite(walk.meters)?walk.meters:0);
  if(diff>0) return 'Encore '+Math.ceil(diff)+' m à parcourir pour pouvoir poser une empreinte.';
  const recent=(marks??[]).filter(mark=>Number.isFinite(mark.at)&&mark.at<=now&&now-mark.at<quotaWindow);
  if(recent.length>=dailyLimit) return 'Limite de quatre empreintes sur les dernières 24 h atteinte.';
  const active=recent.filter(mark=>now-mark.at<cellCooldown);
  if(active.some(mark=>mark.cell===cell)) return 'Cette zone a déjà reçu ton empreinte. Passe dans une autre zone.';
  if(active.some(mark=>validPosition(mark)&&pointDistance(mark,position)<minSpacingMeters)) {
    return 'Éloigne-toi d’au moins '+minSpacingMeters+' m des empreintes déjà posées.';
  }
  return '';
}
export function trackPointCount(walk) {
  return walk.points?.length??walk.pointCount??0;
}

export function measuredTrackDistance(walk) {
  return Array.isArray(walk.points)?recordedDistance(walk.points):walk.trackDistance??0;
}
