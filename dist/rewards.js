import {getAdventureProgress,getExpeditionProgress} from './adventures.js?v=16';

export const missionPoints = Object.freeze({
  'first-walk':20,
  'walk-again':30,
  'first-mark':20,
  'weekly-walk':10,
  'weekly-days':15,
  'weekly-explore':20,
});

export const mapBadges = [
  {id:'compass', label:'Boussole', icon:'compass', tone:'blue', threshold:30},
  {id:'woods', label:'Éclaireur des bois', icon:'trees', tone:'mint', threshold:75},
  {id:'stars', label:'Étoile de la meute', icon:'sparkles', tone:'gold', threshold:120},
];

function awardKeys(value) {
  return new Set((Array.isArray(value)?value:[]).filter(key=>{
    if(typeof key!=='string') return false;
    const [id,week,...rest]=key.split('@');
    if(rest.length || !Object.hasOwn(missionPoints,id)) return false;
    return id.startsWith('weekly-') ? /^\d{1,15}$/.test(week||'') : week===undefined;
  }));
}

export function rewardProgress(ledger) {
  const keys=awardKeys(ledger?.awards);
  const points=[...keys].reduce((total,key)=>total+missionPoints[key.split('@')[0]],0);
  const unlocked=mapBadges.filter(badge=>badge.threshold<=points);
  const next=mapBadges.find(badge=>badge.threshold>points);
  const equipped=unlocked.find(badge=>badge.id===ledger?.equipped);
  return {points,unlocked,next,equipped};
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
  return {awards:[...awards],equipped:rewardProgress(profile.rewards).equipped?.id ?? null};
}

export function rewardGain(before,after) {
  const previous=rewardProgress(before), current=rewardProgress(after);
  return {
    points:Math.max(0,current.points-previous.points),
    badges:current.unlocked.filter(badge=>!previous.unlocked.includes(badge)),
  };
}
