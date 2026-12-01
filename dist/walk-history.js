export const historyPageSize=12;
export const historyPeriods=[
  ['all','Toutes les dates'],
  ['recent','7 derniers jours'],
  ['month','Ce mois-ci'],
];

export function filterWalkHistory(walks,{dogId=null,period='all'}={},now=Date.now()) {
  const start=new Date(now);
  start.setHours(0,0,0,0);
  const end=new Date(start);
  end.setDate(end.getDate()+1);
  if(period==='recent') start.setDate(start.getDate()-6);
  if(period==='month') start.setDate(1);
  return walks.filter(walk=>(dogId===null||walk.dog===dogId)&&
    (period==='all'||(walk.started>=start.getTime()&&walk.started<end.getTime())));
}
