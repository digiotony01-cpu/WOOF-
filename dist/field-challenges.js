import {gpsMode} from './gps-session.js?v=40';
import {trackPointCount} from './footprint.js?v=40';

const dayMs=86_400_000;
const weekMs=7*dayMs;
const mondayOrigin=Date.UTC(1970,0,5);

function dayKey(date) {
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
}

const rotations=[
  {
    label:'Les petits pas',icon:'timer',
    description:'Enregistre une balade GPS de 25 min ou moins sur deux jours différents.',
    count:walks=>new Set(walks.filter(walk=>walk.elapsed<=25*60_000).map(walk=>walk.day)).size,
  },
  {
    label:'Deux nouveaux départs',icon:'route',
    description:'Enregistre deux itinéraires préparés différents en GPS cette semaine.',
    count:walks=>new Set(walks.map(walk=>walk.routeName).filter(Boolean)).size,
  },
  {
    label:'Semaine et week-end',icon:'calendar-days',
    description:'Enregistre une balade GPS en semaine et une autre le week-end.',
    count:walks=>new Set(walks.map(walk=>new Date(walk.day).getUTCDay()).map(day=>day===0||day===6)).size,
  },
];

function challenge(id,title,startsAt,goal,amount) {
  return {id,...title,startsAt,goal,progress:Math.min(goal,amount),unlocked:amount>=goal};
}

export function fieldChallenges(profile,now=Date.now()) {
  const local=new Date(now), today=dayKey(local);
  const monday=today-((local.getDay()+6)%7)*dayMs;
  const month=Date.UTC(local.getFullYear(),local.getMonth(),1);
  const turn=Math.floor((monday-mondayOrigin)/weekMs);
  const rotation=rotations[((turn%rotations.length)+rotations.length)%rotations.length];
  const relevant=Math.min(monday,month), thisWeek=[], monthDays=new Set();
  for(const walk of profile?.walks??[]) {
    if(walk.mode!==gpsMode||trackPointCount(walk)<2||
      !(walk.meters>=8)||!Number.isSafeInteger(walk.ended)||walk.ended>now||walk.ended<relevant-dayMs) continue;
    const day=dayKey(new Date(walk.ended));
    if(day>=month) monthDays.add(day);
    if(day>=monday) {
      thisWeek.push({
        day,elapsed:Math.max(0,walk.elapsed??(walk.ended-walk.started)),
        routeName:typeof walk.routeName==='string'?walk.routeName.trim().toLocaleLowerCase('fr'):'',
      });
    }
  }
  return [
    challenge('weekly-variety',rotation,monday,2,rotation.count(thisWeek)),
    challenge('monthly-rhythm',{
      label:'Le carnet du mois',icon:'paw-print',
      description:'Sors en GPS sur six jours de ton choix au cours du mois.',
    },month,6,monthDays.size),
  ];
}
