import {trackPointCount} from './footprint.js?v=33';

const objectives = [
  {
    id:'first-walk',
    label:'Première patte',
    description:'Enregistrer une première promenade, même courte.',
    art:'paw',
    counter:'walks',
    goal:1,
  },
  {
    id:'walk-again',
    label:'On y retourne',
    description:'Enregistrer deux promenades à son rythme.',
    art:'trail',
    counter:'walks',
    goal:2,
  },
  {
    id:'first-mark',
    label:'Terrain de jeu',
    description:'Poser une empreinte qui compte sur la carte.',
    art:'territory',
    counter:'marks',
    goal:1,
  },
];

const array = value => Array.isArray(value) ? value : [];
const count = value => Number.isSafeInteger(value) && value>=0 ? value : undefined;
const isCell = value => typeof value==='string' && /^[0-9a-f]{15}$/i.test(value);
const acceptedKinds = new Set(['conquis','renforcé','contesté']);
const day = 86_400_000;

function savedWalk(walk) {
  return typeof walk?.id==='string' && walk.id.trim()!=='' &&
    Number.isSafeInteger(walk.started) && walk.started>=0 &&
    Number.isSafeInteger(walk.ended) && walk.ended>=walk.started &&
    (walk.mode!=='gps'||(trackPointCount(walk)>=2&&walk.meters>=8));
}

function acceptedMark(mark) {
  return isCell(mark?.cell) && acceptedKinds.has(mark.kind);
}

export function getAdventureProgress(profile, recent) {
  const walks=array(profile?.walks).filter(savedWalk);
  const walkCount=count(profile?.adventureStats?.walkCount) ?? new Set(walks.map(walk=>walk.id)).size;
  const markCount=count(profile?.adventureStats?.markCount) ?? 0;
  const hasMark=markCount>0 || walks.some(walk=>(count(walk.marks) ?? 0)>0) ||
    [profile?.markLog,profile?.marks,profile?.claims,recent?.marks].some(records=>array(records).some(acceptedMark)) ||
    array(recent?.territories).some(record=>record?.mine===true && isCell(record.cell) &&
      Number.isFinite(record.score) && record.score>0);
  const current={walks:walkCount,marks:Number(hasMark)};
  return objectives.map(({counter,...objective})=>{
    const progress=Math.min(objective.goal,current[counter]);
    return {...objective,progress,unlocked:progress===objective.goal};
  });
}

export function expeditionWindow(now = Date.now()) {
  const weekday=(new Date(now).getUTCDay()+6)%7;
  const startsAt=(Math.floor(now/day)-weekday)*day;
  return {startsAt,endsAt:startsAt+7*day};
}

function weeklyActivity(profile,recent,startsAt,now) {
  const countedWalks=new Set(), walkDays=new Set(), cells=new Set();
  const inWeek=time=>Number.isSafeInteger(time) && time>=startsAt && time<=now;
  for (const walk of array(profile?.walks)) {
    if (!savedWalk(walk) || countedWalks.has(walk.id)) continue;
    const at=count(walk.savedAt) ?? walk.ended;
    if (!inWeek(at)) continue;
    countedWalks.add(walk.id);
    walkDays.add(Math.floor(at/day));
  }
  for (const marks of [profile?.markLog,profile?.marks,profile?.claims,recent?.marks]) {
    for (const mark of array(marks)) {
      if (acceptedMark(mark) && inWeek(mark.at)) cells.add(mark.cell.toLowerCase());
    }
  }
  const stats=profile?.expeditionStats?.startsAt===startsAt ? profile.expeditionStats : {};
  return {
    walkCount:count(stats.walkCount) ?? countedWalks.size,
    walkDays:count(stats.walkDays) ?? walkDays.size,
    cellCount:count(stats.cellCount) ?? cells.size,
  };
}

function goal({id,label,description,art},amount,target) {
  const progress=Math.min(amount,target);
  return {id,label,description,art,goal:target,progress,unlocked:progress===target};
}

export function getExpeditionProgress(profile,recent,now=Date.now()) {
  const window=expeditionWindow(now);
  const {walkCount,walkDays,cellCount}=weeklyActivity(profile,recent,window.startsAt,now);
  const first=goal({
    id:'weekly-walk',label:'Prendre l’air',art:'paw',
    description:'Enregistrer une promenade cette semaine. Une courte sortie suffit.',
  },walkCount,1);
  const rhythm=goal({
    id:'weekly-days',label:'Deux jours dehors',art:'trail',
    description:'Enregistrer une promenade sur deux jours différents de la semaine.',
  },walkDays,2);
  const byWalk=goal({
    id:'days',label:'3 jours de promenade',art:'trail',
    description:'Enregistrer des promenades sur trois jours différents de la semaine.',
  },walkDays,3);
  const byCell=goal({
    id:'cells',label:'2 cellules différentes',art:'territory',
    description:'Poser une empreinte validée dans deux cellules différentes de la carte.',
  },cellCount,2);
  const alternatives=profile?.game===true || byCell.unlocked ? [byWalk,byCell] : [byWalk];
  const active=alternatives.includes(byCell) && byCell.progress/byCell.goal>byWalk.progress/byWalk.goal ? byCell : byWalk;
  const discovery={
    ...active,id:'weekly-explore',label:'L’aventure à votre rythme',
    description:alternatives.length>1 ?
      'Sortir sur trois jours différents ou poser une empreinte dans deux cellules différentes.' :
      byWalk.description,
    alternatives,
  };
  const missions=[first,rhythm,discovery];
  return {...window,completed:missions.filter(mission=>mission.unlocked).length,total:missions.length,missions};
}
