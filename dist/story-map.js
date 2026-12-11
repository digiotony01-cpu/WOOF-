import {pointDistance} from './footprint.js?v=48';

const tileSize=256;
const latLimit=85.05112878;
const mapTiles='https://tile.openstreetmap.org/';

const point=([lat,lng])=>({lat,lng});
const longitudeDelta=(lng,from)=>((lng-from+540)%360)-180;
const samePoint=(a,b)=>a?.[0]===b[0]&&a?.[1]===b[1];

function between(a,b,fraction) {
  const lng=a[1]+longitudeDelta(b[1],a[1])*fraction;
  return [a[0]+(b[0]-a[0])*fraction,((lng+540)%360)-180];
}

export function trimStoryTrace(segments) {
  const lengths=segments.map(path=>path.slice(1).map((next,index)=>pointDistance(point(path[index]),point(next))));
  const total=lengths.reduce((sum,path)=>path.reduce((soFar,meters)=>soFar+meters,sum),0);
  const hidden=Math.floor(Math.min(120,total*.2));
  if(!hidden) return {segments,hidden:0};
  const clipped=[];
  let distance=0;
  for(const [index,path] of segments.entries()) {
    const piece=[];
    for(const [step,meters] of lengths[index].entries()) {
      const end=distance+meters;
      if(meters>0&&end>hidden&&distance<total-hidden) {
        const from=between(path[step],path[step+1],Math.max(0,(hidden-distance)/meters));
        const to=between(path[step],path[step+1],Math.min(1,(total-hidden-distance)/meters));
        if(!samePoint(piece.at(-1),from)) piece.push(from);
        if(!samePoint(piece.at(-1),to)) piece.push(to);
      }
      distance=end;
    }
    if(piece.length>1) clipped.push(piece);
  }
  return {segments:clipped,hidden};
}

function worldPoint([lat,lng],origin) {
  const latitude=Math.max(-latLimit,Math.min(latLimit,lat))*Math.PI/180;
  return [(origin+longitudeDelta(lng,origin)+180)/360*tileSize,
    (.5-Math.asinh(Math.tan(latitude))/(2*Math.PI))*tileSize];
}

export function storyMapViewport(segments,width,height) {
  const origin=segments[0]?.[0]?.[1];
  if(!Number.isFinite(origin)) return;
  const world=segments.map(path=>path.map(item=>worldPoint(item,origin)));
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(const path of world) for(const [x,y] of path) {
    left=Math.min(left,x);right=Math.max(right,x);
    top=Math.min(top,y);bottom=Math.max(bottom,y);
  }
  const dx=right-left,dy=bottom-top;
  if(!dx&&!dy) return;
  const fit=Math.min((width-130)/Math.max(dx,1e-9),(height-132)/Math.max(dy,1e-9));
  if(!Number.isFinite(fit)||fit<=0) return;
  const zoom=Math.max(0,Math.min(19,Math.floor(Math.log2(fit/1.55))));
  const count=2**zoom;
  const scale=Math.min(2.4,fit/count);
  const xStart=(left+right)*count/2-width/(2*scale);
  const yStart=(top+bottom)*count/2-height/(2*scale);
  const pathPixels=world.map(path=>path.map(([px,py])=>[(px*count-xStart)*scale,(py*count-yStart)*scale]));
  const tiles=[];
  const x0=Math.floor(xStart/tileSize),x1=Math.ceil((xStart+width/scale)/tileSize);
  const y0=Math.max(0,Math.floor(yStart/tileSize)),y1=Math.min(count,Math.ceil((yStart+height/scale)/tileSize));
  if((x1-x0)*(y1-y0)<=20) {
    for(let y=y0;y<y1;y++) for(let x=x0;x<x1;x++) {
      const url=mapTiles+zoom+'/'+((x%count+count)%count)+'/'+y+'.png';
      tiles.push({url,x:(x*tileSize-xStart)*scale,y:(y*tileSize-yStart)*scale});
    }
  }
  return {paths:pathPixels,tiles,tileWidth:tileSize*scale,zoom};
}

export function createStoryTileLoader() {
  const cache=new Map();
  return url=>{
    if(cache.has(url)) return cache.get(url);
    const task=new Promise((resolve,reject)=>{
      const image=new Image();
      image.crossOrigin='anonymous';
      const finish=(result,error)=>{
        clearTimeout(timeout);
        image.onload=image.onerror=null;
        if(error) {image.removeAttribute('src');reject(error);}
        else resolve(result);
      };
      const failure=()=>finish(undefined,new Error('Fond cartographique indisponible.'));
      const timeout=setTimeout(failure,3500);
      image.onload=()=>finish(image);
      image.onerror=failure;
      image.src=url;
    });
    cache.set(url,task);
    task.catch(()=>{if(cache.get(url)===task)cache.delete(url);});
    return task;
  };
}
