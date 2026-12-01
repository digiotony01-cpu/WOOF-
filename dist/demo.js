import {collectRewards,rewardProgress} from './rewards.js?v=19';
import {cleanFriend,dogTraits} from './dog-friends.js?v=19';
import {footprintStatus,pointDistance,recordedDistance,validPosition} from './footprint.js?v=19';
import {gpsMode,resumeGps} from './gps-session.js?v=19';

export const localProfileKey = 'woof-demo-v1';
const key = localProfileKey;
const day = 86_400_000;
const seed = () => ({email:'demo@woof.invalid', demo:true,game:true,hasPrivateZone:false,
  dogs:[{id:1,name:'Moka',breed:'Croisé',birth:null,avatar:'sun'}],walks:[],claims:[],markLog:[],draft:null});
const copy = value => structuredClone(value);

function dogProfile(input) {
  const text=(value,max)=>typeof value==='string'?value.trim().slice(0,max):'';
  const name=text(input.name,40), breed=text(input.breed,60), bio=text(input.bio,180);
  const birth=typeof input.birth==='string'?input.birth.trim()||null:null;
  const avatar=input.avatar, color=input.color || null;
  if (!name || !['sun','moss','lilac'].includes(avatar) ||
    (color && !['coral','moss','lilac','blue','sun'].includes(color)) ||
    (input.birth != null && typeof input.birth!=='string') || (birth && (
      !/^\d{4}-\d{2}-\d{2}$/.test(birth) || !Number.isFinite(Date.parse(birth)) ||
      new Date(birth).toISOString().slice(0,10)!==birth || Date.parse(birth)>Date.now()))) {
    throw new Error('Vérifiez le prénom, la date, l’avatar et la couleur.');
  }
  let weight=null;
  if (input.weight != null && input.weight!=='') {
    if (typeof input.weight!=='number' && (typeof input.weight!=='string' || !/^\d+(?:[.,]\d)?$/.test(input.weight.trim()))) {
      throw new Error('Indiquez un poids entre 0,1 et 200 kg.');
    }
    weight=typeof input.weight==='number'?input.weight:Number(input.weight.trim().replace(',','.'));
    if (!Number.isFinite(weight) || weight<0.1 || weight>200 || Math.abs(Math.round(weight*10)-weight*10)>1e-7) {
      throw new Error('Indiquez un poids entre 0,1 et 200 kg, avec une décimale au maximum.');
    }
  }
  return {name,breed,birth,avatar,color,weight,bio,...dogTraits(input)};
}

export function demoApi(path,method,data) {
  let state=JSON.parse(localStorage.getItem(key)||'null');
  const save=()=>{localStorage.setItem(key,JSON.stringify(state));return copy(state);};
  const applyRewards=()=>{
    const updated=collectRewards(state);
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
    state??=path==='auth/local'?{...seed(),dogs:[]}:seed();
    identifyDogs();applyRewards();return save();
  }
  if(!state) throw new Error('Connexion requise.');
  // Preserve existing walks and claims from the first release.
  state.markLog ??= state.claims.map(({id,cell,kind,at})=>({id,cell,kind,at}));
  state.draft ??= null;
  delete state.active;
  if(path==='me'&&method==='GET') {
    const updated=identifyDogs();
    return applyRewards()||updated?save():copy(state);
  }
  if(path==='export') return copy(state);
  if(path==='logout'||(path==='me'&&method==='DELETE')) {localStorage.removeItem(key);return {};}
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
    state.dogs.push({...dogProfile(data ?? {}),id:(state.dogs.at(-1)?.id ?? 0)+1,socialId:crypto.randomUUID()});
    return save();
  }
  if(path.startsWith('dogs/') && method==='PATCH') {
    const id=Number(path.slice(5));
    const dog=state.dogs.find(item=>item.id===id);
    if(!/^\d+$/.test(path.slice(5)) || !dog) throw new Error('Ce chien est introuvable.');
    Object.assign(dog,dogProfile({...dog,...data}));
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
  if(path==='walks/start') {
    if(state.draft && state.draft.id!==data.id) throw new Error('Une sortie est déjà en cours dans la démo.');
    state.draft ??= data;
    return save();
  }
  if(path==='walks/progress') {
    if (state.draft?.id!==data.id) throw new Error('La sortie a déjà été fermée.');
    if(state.draft.mode===gpsMode && (state.draft.recorder!==data.recorder||state.draft.ended!==undefined)) {
      throw new Error('Cette balade est ouverte dans un autre onglet ou déjà terminée.');
    }
    state.draft=data;
    return save();
  }
  if(path==='walks/resume'&&method==='POST') {
    if(state.draft?.id!==data?.id||state.draft.mode!==gpsMode||!data.recorder) throw new Error('Cette balade GPS n’est plus disponible.');
    state.draft=resumeGps(state.draft,data.recorder);
    return save();
  }
  if(path==='walks/discard-empty'&&method==='POST') {
    if(state.draft?.id!==data?.id||state.draft.mode!==gpsMode||state.draft.points.length) {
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
      const {recorder,checkpointAt,routePlan,routeGuide,...entry}=data;
      state.walks.unshift({...entry,...(routePlan?.name?{routeName:routePlan.name}:{}),savedAt:Date.now()});
    }
    if (state.draft?.id===data.id) state.draft=null;
    applyRewards();
    return save();
  }
  if(path.startsWith('walks/')) {
    const result=state.walks.find(walk=>walk.id===path.slice(6));
    if(!result) throw new Error('Promenade introuvable.');
    if(method==='DELETE') {state.walks=state.walks.filter(walk=>walk.id!==result.id);return save();}
    return copy(result);
  }
  const now=Date.now();
  if(path.startsWith('territories?')) {
    if(!state.game) return [];
    const h3=window.h3;
    const [south,west,north,east]=path.split('bounds=')[1].split(',').map(Number);
    return state.claims.filter(c=>c.score>4*Math.floor((now-c.at)/day))
      .filter(c=>{
        const [lat,lng]=h3.cellToLatLng(c.cell);
        return lat>=south&&lat<=north&&lng>=west&&lng<=east;
      }).map(c=>({cell:c.cell,boundary:h3.cellToBoundary(c.cell),mine:true,contested:false,
        score:c.score-4*Math.floor((now-c.at)/day)}));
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
    const accepted={cell,kind,id:data.id,at:now,lat:position.lat,lng:position.lng};
    state.markLog.push(accepted);
    state.draft.marks=(state.draft.marks||0)+1;
    applyRewards();
    save();
    return {...accepted,marks:state.draft.marks,rewards:state.rewards};
  }
  throw new Error('Cette action est réservée à la version avec serveur.');
}
