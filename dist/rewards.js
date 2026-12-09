import {bonusDefinitions,dailyPoints,trophyPoints} from './daily-adventures.js?v=62';
import {trophyGroups} from './walk-trophies.js?v=61';
import {dogShopItems,shopIds} from './dog-cosmetics.js?v=62';
import {fieldChallenges} from './field-challenges.js?v=48';
import {gpsWeekProgress} from './gps-week.js?v=48';
import {getAdventureProgress,getExpeditionProgress} from './adventures.js?v=48';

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
  {id:'woodland', label:'Sous-bois', threshold:0, colors:['#12362f','#2b7561','#d8f6ac']},
  {id:'dusk', label:'Heure dorée', threshold:0, colors:['#502642','#aa4b48','#ffe0a6']},
  {id:'moonlight', label:'Clair de lune', threshold:0, colors:['#202246','#534394','#e2c7ff']},
  {id:'summit', label:'L’Or des sommets', threshold:0, colors:['#302a25','#6b501e','#ffdb7b']},
  {id:'aurora', label:'Aurore boréale', threshold:0, colors:['#132f43','#246e63','#aff8cf']},
  {id:'wildflower', label:'Fleurs sauvages', threshold:0, colors:['#4b2455','#8e466d','#ffe392']},
  {id:'trail-story',label:'Sous la canopée',threshold:75,art:'redwoods',colors:['#17382b','#385934','#d9ef9c']},
  {id:'aurora-story',label:'Voile boréal',threshold:175,art:'dawn',colors:['#112d42','#1b6769','#a8f3dc']},
  {id:'alpine-story',label:'Reflets des sommets',threshold:250,art:'alpine',colors:['#173653','#22708c','#d5edff']},
  {id:'moon-story',label:'Les balades de minuit',threshold:350,art:'night',colors:['#181939','#313665','#ffdfab']},
];

const trophyIds=new Set(trophyGroups.flatMap(([, ,trophies])=>trophies.map(trophy=>trophy.id)));
function awardValue(key) {
  const [id,suffix,...tail]=key.split('@');
  if(tail.length) return 0;
  if(id==='trophy') return trophyIds.has(suffix)?trophyPoints:0;
  if(id==='daily'||Object.hasOwn(bonusDefinitions,id)) {
    return /^\d{1,15}$/.test(suffix??'')?(id==='daily'?dailyPoints:bonusDefinitions[id][2]):0;
  }
  if(!Object.hasOwn(missionPoints,id)) return 0;
  const dated=id.startsWith('weekly-')||id.startsWith('monthly-')||id==='gps-week';
  return (dated?/^\d{1,15}$/.test(suffix??''):suffix===undefined)?missionPoints[id]:0;
}
function awardKeys(value) {
  return new Set((Array.isArray(value)?value:[]).filter(key=>typeof key==='string'&&awardValue(key)>0));
}

export function mergeRewardLedgers(previous,incoming) {
  const awards=[...new Set([...awardKeys(previous?.awards),...awardKeys(incoming?.awards)])];
  const unlocked=rewardProgress({awards}).unlocked;
  const equipped=[previous?.equipped,incoming?.equipped].find(id=>unlocked.some(badge=>badge.id===id));
  const purchases=shopIds([...shopIds(previous?.purchases),...shopIds(incoming?.purchases)]);
  const gifts=shopIds([...shopIds(previous?.gifts),...shopIds(incoming?.gifts)]);
  return {awards,equipped:equipped??null,...(purchases.length?{purchases}:{}),...(gifts.length?{gifts}:{})};
}

export function rewardProgress(ledger) {
  const keys=awardKeys(ledger?.awards);
  const points=[...keys].reduce((total,key)=>total+awardValue(key),0);
  const unlocked=mapBadges.filter(badge=>badge.threshold<=points);
  const next=mapBadges.find(badge=>badge.threshold>points);
  const equipped=unlocked.find(badge=>badge.id===ledger?.equipped);
  const styles=reportStyles.filter(style=>style.threshold<=points);
  const purchases=shopIds(ledger?.purchases);
  const owned=new Set([...purchases,...shopIds(ledger?.gifts)]);
  const spent=dogShopItems.filter(item=>purchases.includes(item.id)).reduce((sum,item)=>sum+item.points,0);
  return {points,unlocked,next,equipped,styles,owned,balance:Math.max(0,points-spent)};
}

export function collectRewards(profile,now=Date.now(),legacy=true) {
  const awards=awardKeys(profile.rewards?.awards);
  if(legacy) {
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
  }
  const purchases=shopIds(profile.rewards?.purchases);
  const gifts=shopIds(profile.rewards?.gifts);
  return {awards:[...awards],equipped:rewardProgress(profile.rewards).equipped?.id ?? null,
    ...(purchases.length?{purchases}:{}),...(gifts.length?{gifts}:{})};
}

export function rewardGain(before,after) {
  const previous=rewardProgress(before), current=rewardProgress(after);
  const oldAwards=awardKeys(before?.awards);
  return {
    points:Math.max(0,current.points-previous.points),
    gpsWeek:[...awardKeys(after?.awards)].some(key=>key.startsWith('gps-week@')&&!oldAwards.has(key)),
    field:[...awardKeys(after?.awards)].filter(key=>/^(weekly-variety|monthly-rhythm)@/.test(key)&&!oldAwards.has(key)).map(key=>key.split('@')[0]),
    badges:current.unlocked.filter(badge=>!previous.unlocked.includes(badge)),
  };
}
