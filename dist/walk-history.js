export const historyPageSize=12;
export const walkTitleLimit=80;
export const historyPeriods=[
  ['all','Toutes les dates'],
  ['recent','7 derniers jours'],
  ['month','Ce mois-ci'],
];

export function cleanWalkTitle(value) {
  return typeof value==='string'?[...value.trim().replace(/\s+/gu,' ')].slice(0,walkTitleLimit).join(''):'';
}

const searchText=value=>value.toLocaleLowerCase('fr').normalize('NFD').replace(/\p{Diacritic}/gu,'').replace(/œ/g,'oe');

export function filterWalkHistory(walks,{dogId=null,period='all',favoritesOnly=false,query='',searchLabel=()=>''}={},now=Date.now()) {
  const start=new Date(now);
  start.setHours(0,0,0,0);
  const end=new Date(start);
  end.setDate(end.getDate()+1);
  if(period==='recent') start.setDate(start.getDate()-6);
  if(period==='month') start.setDate(1);
  const words=searchText(query.trim()).split(/\s+/u).filter(Boolean);
  return walks.filter(walk=>{
    if(dogId!==null&&!(walk.dogIds??[walk.dog]).includes(dogId)) return false;
    if(favoritesOnly&&walk.favorite!==true) return false;
    if(period!=='all'&&!(walk.started>=start.getTime()&&walk.started<end.getTime())) return false;
    if(!words.length) return true;
    const text=searchText([walk.title,walk.routeName,searchLabel(walk)].filter(Boolean).join(' '));
    return words.every(word=>text.includes(word));
  });
}
