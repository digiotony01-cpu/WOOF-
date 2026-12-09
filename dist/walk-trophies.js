import {gpsMode} from './gps-session.js?v=48';
import {pointDistance,recordedDistance,validPosition} from './footprint.js?v=48';

const format = new Intl.NumberFormat('fr-FR');
const dayMs = 86_400_000;
const dateParts = new Intl.DateTimeFormat('fr-FR',{year:'numeric',month:'numeric',day:'numeric',hour:'numeric',hourCycle:'h23'});

function series(key,entries,describe) {
  return entries.map(([goal,label])=>({id:key+'-'+goal,key,goal,label,description:describe(goal)}));
}
const km = meters=>format.format(meters/1000)+' km';
export const trophyGroups = [
  ['distance','Kilomètres cumulés',series('total',[[1000,'Premières traces'],[5000,'La patte légère'],[10000,'À force de pattes'],[25000,'Truffe au vent'],[50000,'Le chemin des habitués'],[100000,'Cent bornes, quatre pattes'],[250000,'Toujours partants'],[500000,'Les grandes pattes']],goal=>km(goal)+' au total')],
  ['outing','Une seule balade',series('longest',[[1000,'La balade prend forme'],[2000,'Encore un petit tour'],[3000,'La truffe à l’aventure'],[5000,'La grande virée'],[8000,'La balade du dimanche'],[10000,'Les dix bornes']],goal=>km(goal)+' en une balade')],
  ['rhythm','Rythme de balade',[
    ...series('count',[[1,'La laisse est de sortie'],[5,'On remet ça ?'],[10,'La laisse attend à la porte'],[25,'Promeneur du quartier'],[50,'Toujours à l’heure de la balade'],[100,'La laisse a vécu']],goal=>goal+' balade'+(goal===1?' enregistrée':'s enregistrées')),
    ...series('days',[[7,'On prend le pli'],[30,'Un mois de petits tours']],goal=>goal+' jours de balade différents'),
    ...series('streak',[[3,'Jamais deux sans trois'],[7,'La semaine à quatre pattes'],[14,'Deux semaines au grand air'],[30,'La laisse quotidienne']],goal=>goal+' jours de balade consécutifs'),
    ...series('perDay',[[2,'Le doublé'],[3,'Trois tours de laisse'],[4,'Quatre sorties, quatre pattes']],goal=>goal+' balades dans une journée'),
  ]],
  ['night','À toute heure',[
    ['dawn','Aux aurores','Départ de 5 h à 7 h'],
    ['morning','La patte matinale','Départ de 7 h à 9 h'],
    ['noon','La pause truffe','Départ de 12 h à 14 h'],
    ['evening','L’heure dorée','Départ de 18 h à 20 h'],
    ['late','Un dernier tour','Départ de 20 h à 23 h'],
    ['night','La truffe sous les étoiles','Départ de 23 h à 5 h'],
  ].map(([key,label,description])=>({id:key,key,label,goal:1,description}))],
  ['territory','Territoires',[
    ...series('marks',[[1,'Première patte sur la carte'],[5,'Le coin de la truffe'],[15,'Pattes de quartier'],[30,'La carte aux empreintes']],goal=>goal+' zone'+(goal===1?' marquée':'s marquées')+' à des emplacements distincts'),
    ...series('area',[[500,'Un coin à soi'],[2000,'Le domaine des pattes'],[10000,'Un hectare de flair'],[50000,'Le royaume des truffes']],goal=>format.format(goal)+' m² de territoire cumulé, chevauchements déduits'),
    ...series('contests',[[1,'Terrain disputé'],[5,'Le flair du rival'],[15,'Le derby des pattes']],goal=>goal+' marquage'+(goal===1?'':'s')+' sur des territoires d’autres Woofeurs'),
    {id:'return',key:'return',goal:1,label:'On connaît le chemin',description:'Revenir marquer une zone lors d’une autre balade'},
  ]],
  ['friends','Entre Woofeurs',[
    ...series('friends',[[1,'Copains de truffe'],[3,'Le cercle des pattes'],[10,'La bande du quartier']],goal=>goal+' ami'+(goal===1?' ajouté':'s ajoutés')+' à la fiche de ton chien'),
    ...series('together',[[1,'En bonne compagnie'],[5,'La bande en balade'],[10,'Les inséparables']],goal=>goal+' balade'+(goal===1?' à proximité d’un Woofeur en direct':'s à proximité d’un Woofeur en direct')),
    ...series('dogs',[[2,'Huit pattes en vadrouille'],[3,'La petite meute']],goal=>goal+' chiens ou plus sur une balade'),
    {id:'duo',key:'duo',goal:10,label:'Le duo fidèle',description:'10 balades avec le même chien'},
  ]],
  ['memories','Souvenirs',[
    ...series('photos',[[1,'L’album s’ouvre'],[5,'Truffe en vedette'],[20,'L’album des chemins']],goal=>goal+' balade'+(goal===1?' photographiée':'s photographiées')),
    ...series('favorites',[[1,'Mon chemin préféré'],[5,'La collection de petits bonheurs']],goal=>goal+' balade'+(goal===1?' en favori':'s en favori')),
  ]],
];

function localStart(timestamp,offset) {
  if(Number.isInteger(offset)&&Math.abs(offset)<=840) {
    const local=timestamp-offset*60_000;
    return {day:Math.floor(local/dayMs),hour:new Date(local).getUTCHours()};
  }
  const local = Object.fromEntries(dateParts.formatToParts(timestamp).map(({type,value})=>[type,Number(value)]));
  return {day:Math.floor(Date.UTC(local.year,local.month-1,local.day)/dayMs),hour:local.hour};
}

