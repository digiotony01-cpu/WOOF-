import {measuredTrackDistance} from './footprint.js?v=47';
import {gpsMode} from './gps-session.js?v=47';

export const gpsWeekGoal=3;

function localDateKey(date) {
  // A calendar date has the same reward key on every device, regardless of zone offset.
  return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate());
}

export function gpsWeekProgress(profile,now=Date.now()) {
  const monday=new Date(now);
  monday.setHours(0,0,0,0);
  monday.setDate(monday.getDate()-(monday.getDay()+6)%7);
  const keyOfToday=localDateKey(new Date(now));
  const days=Array.from({length:7},(_,offset)=>{
    const date=new Date(monday);
    date.setDate(monday.getDate()+offset);
    const key=localDateKey(date);
    return {date,key,today:key===keyOfToday};
  });
  const calendar=new Map(days.map((day,index)=>[day.key,index]));
  const dogs=new Map((profile?.dogs??[]).map(dog=>[dog.id,{id:dog.id,name:dog.name,days:new Set()}]));
  for(const walk of profile?.walks??[]) {
    if(walk.mode!==gpsMode||!Number.isSafeInteger(walk.ended)||walk.ended<monday.getTime()||walk.ended>now||
        measuredTrackDistance(walk)<8) continue;
    const day=calendar.get(localDateKey(new Date(walk.ended)));
    if(day!==undefined) {
      for(const dogId of walk.dogIds??[walk.dog]) dogs.get(dogId)?.days.add(day);
    }
  }
  const progress=[...dogs.values()];
  return {key:days[0].key,days,dogs:progress,complete:progress.some(dog=>dog.days.size>=gpsWeekGoal)};
}
