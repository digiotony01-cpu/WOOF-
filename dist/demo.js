const key = 'woof-demo-v1';
const day = 86_400_000;
const seed = () => ({email:'demo@woof.invalid', demo:true,game:true,hasPrivateZone:false,
  dogs:[{id:1,name:'Moka',breed:'Croisé',birth:null,avatar:'sun'}],walks:[],claims:[],active:[]});
const copy = value => structuredClone(value);

export function demoApi(path,method,data) {
  let state=JSON.parse(localStorage.getItem(key)||'null');
  const save=()=>{localStorage.setItem(key,JSON.stringify(state));return copy(state);};
  if(path==='auth/demo') {state=seed();return save();}
  if(!state) throw new Error('Connexion requise.');
  if(path==='me'&&method==='GET') return copy(state);
  if(path==='export') return copy(state);
  if(path==='logout'||(path==='me'&&method==='DELETE')) {localStorage.removeItem(key);return {};}
  if(path==='settings') {
    state.game=Boolean(data.game);
    if(!state.game) state.claims=[];
    return save();
  }
  if(path==='dogs') {
    if(!data.name.trim()) throw new Error('Indiquez le prénom du chien.');
    state.dogs.push({...data,name:data.name.trim(),id:state.dogs.at(-1).id+1});
    return save();
  }
  if(path==='walks/start') {
    if(!state.active.includes(data.id)) state.active.push(data.id);
    save();
    return {id:data.id};
  }
  if(path==='walks') {
    if(!state.walks.some(walk=>walk.id===data.id)) {
      state.walks.unshift(data);
      state.active=state.active.filter(id=>id!==data.id);
    }
    return save();
  }
  if(path.startsWith('walks/')) {
    const result=state.walks.find(walk=>walk.id===path.slice(6));
    if(!result) throw new Error('Promenade introuvable.');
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
    if(!state.game||!state.active.includes(data.walk)) throw new Error('Démarrez une promenade pour jouer.');
    const cell=window.h3.latLngToCell(data.lat,data.lng,9);
    const previous=state.claims.find(c=>c.cell===cell);
    const active=state.claims.filter(c=>now-c.at<day);
    if(previous?.id===data.id) return {cell,kind:previous.kind};
    if(active.length>=4) throw new Error('Quota de démonstration atteint pour les dernières 24 heures.');
    if(previous&&now-previous.at<20*3_600_000) throw new Error('Cellule déjà marquée. Avancez sur le parcours.');
    const remaining=previous?Math.max(0,previous.score-4*Math.floor((now-previous.at)/day)):0;
    const kind=remaining?'renforcé':'conquis';
    state.claims=state.claims.filter(c=>c.cell!==cell);
    state.claims.push({cell,kind,id:data.id,at:now,score:Math.min(30,10+remaining)});
    save();
    return {cell,kind};
  }
  throw new Error('Cette action est réservée à la version avec serveur.');
}
