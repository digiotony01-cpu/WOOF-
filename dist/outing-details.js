import {pointDistance} from './footprint.js?v=48';
import {parseGpx} from './gpx.js?v=48';

const sourceDate=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'});
const maxGpxBytes=512_000;
const point=([lat,lng])=>({lat,lng});

export function outingAccessLabel(outing) {
  return outing.dogAccessDocumented?'Accès chiens documenté':'Accès chiens à vérifier';
}

export function outingSourceLabel(source) {
  const date=new Date(source.checkedOn);
  if(!Number.isFinite(date.getTime())) return source.name;
  return source.name+(source.dataset?' · extrait du ':' · source consultée le ')+sourceDate.format(date);
}

export function outingDirections(outing) {
  const reference=outing.referencePoint===true;
  const url=new URL(reference?'https://www.google.com/maps/search/':'https://www.google.com/maps/dir/');
  url.searchParams.set('api','1');
  url.searchParams.set(reference?'query':'destination',outing.center.join(','));
  const label=reference?'Ouvrir le repère':outing.trace||outing.source.imported||outing.source.officialTrack?'Aller au début du tracé':'Aller au départ';
  return {href:url.href,label};
}

export function outingConditions(outing) {
  return [
    ['Terrain',outing.terrain||'À vérifier'],
    ['Eau potable',outing.drinkingWater||'À vérifier'],
    ['Ombre',outing.shade||'À vérifier'],
  ];
}

export function officialOuting(outing,route) {
  if(pointDistance(point(outing.center),point(route.center))>200) {
    throw new Error('Le départ du fichier diffère de celui de la fiche.');
  }
  const closed=pointDistance(point(route.center),point(route.path.at(-1)))<40;
  return {...outing,center:route.center,referencePoint:false,
    duration:outing.officialDuration??outing.duration,distanceKm:route.meters/1000,
    summary:closed?'Boucle officielle complète':'Tracé officiel · retour à prévoir',
    source:{...outing.source,officialTrack:true}};
}

export async function fetchOfficialOuting(outing,signal) {
  const response=await fetch(outing.source.routeUrl,{signal,credentials:'omit'});
  if(!response.ok||Number(response.headers.get('Content-Length'))>maxGpxBytes) throw new Error('Tracé indisponible.');
  const file=await response.blob();
  if(file.size>maxGpxBytes) throw new Error('Fichier GPX trop volumineux.');
  const routes=parseGpx(await file.text());
  if(routes.length!==1) throw new Error('Ce GPX comporte plusieurs segments.');
  const [route]=routes;
  return {outing:officialOuting(outing,route),path:route.path};
}
