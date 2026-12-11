import {adventureCalendar,mergeAdventureActivity} from './daily-adventures.js?v=67';
import {walkTrophies} from './walk-trophies.js?v=61';
import {cleanDogCosmetics,dogShopItems,shopIds,shopItems} from './dog-cosmetics.js?v=74';
import {collectRewards,rewardProgress} from './rewards.js?v=74';
import {cleanFriend,dogProfile} from './dog-friends.js?v=74';
import {footprintStatus,pointDistance,recordedDistance,territoryDiameters,validPosition} from './footprint.js?v=48';
import {canAutoResumeGps,gpsMode,resumeGps} from './gps-session.js?v=77';
import {createBackup,mergeBackup} from './backup.js?v=74';
import {cleanFavorites,readLocalFavorites,savedOutingsKey,writeLocalFavorites} from './favorites.js?v=48';
import {cleanWalkTitle} from './walk-history.js?v=48';
import {publicOutingId} from './walk-links.js?v=48';

export const localProfileKey = 'woof-demo-v1';
const key = localProfileKey;
const day = 86_400_000;
const defaultDog = (id=1) => ({id,name:'Shadow',breed:'',birth:null,avatar:'sun'});
const seed = () => ({email:'demo@woof.invalid', demo:true,game:true,hasPrivateZone:false,
  dogs:[defaultDog()],walks:[],claims:[],markLog:[],draft:null});
const copy = value => structuredClone(value);


