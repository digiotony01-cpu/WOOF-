import {pointDistance,validPosition} from './footprint.js?v=48';

export const locationFreshness=30_000;
export const walkCameraBias=.61;

export function dogZoomScale(zoom) {
  return Math.max(.27,Math.min(1.48,2**((zoom-18)/2)));
}
const radians=Math.PI/180;

export function shortestTurn(from,to) {
  const difference=to-from;
  return Math.atan2(Math.sin(difference),Math.cos(difference));
}

function direction(from,to) {
  const a=from.lat*radians,b=to.lat*radians,d=(to.lng-from.lng)*radians;
  const y=Math.sin(d)*Math.cos(b);
  const x=Math.cos(a)*Math.sin(b)-Math.sin(a)*Math.cos(b)*Math.cos(d);
  return (Math.atan2(y,x)/radians+360)%360;
}

// Keep map smoothing independent of the stored trace and reward calculations.
// When holding the marker, the circle still covers the latest GPS uncertainty.
export function mapPose(previous,point,{simulated=false}={}) {
  if(!validPosition(point)||!Number.isFinite(point.t)) return previous;
  if(previous&&point.t<=previous.t) return previous;
  const accuracy=!simulated&&Number.isFinite(point.accuracy)&&point.accuracy>=0?point.accuracy:undefined;
  const base={lat:point.lat,lng:point.lng,t:point.t,accuracy,sensorAccuracy:accuracy,anchorAccuracy:accuracy,
    pace:0,heading:previous?.heading,gap:Boolean(point.gap)};
  if(!previous||point.gap||!simulated&&point.t-previous.t>=locationFreshness) {
    return {...base,heading:undefined,anchorT:point.t,gap:true};
  }
  const distance=pointDistance(previous,point);
  const anchorAccuracy=previous.anchorAccuracy??previous.sensorAccuracy;
  if(accuracy!==undefined&&anchorAccuracy!==undefined&&accuracy<=12&&anchorAccuracy-accuracy>=7&&
    accuracy<=anchorAccuracy*.6&&distance<=anchorAccuracy+accuracy) {
    return {...base,anchorT:point.t};
  }
  const floor=simulated?1:Math.max(3,Math.min(34,.65*((accuracy??0)+(previous.sensorAccuracy??accuracy??0))));
  if(distance<floor) {
    return {...base,lat:previous.lat,lng:previous.lng,anchorT:previous.anchorT,anchorAccuracy,
      accuracy:accuracy===undefined?undefined:accuracy+distance};
  }
  const seconds=Math.max(.5,(point.t-previous.anchorT)/1000);
  return {...base,anchorT:point.t,heading:direction(previous,point),pace:Math.min(3,distance/seconds)};
}

export function accuracyArea(point) {
  const radius=point?.accuracy;
  if(!validPosition(point)||!Number.isFinite(radius)||radius<=0) return null;
  const latitude=point.lat*radians;
  const distance=radius/6371000;
  const ring=Array.from({length:32},(_,index)=>{
    const angle=index*2*Math.PI/32;
    const lat=Math.asin(Math.sin(latitude)*Math.cos(distance)+Math.cos(latitude)*Math.sin(distance)*Math.cos(angle));
    const lng=point.lng+Math.atan2(Math.sin(angle)*Math.sin(distance)*Math.cos(latitude),
      Math.cos(distance)-Math.sin(latitude)*Math.sin(lat))/radians;
    return [lng,lat/radians];
  });
  return {type:'Feature',properties:{},geometry:{type:'Polygon',coordinates:[[...ring,ring[0]]]}};
}

export function followCameraOffset(size,position,viewport,force=false,bias=.5) {
  const centerX=size.x/2, centerY=viewport.top+(viewport.bottom-viewport.top)*bias;
  const holdX=Math.min(56,Math.max(18,size.x*.13));
  const holdY=Math.min(52,Math.max(18,(viewport.bottom-viewport.top)*.15));
  const dx=position.x-centerX,dy=position.y-centerY;
  return force||Math.abs(dx)>holdX||Math.abs(dy)>holdY?[dx,dy]:null;
}
