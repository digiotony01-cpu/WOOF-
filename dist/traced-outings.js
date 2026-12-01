import {pointDistance as meters} from './footprint.js?v=18';

export const outingDurations={short:15, half:30, hour:60, long:120};
const radius=35;
const pace=3.5;
const minutesLabel=minutes=>minutes>=60?Math.floor(minutes/60)+' h'+(minutes%60?' '+minutes%60:''):minutes+' min';
const directionsLabel='Temps de marche estimé, hors pauses. Vérifie le terrain et l’accès aux chiens avant de partir.';
const osmDataset='https://www.data.gouv.fr/datasets/itineraires-de-randonnee-dans-openstreetmap';
const sitgDataset='https://sitg.ge.ch/donnees/ffp-itin-pedestres-thematiques';
const protectedSources=new Map();
let indexPromise;

function json(path) {
  return fetch('data/outings/'+path+'.json?v=18').then(response=>{
    if(!response.ok) throw new Error('Les tracés ne sont pas disponibles.');
    return response.json();
  });
}

function getIndex() {
  indexPromise??=json('index').catch(error=>{indexPromise=undefined;throw error;});
  return indexPromise;
}

function readCell(cell) {
  if(!protectedSources.has(cell)) {
    protectedSources.set(cell,json(cell).catch(error=>{protectedSources.delete(cell);throw error;}));
  }
  return protectedSources.get(cell);
}

export async function nearbyOutingRows(city) {
  const {cells,date}=await getIndex();
  const latMargin=radius/110;
  const lngMargin=latMargin/Math.max(.15,Math.cos(city.lat*Math.PI/180));
  const keys=cells.filter(cell=>{
    const [lat,lng]=cell.split('_').map(Number);
    return lat<=city.lat+latMargin&&lat+1>=city.lat-latMargin&&lng<=city.lng+lngMargin&&lng+1>=city.lng-lngMargin;
  });
  const settled=await Promise.allSettled(keys.map(async cell=>
    (await readCell(cell)).map(row=>({row,cell,date})).filter(({row})=>
      meters(city,{lat:row[2],lng:row[3]})<=radius*1000)));
  const routes=settled.flatMap(result=>result.status==='fulfilled'?result.value:[]);
  return {routes,incomplete:settled.some(result=>result.status==='rejected')};
}

function makeOuting({row,cell,date},filter,center) {
  const [id,name,lat,lng,km,loop,postedTime,encoded]=row;
  const target=outingDurations[filter];
  if(!target) return null;
  const speed=postedTime?Math.min(5.5,Math.max(1.2,km*60/postedTime)):pace;
  const fullLoop=Boolean(loop)&&km/speed*60<=target;
  const length=fullLoop?km:Math.min(km*2,speed*target/60);
  const approx=Math.min(target,Math.ceil(length/speed*60));
  const minimum={short:5,half:16,hour:31,long:61}[filter];
  if(approx<minimum) return null;
  const swiss=id.startsWith('ch-');
  const source={
    name:swiss?'Données SITG · Genève':'© OpenStreetMap et ses contributeurs · magOSM · ODbL',
    url:swiss?sitgDataset:'https://www.openstreetmap.org/relation/'+id.slice(3),
    licence:swiss?'https://sitg.ge.ch/ressources/conditions-utilisation-donnees':osmDataset,
    checkedOn:date, dataset:true,
  };
  return {
    id:[cell,id,filter].join('~'),name,center:[lat,lng],
    city:swiss?'Canton de Genève':'France métropolitaine',
    distanceFromCenterKm:center?meters(center,{lat,lng})/1000:undefined,
    duration:{label:'Env. '+minutesLabel(approx),max:approx},
    distanceKm:length, trace:encoded, fraction:fullLoop?1:length/(2*km),
    loop:fullLoop, summary:fullLoop?'Boucle':'Aller-retour sur le même tracé',
    access:directionsLabel, source,
  };
}

export function tracedOutings(rows,filter,center) {
  return rows.map(row=>makeOuting(row,filter,center)).filter(Boolean)
    .sort((a,b)=>(a.distanceFromCenterKm??0)-(b.distanceFromCenterKm??0)||a.name.localeCompare(b.name,'fr'));
}

export async function loadSavedTrace(id) {
  const [cell,sourceId,filter]=id.split('~');
  if(!/^-?\d{1,2}_-?\d{1,2}$/.test(cell)||! /^(fr|ch)-\d+$/.test(sourceId??'')||!Object.hasOwn(outingDurations,filter)) return null;
  const {cells,date}=await getIndex();
  if(!cells.includes(cell)) return null;
  const row=(await readCell(cell)).find(item=>item[0]===sourceId);
  return row?makeOuting({row,cell,date},filter):null;
}

function decode(encoded) {
  const track=[];
  const coordinates=[0,0];
  let index=0;
  while(index<encoded.length) {
    for(let axis=0;axis<2;axis++) {
      let value=0,shift=0,part;
      do {
        part=encoded.charCodeAt(index++)-63;
        if(!Number.isInteger(part)||part<0||part>63||shift>30) throw new Error('Tracé invalide.');
        value|=(part&31)<<shift;
        shift+=5;
      } while(part>=32);
      coordinates[axis]+=value&1?~(value>>1):value>>1;
    }
    track.push([coordinates[0]/100_000,coordinates[1]/100_000]);
  }
  return track;
}

export function outingTrack(outing) {
  if(!outing.trace) return [];
  const track=decode(outing.trace);
  if(outing.loop) return track;
  const length=[];
  for(let i=1;i<track.length;i++) {
    const [lat,lng]=track[i-1], [lat2,lng2]=track[i];
    length.push(meters({lat,lng},{lat:lat2,lng:lng2}));
  }
  let remaining=length.reduce((total,distance)=>total+distance,0)*outing.fraction;
  const way=[track[0]];
  for(let i=0;i<length.length;i++) {
    if(length[i]<=remaining) {
      way.push(track[i+1]);
      remaining-=length[i];
    } else {
      const [lat,lng]=track[i], [lat2,lng2]=track[i+1];
      const ratio=remaining/length[i];
      if(ratio>0) way.push([lat+(lat2-lat)*ratio,lng+(lng2-lng)*ratio]);
      break;
    }
  }
  return [...way,...way.slice(0,-1).reverse()];
}

export function outingGpx(outing,track) {
  const escape=value=>String(value).replace(/[&<>]/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[char]));
  const name=escape(outing.name);
  return '<?xml version="1.0" encoding="UTF-8"?><gpx version="1.1" creator="WOOF" xmlns="http://www.topografix.com/GPX/1/1">'+
    '<metadata><desc>'+escape(outing.source.name)+' · '+escape(outing.source.checkedOn)+' · Tracé simplifié</desc>'+
    '<link href="'+escape(outing.source.url)+'"/></metadata><trk><name>'+name+'</name><trkseg>'+
    track.map(([lat,lng])=>'<trkpt lat="'+lat.toFixed(5)+'" lon="'+lng.toFixed(5)+'"/>').join('')+'</trkseg></trk></gpx>';
}
