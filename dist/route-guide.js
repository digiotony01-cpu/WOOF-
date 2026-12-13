import {pointDistance,validPosition} from './footprint.js?v=48';

const metresPerDegree=111_195;
const maxAccuracy=35;
const longitudeDelta=(a,b)=>((a-b+540)%360)-180;

export const plannedRouteColor='#6e4a8f';

export function plannedRouteWaypoints(plan) {
  const {path,center}=plan;
  if(path.length<2) return [{position:center,label:'Repère de départ',kind:'start'}];
  const start=path[0], end=path.at(-1);
  const close=pointDistance({lat:start[0],lng:start[1]},{lat:end[0],lng:end[1]})<=18;
  return close
    ? [{position:start,label:'Départ et arrivée',kind:'start'}]
    : [{position:start,label:'Départ du tracé',kind:'start'},{position:end,label:'Arrivée du tracé',kind:'finish'}];
}

export function prepareRoute(path) {
  if(!Array.isArray(path)||path.length<2||path.length>5000) return null;
  const points=path.map(pair=>({lat:pair?.[0],lng:pair?.[1]}));
  if(!points.every(validPosition)) return null;
  const start=points[0], end=points.at(-1);
  const longitudeScale=metresPerDegree*Math.cos(start.lat*Math.PI/180);
  const local=({lat,lng})=>({
    x:longitudeDelta(lng,start.lng)*longitudeScale,
    y:(lat-start.lat)*metresPerDegree,
  });
  const segments=[];
  let length=0;
  let previous=local(start);
  for(let i=1;i<points.length;i++) {
    const next=local(points[i]);
    const dx=next.x-previous.x, dy=next.y-previous.y;
    const size=Math.hypot(dx,dy);
    if(size>0) {
      segments.push({...previous,dx,dy,size,from:length});
      length+=size;
    }
    previous=next;
  }
  return length>0?{start,end,segments,length,local}:null;
}

function projection(segment,point,min=0,max=1) {
  const x=point.x-segment.x, y=point.y-segment.y;
  const fraction=Math.max(min,Math.min(max,(x*segment.dx+y*segment.dy)/(segment.size**2)));
  return {
    along:segment.from+fraction*segment.size,
    distance:Math.hypot(x-fraction*segment.dx,y-fraction*segment.dy),
  };
}

export function followRoute(route,point,travelled,state) {
  if(!validPosition(point)||!Number.isFinite(point.accuracy)||point.accuracy<0||point.accuracy>maxAccuracy||
    !Number.isFinite(travelled)) {
    return {phase:'weak',state:state?{...state,away:0}:undefined};
  }
  const startDistance=pointDistance(point,route.start);
  const tolerance=Math.max(22,Math.min(45,point.accuracy+12));
  if(!state) {
    if(startDistance>tolerance) return {phase:'start',distance:startDistance};
    return {phase:'route',state:{baseline:travelled,along:0,away:0},remaining:route.length};
  }
  if(state.arrived) return {phase:'arrived',state,remaining:0};
  const here=route.local(point);
  // Only award position along a loop within the distance supported by the recorded walk.
  const walked=Math.max(0,travelled-state.baseline);
  const canArrive=walked>=route.length*.8;
  const limit=canArrive?route.length:Math.max(0,route.length-16);
  const ceiling=Math.min(limit,Math.max(state.along,walked?walked*1.3+24:0));
  const floor=Math.max(0,state.along-25);
  let nearest=Infinity, candidate;
  for(const segment of route.segments) {
    nearest=Math.min(nearest,projection(segment,here).distance);
    if(segment.from>ceiling || segment.from+segment.size<floor) continue;
    const possible=projection(segment,here,Math.max(0,(floor-segment.from)/segment.size),
      Math.min(1,(ceiling-segment.from)/segment.size));
    if(possible.distance>tolerance) continue;
    if(!candidate||possible.distance<candidate.distance-2||
      (Math.abs(possible.distance-candidate.distance)<=2&&possible.along<candidate.along)) candidate=possible;
  }
  if(candidate) {
    const along=Math.max(state.along,candidate.along);
    const arrived=canArrive&&along>=route.length-15&&pointDistance(point,route.end)<=tolerance;
    const next={...state,along:arrived?route.length:along,away:0,...(arrived?{arrived:true}:{})};
    return {phase:arrived?'arrived':'route',state:next,remaining:route.length-next.along};
  }
  const away=nearest-point.accuracy>45?(state.away||0)+1:0;
  return {phase:away>=2?'away':nearest<=tolerance?'other-segment':'checking',distance:nearest,state:{...state,away},remaining:route.length-state.along};
}


export function splitTrack(points) {
  const groups=[];
  let startGroup=true;
  for(const point of points) {
    if(!validPosition(point)) {
      startGroup=true;
      continue;
    }
    if(startGroup||point.gap) groups.push([]);
    groups.at(-1).push([point.lat,point.lng]);
    startGroup=false;
  }
  return groups;
}

export function reusableRoutes(groups) {
  return groups.flatMap((path,index)=>{
    const geometry=prepareRoute(path);
    return geometry?[{number:index+1,path,center:path[0],meters:geometry.length}]:[];
  });
}


// Keep completed sections in Leaflet while points arrive on the current line.
export function createLiveTrack(layer,leaflet) {
  const sectionSize=192;
  let source, count=0, line, lineSize=0, tail;
  function draw(path) {
    line=leaflet.polyline(path,{color:'#5144d8',weight:5}).addTo(layer);
    lineSize=path.length;
    tail=path.at(-1);
  }
  function drawSegment(path) {
    for(let start=0;;start+=sectionSize-1) {
      draw(path.slice(start,start+sectionSize));
      if(start+sectionSize>=path.length) break;
    }
  }
  return {
    update(points) {
      if(points!==source||(points&&points.length<count)) {
        source=points;
        count=points?.length??0;
        line=undefined;
        layer.clearLayers();
        for(const path of splitTrack(points??[])) drawSegment(path);
        if(!validPosition(points?.at(-1))) line=undefined;
        return;
      }
      while(count<(points?.length??0)) {
        const point=points[count++];
        if(!validPosition(point)) {line=undefined;continue;}
        const position=[point.lat,point.lng];
        if(!line||point.gap) draw([position]);
        else if(lineSize===sectionSize) draw([tail,position]);
        else {
          line.addLatLng(position);
          tail=position;
          lineSize++;
        }
      }
    },
  };
}