// Integrate the union of horizontal slices through the circles in metre-wide steps.
function circleArea(circles,dogId) {
  const meterDegrees=111_195;
  const events=circles.flatMap(circle=>[
    {y:circle.lat*meterDegrees-circle.radius,circle,enter:true},
    {y:circle.lat*meterDegrees+circle.radius,circle,enter:false},
  ]).sort((a,b)=>a.y-b.y);
  const active=new Set();
  let area=0, previous=events[0]?.y;
  for(const event of events) {
    const span=event.y-previous;
    if(active.size&&span>0) {
      const steps=Math.ceil(span);
      const step=span/steps;
      for(let index=0;index<steps;index++) {
        const y=previous+(index+.5)*step;
        const longitudeScale=meterDegrees*Math.cos(y/meterDegrees*Math.PI/180);
        const circumference=360*longitudeScale;
        const intervals=[];
        for(const circle of active) {
          const center=(circle.lng+180)*longitudeScale;
          const half=Math.sqrt(Math.max(0,circle.radius**2-(y-circle.lat*meterDegrees)**2));
          const left=center-half,right=center+half;
          intervals.push([Math.max(0,left),Math.min(circumference,right),circle]);
          if(left<0) intervals.push([circumference+left,circumference,circle]);
          if(right>circumference) intervals.push([0,right-circumference,circle]);
        }
        if(dogId!==undefined) {
          const edges=intervals.flatMap(([l,r])=>[l,r]).sort((a,b)=>a-b);
          for(let index=1;index<edges.length;index++) {
            const middle=(edges[index-1]+edges[index])/2;
            let owner;
            for(const [left,right,circle] of intervals) {
              if(left<=middle&&middle<right&&(!owner||circle.order>owner.order)) owner=circle;
            }
            if(owner?.dogId===dogId) area+=(edges[index]-edges[index-1])*step;
          }
          continue;
        }
        intervals.sort((a,b)=>a[0]-b[0]);
        let end=0;
        for(const [left,right] of intervals) {
          area+=Math.max(0,right-Math.max(end,left))*step;
          end=Math.max(end,right);
        }
      }
    }
    if(event.enter) active.add(event.circle);
    else active.delete(event.circle);
    previous=event.y;
  }
  return Math.round(area);
}

export function markedArea(marks,dogId) {
  const circles=marks.filter(point=>validPosition(point)&&Math.abs(point.lat)<89.99)
    .map((point,order)=>({...point,order,radius:(point.diameter??10)/2}));
  return circleArea(circles,dogId);
}

function territoryStats(walks) {
  const circles=new Map(), centers=[];
  let revisited=0;
  for(const walk of walks) {
    for(const point of walk.territoryPoints??[]) {
      if(!validPosition(point)||Math.abs(point.lat)>89.99) continue;
      const radius=([10,50,100,150].includes(point.diameter)?point.diameter:10)/2;
      circles.set([point.lat,point.lng,radius].join(','),{...point,radius});
      const center=centers.find(other=>Math.abs(other.lat-point.lat)<.00005&&pointDistance(point,other)<5);
      if(!center) centers.push({...point,walkId:walk.id});
      else {
        if(center.walkId!==walk.id) revisited=1;
        if(point.contested===true) center.contested=true;
      }
    }
  }
  return {area:circleArea([...circles.values()]),marks:centers.length,
    contests:centers.filter(point=>point.contested===true).length,return:revisited};
}

export function walkTrophies(profile,photos=[]) {
  const walks = (profile?.walks??[]).filter(walk=>walk.mode===gpsMode&&Number.isFinite(walk.started));
  const stats = {count:0,total:0,longest:0,dogs:0,perDay:0,streak:0,duo:0,together:0,favorites:0};
  const days = new Map(), dogs = new Map(), walked = new Set();
  for(const walk of walks) {
    const meters = Number.isFinite(walk.trackDistance)?walk.trackDistance:recordedDistance(walk.points??[]);
    if(!(walk.pointCount||walk.points?.length||meters)) continue;
    walked.add(walk.id);
    stats.count++;
    stats.total+=meters;
    stats.longest=Math.max(stats.longest,meters);
    if(walk.favorite) stats.favorites++;
    if(walk.withWoofer===true) stats.together++;
    const attendees = new Set((walk.dogIds??[walk.dog]).filter(id=>id!=null));
    stats.dogs=Math.max(stats.dogs,attendees.size);
    for(const id of attendees) {
      const count=(dogs.get(id)??0)+1;
      dogs.set(id,count);
      stats.duo=Math.max(stats.duo,count);
    }
    const {day,hour}=localStart(walk.started,walk.localOffset);
    const count=(days.get(day)??0)+1;
    days.set(day,count);
    stats.perDay=Math.max(stats.perDay,count);
    const slot=hour<5||hour>=23?'night':hour<7?'dawn':hour<9?'morning':
      hour>=12&&hour<14?'noon':hour>=18&&hour<20?'evening':hour>=20?'late':null;
    if(slot) stats[slot]=1;
  }
  let previous, streak=0;
  for(const day of [...days.keys()].sort((a,b)=>a-b)) {
    streak=day===previous+1?streak+1:1;
    stats.streak=Math.max(stats.streak,streak);
    previous=day;
  }
  stats.days=days.size;
  stats.friends=new Set((profile?.friends??[]).map(entry=>entry.friend?.id).filter(Boolean)).size;
  stats.photos=new Set(photos.map(photo=>photo.walkId).filter(id=>walked.has(id))).size;
  Object.assign(stats,territoryStats(walks));
  return trophyGroups.map(([art,label,trophies])=>({art,label,trophies:trophies.map(trophy=>{
    const value=stats[trophy.key]??0;
    return {...trophy,value,earned:value>=trophy.goal};
  })}));
}
