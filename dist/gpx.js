import {validPosition} from './footprint.js?v=24';
import {prepareRoute} from './route-guide.js?v=24';

const xml={ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&apos;' };
const escape=value=>String(value).replace(/[&<>"']/g,char=>xml[char]);

export function buildGpx(name,segments,{description,source}={}) {
  const points=segments.filter(segment=>segment.length>1).map(segment=>'<trkseg>'+
    segment.map(([lat,lng])=>'<trkpt lat="'+lat.toFixed(5)+'" lon="'+lng.toFixed(5)+'"/>').join('')+'</trkseg>').join('');
  if(!points) throw new Error('Ce trajet ne contient pas assez de points pour être exporté.');
  const metadata=description||source?'<metadata>'+
    (description?'<desc>'+escape(description)+'</desc>':'')+(source?'<link href="'+escape(source)+'"/>':'')+'</metadata>':'';
  return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="WOOF" xmlns="http://www.topografix.com/GPX/1/1">'+
    metadata+'<trk><name>'+escape(name)+'</name>'+points+'</trk></gpx>';
}

const localName=node=>node?.localName?.split(':').at(-1);
const children=(node,name)=>Array.from(node.children).filter(child=>localName(child)===name);
const decimal=/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/;

export function parseGpx(text,Parser=DOMParser) {
  if(typeof text!=='string'||/<!\s*(?:DOCTYPE|ENTITY)\b/i.test(text)) throw new Error('Choisis un fichier GPX standard.');
  const document=new Parser().parseFromString(text,'application/xml');
  const root=document.documentElement;
  if(localName(root)!=='gpx'||document.querySelector('parsererror')) throw new Error('Ce fichier GPX n’a pas pu être lu.');
  const routes=[];
  function add(name,nodes) {
    if(nodes.length<2) return;
    if(nodes.length>5000) throw new Error('Un segment dépasse 5 000 points. Divise-le en sections plus courtes.');
    const path=nodes.map(node=>{
      const north=node.getAttribute('lat')?.trim(), east=node.getAttribute('lon')?.trim();
      const lat=Number(north), lng=Number(east);
      if(!decimal.test(north??'')||!decimal.test(east??'')||!validPosition({lat,lng})) {
        throw new Error('Le fichier contient des coordonnées GPS invalides.');
      }
      return [lat,lng];
    });
    const route=prepareRoute(path);
    if(route) routes.push({name,path,center:path[0],meters:route.length});
  }
  for(const node of Array.from(root.children)) {
    const type=localName(node);
    if(type!=='trk'&&type!=='rte') continue;
    const name=children(node,'name')[0]?.textContent.trim().slice(0,125)||'Parcours importé '+(routes.length+1);
    if(type==='rte') add(name,children(node,'rtept'));
    else {
      const segments=children(node,'trkseg');
      segments.forEach((segment,index)=>add(segments.length>1?name+' · segment '+(index+1):name,children(segment,'trkpt')));
    }
  }
  if(!routes.length) throw new Error('Ce fichier GPX ne contient pas de parcours utilisable.');
  return routes;
}

export function downloadFile(name,blob) {
  const url=URL.createObjectURL(blob);
  const anchor=document.createElement('a');
  anchor.href=url;
  anchor.download=name;
  anchor.hidden=true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2000);
}

export function downloadGpx(name,filename,segments,metadata) {
  downloadFile(filename,new Blob([buildGpx(name,segments,metadata)],{type:'application/gpx+xml'}));
}