export function demoApi(path,method,data) {
  let state=JSON.parse(localStorage.getItem(key)||'null');
  const save=(withProfile=true)=>{
    localStorage.setItem(key,JSON.stringify(state));
    if(withProfile) return copy(state);
  };
  const applyRewards=()=>{
    const updated=collectRewards(state,Date.now(),false);
    if(JSON.stringify(updated)===JSON.stringify(state.rewards)) return false;
    state.rewards=updated;
    return true;
  };
  const identifyDogs=()=>{
    let updated=false;
    for (const dog of state.dogs) {
      if(dog.socialId) continue;
      dog.socialId=crypto.randomUUID();
      updated=true;
    }
    return updated;
  };
  if(path==='auth/demo'||path==='auth/local') {
    state??=seed();
    identifyDogs();applyRewards();return save();
  }
  if(path==='saved-outings') {
    if(method==='GET') return state?.savedOutings??readLocalFavorites();
    if(method==='PATCH') {
      if(!state) return writeLocalFavorites(data.ids);
      state.savedOutings=cleanFavorites(data.ids);
      localStorage.setItem(key,JSON.stringify(state));
      return state.savedOutings;
    }
  }
  if(path==='backup/export'&&method==='GET') {
    const profile=state??{...seed(),dogs:[]};
    return createBackup(profile,profile.savedOutings??readLocalFavorites());
  }
  if(path==='backup/import'&&method==='POST') {
    state??={...seed(),dogs:[]};
    state.markLog??=state.claims.map(({id,cell,kind,at})=>({id,cell,kind,at}));
    identifyDogs();
    const points=rewardProgress(state.rewards).points;
    const result=mergeBackup(state,data,cleanFavorites(state.savedOutings??readLocalFavorites()));
    state=result.profile;
    applyRewards();
    return {profile:save(),dogIds:result.dogIds,counts:{...result.counts,points:Math.max(0,rewardProgress(state.rewards).points-points)}};
  }
  if(!state) throw new Error('Connexion requise.');
  // Preserve existing walks and claims from the first release.
  state.markLog ??= state.claims.map(({id,cell,kind,at})=>({id,cell,kind,at}));
  state.draft ??= null;
  delete state.active;
  if(path==='me'&&method==='GET') {
    const wasEmpty=!state.dogs.length;
    if(wasEmpty) {
      // Older local profiles started empty and can already have an unassigned walk.
      state.dogs.push(defaultDog());
    }
    const moka=state.demo&&state.dogs.find(dog=>dog.id===1&&/^mo[kc]a$/i.test(dog.name));
    let removedMoka=false;
    if(moka&&!state.archivedDogNames?.[moka.id]) {
      const shadow=state.dogs.find(dog=>dog.name.toLowerCase()==='shadow');
      if(shadow) {
        state.archivedDogNames={...state.archivedDogNames,[moka.id]:moka.name};
        state.dogs=state.dogs.filter(dog=>dog.id!==moka.id);
        state.preferredDogId=shadow.id;
      } else {
        moka.name='Shadow';
        state.preferredDogId=moka.id;
      }
      removedMoka=true;
    }
    const updated=identifyDogs();
    const points=rewardProgress(state.rewards).points;
    const equipped=state.dogs.flatMap(dog=>Object.values(cleanDogCosmetics(dog.cosmetics)??{}));
    const legacy=dogShopItems.filter(item=>equipped.includes(item.id)&&item.points<=points).map(item=>item.id);
    const purchases=shopIds(state.rewards?.purchases);
    const beforeGifts=shopIds(state.rewards?.gifts);
    const gifts=shopIds([...beforeGifts,...legacy.filter(id=>!purchases.includes(id))]);
    if(gifts.length>beforeGifts.length) state.rewards={...state.rewards,gifts};
    return applyRewards()||updated||wasEmpty||removedMoka||gifts.length>beforeGifts.length?save():copy(state);
  }
  if(path==='export') return copy(state);
  if(path==='logout'||(path==='me'&&method==='DELETE')) {
    localStorage.removeItem(key);
    if(method==='DELETE') localStorage.removeItem(savedOutingsKey);
    return {};
  }
  if(path==='rewards/equip'&&method==='PATCH') {
    applyRewards();
    if(data?.id!==null && !rewardProgress(state.rewards).unlocked.some(badge=>badge.id===data?.id)) {
      throw new Error('Cet écusson est encore verrouillé.');
    }
    state.rewards.equipped=data.id;
    return save();
  }
  if(path==='settings') {
    state.game=Boolean(data.game);
    if(!state.game) state.claims=[];
    return save();
  }
  if(path==='dogs' && method==='POST') {
    if(state.dogs.length>=12) throw new Error('Le compte contient déjà 12 chiens.');
    state.dogs.push({...dogProfile({...data,cosmetics:undefined}),id:(state.dogs.at(-1)?.id ?? 0)+1,socialId:crypto.randomUUID()});
    return save();
  }
  if(path==='rewards/activity'&&method==='POST') {
    const incoming=(Array.isArray(data)?data:[]).filter(entry=>entry?.kind==='friend'
      ?entry.at<=Date.now()
      :entry?.kind==='story'&&state.walks.some(walk=>walk.id===entry.id&&walk.mode===gpsMode&&walk.ended));
    const updated=mergeAdventureActivity(state.adventureActivity,incoming);
    if(JSON.stringify(updated)!==JSON.stringify(state.adventureActivity??[])) {
      state.adventureActivity=updated;
      save(false);
    }
    return updated;
  }
  if(path==='rewards/claim'&&method==='POST') {
    const key=data?.key;
    if(state.rewards?.awards?.includes(key)) return save();
    const calendar=adventureCalendar(state);
    const eligible=key?.startsWith('trophy@')
      ?walkTrophies(state,data.photos??[]).some(group=>group.trophies.some(trophy=>trophy.earned&&'trophy@'+trophy.id===key))
      :[...calendar.days,...calendar.challenges,...calendar.dailyChallenges].some(entry=>entry.key===key&&entry.ready);
    if(!eligible) throw new Error('Cet objectif n’est pas encore validable.');
    state.rewards={...state.rewards,awards:[...(state.rewards?.awards??[]),key]};
    return save();
  }
  if(path==='rewards/shop'&&method==='POST') {
    const item=shopItems.find(option=>option.id===data?.id);
    if(!item) throw new Error('Cet article est introuvable.');
    applyRewards();
    const {balance,owned}=rewardProgress(state.rewards);
    if(owned.has(item.id)) return save();
    if(balance<item.points) throw new Error('Tu n’as pas encore assez de points.');
    state.rewards.purchases=[...shopIds(state.rewards.purchases),item.id];
    return save();
  }
  if(/^dogs\/\d+\/cosmetics$/.test(path)&&method==='PATCH') {
    const dog=state.dogs.find(item=>item.id===Number(path.split('/')[1]));
    if(!dog) throw new Error('Ce chien est introuvable.');
    const cosmetics=cleanDogCosmetics(data);
    const {owned}=rewardProgress(state.rewards);
    if(Object.values(cosmetics??{}).some(value=>!owned.has(value))) throw new Error('Personnalisation encore verrouillée.');
    if(['coral','blue','sun','moss'].includes(data?.color)) dog.color=data.color;
    if(cosmetics) dog.cosmetics=cosmetics;
    else delete dog.cosmetics;
    return save();
  }
  if(path.startsWith('dogs/') && method==='PATCH') {
    const id=Number(path.slice(5));
    const dog=state.dogs.find(item=>item.id===id);
    if(!/^\d+$/.test(path.slice(5)) || !dog) throw new Error('Ce chien est introuvable.');
    Object.assign(dog,dogProfile({...dog,...data,cosmetics:dog.cosmetics}));
    return save();
  }
  if(path==='friends'&&method==='POST') {
    const friend=cleanFriend(data?.friend);
    const dogId=Number(data?.dogId);
    if(!friend || !state.dogs.some(dog=>dog.id===dogId)) throw new Error('Choisis un chien et un lien de fiche WOOF valide.');
    if(state.dogs.some(dog=>dog.socialId===friend.id)) throw new Error('Cette fiche appartient déjà à l’un de tes chiens.');
    state.friends ??= [];
    const previous=state.friends.find(entry=>entry.dogId===dogId&&entry.friend.id===friend.id);
    if(previous) previous.friend=friend;
    else state.friends.unshift({dogId,friend});
    return save();
  }
  if(path==='friends'&&method==='DELETE') {
    state.friends=(state.friends??[]).filter(entry=>entry.dogId!==Number(data?.dogId)||entry.friend.id!==data?.id);
    return save();
  }
  if(path==='friends'&&method==='PATCH') {
    const entry=state.friends?.find(item=>item.dogId===data.dogId&&item.friend.id===data.id);
    if(!entry) throw new Error('Cet ami ne figure plus dans ton carnet.');
    entry.note=String(data.note??'').trim().slice(0,240);
    entry.notedAt=Math.max(Date.now(),(entry.notedAt??0)+1);
    return save();
  }
  if(path==='walks/start') {
    if(state.draft && state.draft.id!==data.id) throw new Error('Une sortie est déjà en cours dans la démo.');
    if(!state.draft&&(!state.dogs.some(dog=>dog.id===data?.dog)||
      data.dogIds?.some(dogId=>!state.dogs.some(dog=>dog.id===dogId)))) {
      throw new Error('Choisis un chien enregistré pour lancer la promenade.');
    }
    state.draft ??= data;
    return save();
  }
  if(path==='walks/archive'&&method==='PATCH') {
    const tracks=new Map(data.map(walk=>[walk.id,walk]));
    let changed=false;
    state.walks=state.walks.map(walk=>{
      const track=tracks.get(walk.id);
      if(!track||walk.trackRef||walk.started!==track.started||walk.points?.length!==track.pointCount) return walk;
      const {points,...summary}=walk;
      const {trackRef,pointCount,trackDistance}=track;
      changed=true;
      return {...summary,trackRef,pointCount,trackDistance};
    });
    if(changed) save(false);
    return;
  }
  if(path==='walks/progress'||path==='walks/checkpoint') {
    if (state.draft?.id!==data.id) throw new Error('La sortie a déjà été fermée.');
    if(state.draft.mode===gpsMode && (state.draft.recorder!==data.recorder||state.draft.ended!==undefined)) {
      throw new Error('Cette balade est ouverte dans un autre onglet ou déjà terminée.');
    }
    state.draft=data;
    return save(path==='walks/progress');
  }
  if(path==='walks/native-attach'&&method==='POST') {
    if(!state.draft?.native||state.draft.id!==data?.id||!data.recorder) throw new Error('Cette balade GPS n’est plus disponible.');
    state.draft={...state.draft,recorder:data.recorder};
    return save();
  }
  if(path==='walks/resume'&&method==='POST') {
    if(state.draft?.id!==data?.id||state.draft.mode!==gpsMode||!data.recorder) throw new Error('Cette balade GPS n’est plus disponible.');
    if(data.automatic&&!canAutoResumeGps(state.draft,data.recorder)) {
      throw new Error('Cette balade attend une reprise manuelle.');
    }
    state.draft=resumeGps(state.draft,data.recorder);
    return save();
  }
  if(path==='walks/finalize'&&method==='POST') {
    const current=state.draft;
    const {walk,recorder}=data;
    if(current?.id!==walk.id||current.mode!==gpsMode||!recorder||!Number.isFinite(walk.ended)) {
      throw new Error('Cette balade GPS n’est plus disponible.');
    }
    if(current.ended!==undefined) return copy(current);
    if(current.recorder!==walk.recorder||current.checkpointAt>walk.checkpointAt) {
      throw new Error('Un autre onglet a actualisé cette balade. Reviens à la sortie avant de l’enregistrer.');
    }
    state.draft={...walk,recorder};
    save(false);
    return copy(state.draft);
  }
  if(path==='walks/discard-empty'&&method==='POST') {
    if(state.draft?.id!==data?.id||state.draft.mode!==gpsMode||(state.draft.points.length||state.draft.territoryPoints?.length)) {
      throw new Error('Cette balade contient déjà un trajet ou a été fermée.');
    }
    state.draft=null;
    return save();
  }
  if(path==='walks') {
    if(!state.walks.some(walk=>walk.id===data.id)) {
      if(state.draft?.id!==data.id) throw new Error('Cette sortie a déjà été fermée.');
      if(state.draft.mode===gpsMode && (state.draft.recorder!==data.recorder||state.draft.checkpointAt>data.checkpointAt)) {
        throw new Error('Un autre onglet a actualisé cette balade. Reviens à la sortie avant de l’enregistrer.');
      }
      const {recorder,checkpointAt,routePlan,routeGuide,native,nativeCursor,...entry}=data;
      const start={lat:routePlan?.center?.[0],lng:routePlan?.center?.[1]};
      const visited=validPosition(start)&&(state.draft.points??[]).some(point=>validPosition(point)&&pointDistance(point,start)<=100);
      const outingId=visited?publicOutingId(routePlan?.outingId):undefined;
      state.walks.unshift({...entry,...(routePlan?.name?{routeName:routePlan.name}:{}),...(outingId?{outingId}:{}),savedAt:Date.now()});
    }
    if (state.draft?.id===data.id) state.draft=null;
    applyRewards();
    return save();
  }
  if(path.startsWith('walks/')) {
    const result=state.walks.find(walk=>walk.id===decodeURIComponent(path.slice(6)));
    if(!result) throw new Error('Promenade introuvable.');
    if(method==='DELETE') {state.walks=state.walks.filter(walk=>walk.id!==result.id);return save();}
    if(method==='PATCH') {
      if(data?.newDog||data?.dog!==undefined) {
        if(result.dog!==null) throw new Error('Cette balade est déjà associée à un chien.');
        if(data.newDog) {
          if(state.dogs.length>=12) throw new Error('Le carnet contient déjà 12 chiens.');
          const dog={...dogProfile({name:data.newDog,avatar:'sun'}),id:(state.dogs.at(-1)?.id??0)+1,socialId:crypto.randomUUID()};
          state.dogs.push(dog);
          result.dog=dog.id;
          if(result.dogIds) result.dogIds=[dog.id];
        } else {
          const dog=state.dogs.find(dog=>dog.id===data.dog);
          if(!dog) throw new Error('Choisis un chien de ton carnet.');
          result.dog=dog.id;
          if(result.dogIds) result.dogIds=[dog.id];
        }
        applyRewards();
        return save();
      }
      const title=typeof data?.title==='string'?cleanWalkTitle(data.title):result.title??'';
      const favorite=typeof data?.favorite==='boolean'?data.favorite:result.favorite===true;
      if(title===(result.title??'')&&favorite===(result.favorite===true)) return copy(state);
      Object.assign(result,{title,favorite,editedAt:Math.max(Date.now(),(result.editedAt??0)+1)});
      return save();
    }
    return copy(result);
  }
  const now=Date.now();
  if(path.startsWith('territories?')) {
    if(!state.game) return [];
    const h3=window.h3;
    const [south,west,north,east]=path.split('bounds=')[1].split(',').map(Number);
    const marks=new Map(state.markLog.map(mark=>[mark.id,mark]));
    return state.claims.flatMap(claim=>{
      const score=claim.score-4*Math.floor((now-claim.at)/day);
      if(score<=0) return [];
      const mark=marks.get(claim.id);
      const [lat,lng]=validPosition(mark)?[mark.lat,mark.lng]:h3.cellToLatLng(claim.cell);
      const diameter=Object.values(territoryDiameters).includes(mark?.diameter)?mark.diameter:territoryDiameters.busy;
      const latMargin=(diameter/2)/111_195;
      const lngMargin=latMargin/Math.max(.000001,Math.cos(lat*Math.PI/180));
      if(lat+latMargin<south||lat-latMargin>north||lng+lngMargin<west||lng-lngMargin>east) return [];
      return [{cell:claim.cell,lat,lng,diameter,mine:true,contested:false,score}];
    });
  }
  if(path==='marks') {
    if(typeof data?.id!=='string'||!data.id.trim()) throw new Error('Empreinte invalide.');
    const replay=state.markLog.find(mark=>mark.id===data.id);
    if(replay) {
      if(applyRewards()) save();
      return {...replay,marks:state.draft?.marks||0,rewards:state.rewards};
    }
    if(!state.game||state.draft?.id!==data.walk||state.draft.paused) throw new Error('Reprenez votre promenade pour jouer.');
    if(state.draft.mode===gpsMode) throw new Error('Dans cet espace, les empreintes se jouent sur les parcours simulés.');
    const position=state.draft.points?.at(-1);
    if(!validPosition(position)||!validPosition(data)||pointDistance(position,data)>12) {
      throw new Error('L’empreinte doit correspondre à ta dernière position sur la balade.');
    }
    const cell=window.h3.latLngToCell(position.lat,position.lng,9);
    const previous=state.claims.find(c=>c.cell===cell);
    const measured={...state.draft,meters:recordedDistance(state.draft.points)};
    const blocked=footprintStatus(measured,position,state.markLog,cell,now);
    if(blocked) throw new Error(blocked);
    const remaining=previous?Math.max(0,previous.score-4*Math.floor((now-previous.at)/day)):0;
    const kind=remaining?'renforcé':'conquis';
    state.claims=state.claims.filter(c=>c.cell!==cell);
    state.claims.push({cell,kind,id:data.id,at:now,score:Math.min(30,10+remaining)});
    const diameter=Object.hasOwn(territoryDiameters,data.attendance)?
      territoryDiameters[data.attendance]:territoryDiameters.busy;
    const accepted={cell,kind,id:data.id,at:now,lat:position.lat,lng:position.lng,diameter};
    state.markLog.push(accepted);
    state.draft.marks=(state.draft.marks||0)+1;
    applyRewards();
    save();
    return {...accepted,marks:state.draft.marks,rewards:state.rewards};
  }
  throw new Error('Cette action est réservée à la version avec serveur.');
}
