import {fieldChallenges} from './field-challenges.js?v=37';
import {gpsWeekProgress} from './gps-week.js?v=37';
import {getAdventureProgress,getExpeditionProgress} from './adventures.js?v=37';

export const missionPoints = Object.freeze({
  'first-walk':20,
  'walk-again':30,
  'first-mark':20,
  'weekly-walk':10,
  'weekly-days':15,
  'weekly-explore':20,
  'weekly-complete':15,
  'gps-week':25,
  'weekly-variety':30,
  'monthly-rhythm':60,
});

export const mapBadges = [
  {id:'compass', label:'Boussole', icon:'compass', tone:'blue', threshold:30},
  {id:'woods', label:'Éclaireur des bois', icon:'trees', tone:'mint', threshold:75},
  {id:'stars', label:'Étoile de la meute', icon:'sparkles', tone:'gold', threshold:120},
  {id:'moon', label:'Patte de nuit', icon:'moon', tone:'iris', threshold:125},
  {id:'crest', label:'Blason des sentiers', icon:'shield', tone:'sun', threshold:1000},
  {id:'field', label:'Patte des grands chemins', icon:'paw-print', tone:'mint', threshold:1500},
  {id:'horizon', label:'Boussole boréale', icon:'compass', tone:'blue', threshold:2750},
];

export const reportStyles = [
  {id:'classic', label:'Bleu WOOF', threshold:0, colors:['#241949','#4e37bd','#d8f786']},
  {id:'woodland', label:'Sous-bois', threshold:250, colors:['#12362f','#2b7561','#d8f6ac']},
  {id:'dusk', label:'Heure dorée', threshold:500, colors:['#502642','#aa4b48','#ffe0a6']},
  {id:'moonlight', label:'Clair de lune', threshold:750, colors:['#202246','#534394','#e2c7ff']},
  {id:'summit', label:'L’Or des sommets', threshold:1000, colors:['#302a25','#6b501e','#ffdb7b']},
  {id:'aurora', label:'Aurore boréale', threshold:2000, colors:['#132f43','#246e63','#aff8cf']},
  {id:'wildflower', label:'Fleurs sauvages', threshold:3500, colors:['#4b2455','#8e466d','#ffe392']},
];

export const trophies = [
  {threshold:125,label:'Le premier cap',icon:'compass',tone:'blue',badge:'moon'},
  {threshold:250,label:'La Clairière',icon:'trees',tone:'mint',style:'woodland'},
  {threshold:375,label:'La Piste secrète',icon:'footprints',tone:'iris'},
  {threshold:500,label:'Le Grand Départ',icon:'route',tone:'sun',style:'dusk'},
  {threshold:625,label:'Les Pattes d’or',icon:'paw-print',tone:'gold'},
  {threshold:750,label:'Le Sentier de lune',icon:'moon',tone:'night',style:'moonlight'},
  {threshold:875,label:'L’Étoile polaire',icon:'sparkles',tone:'frost'},
  {threshold:1000,label:'Le Grand Explorateur',icon:'shield',tone:'gold',badge:'crest',style:'summit'},
  {threshold:1250,label:'La Ligne des crêtes',icon:'route',tone:'iris'},
  {threshold:1500,label:'Les Chemins sauvages',icon:'paw-print',tone:'mint',badge:'field'},
  {threshold:2000,label:'L’Aurore',icon:'sparkles',tone:'night',style:'aurora'},
  {threshold:2750,label:'La Grande Traversée',icon:'compass',tone:'frost',badge:'horizon'},
  {threshold:3500,label:'L’Horizon ouvert',icon:'trees',tone:'sun',style:'wildflower'},
];

const lastTrophy=trophies.at(-1).threshold;
const trailStep=500;
function trailTrophy(level) {
  return {threshold:lastTrophy+level*trailStep,label:'Grand Sentier · niveau '+level,
    icon:'route',tone:level%2?'frost':'iris',level};
}

function awardKeys(value) {
  return new Set((Array.isArray(value)?value:[]).filter(key=>{
    if(typeof key!=='string') return false;
    const [id,week,...rest]=key.split('@');
    if(rest.length || !Object.hasOwn(missionPoints,id)) return false;
    const dated=id.startsWith('weekly-')||id.startsWith('monthly-')||id==='gps-week';
    return dated ? /^\d{1,15}$/.test(week||'') : week===undefined;
  }));
}

export function mergeRewardLedgers(previous,incoming) {
  const awards=[...new Set([...awardKeys(previous?.awards),...awardKeys(incoming?.awards)])];
  const unlocked=rewardProgress({awards}).unlocked;
  const equipped=[previous?.equipped,incoming?.equipped].find(id=>unlocked.some(badge=>badge.id===id));
  return {awards,equipped:equipped??null};
}

export function rewardProgress(ledger) {
  const keys=awardKeys(ledger?.awards);
  const points=[...keys].reduce((total,key)=>total+missionPoints[key.split('@')[0]],0);
  const unlocked=mapBadges.filter(badge=>badge.threshold<=points);
  const next=mapBadges.find(badge=>badge.threshold>points);
  const equipped=unlocked.find(badge=>badge.id===ledger?.equipped);
  const earnedTrophies=trophies.filter(trophy=>trophy.threshold<=points);
  const trailLevel=Math.max(0,Math.floor((points-lastTrophy)/trailStep));
  const earnedTrophyCount=earnedTrophies.length+trailLevel;
  for(let level=Math.max(1,trailLevel-2);level<=trailLevel;level++) earnedTrophies.push(trailTrophy(level));
  const nextTrophy=trophies.find(trophy=>trophy.threshold>points)??trailTrophy(trailLevel+1);
  const styles=reportStyles.filter(style=>style.threshold<=points);
  return {points,unlocked,next,equipped,earnedTrophies,earnedTrophyCount,nextTrophy,styles};
}

export function collectRewards(profile,now=Date.now()) {
  const awards=awardKeys(profile.rewards?.awards);
  for(const mission of getAdventureProgress(profile)) {
    if(mission.unlocked) awards.add(mission.id);
  }
  const week=getExpeditionProgress(profile,null,now);
  for(const mission of week.missions) {
    if(mission.unlocked) awards.add(mission.id+'@'+week.startsAt);
  }
  if(week.missions.every(mission=>awards.has(mission.id+'@'+week.startsAt))) {
    awards.add('weekly-complete@'+week.startsAt);
  }
  const gps=gpsWeekProgress(profile,now);
  if(gps.complete) awards.add('gps-week@'+gps.key);
  for(const mission of fieldChallenges(profile,now)) {
    if(mission.unlocked) awards.add(mission.id+'@'+mission.startsAt);
  }
  return {awards:[...awards],equipped:rewardProgress(profile.rewards).equipped?.id ?? null};
}

export function rewardGain(before,after) {
  const previous=rewardProgress(before), current=rewardProgress(after);
  const oldAwards=awardKeys(before?.awards);
  return {
    points:Math.max(0,current.points-previous.points),
    gpsWeek:[...awardKeys(after?.awards)].some(key=>key.startsWith('gps-week@')&&!oldAwards.has(key)),
    field:[...awardKeys(after?.awards)].filter(key=>/^(weekly-variety|monthly-rhythm)@/.test(key)&&!oldAwards.has(key)).map(key=>key.split('@')[0]),
    badges:current.unlocked.filter(badge=>!previous.unlocked.includes(badge)),
    trophies:current.earnedTrophies.filter(trophy=>trophy.threshold>previous.points),
  };
}
