import {findOutings} from './outings.js?v=48';
import {nearbyOutingRows,outingTrack,tracedOutings} from './traced-outings.js?v=48';
import {outingAccessLabel,outingDirections} from './outing-details.js?v=48';

const radiusKm=8;
const maxSuggestions=6;
const distanceFormat=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});

export async function nearbyMapOutings(center) {
  const documented=findOutings('dog',{center,radiusKm});
  try {
    const {routes,incomplete}=await nearbyOutingRows(center);
    const traces=tracedOutings(routes,'half',center).filter(item=>item.distanceFromCenterKm<=radiusKm);
    return {outings:[...documented.slice(0,3),...traces.slice(0,maxSuggestions),...documented.slice(3)].slice(0,maxSuggestions),incomplete};
  } catch {
    return {outings:documented.slice(0,maxSuggestions),incomplete:true};
  }
}

export function mountMapDiscovery({getCenter,onUpdate,onSelect,onDetails,showMap}) {
  const root=document.querySelector('#map-discovery');
  const search=root.querySelector('[data-discovery-search]');
  const toggle=document.querySelector('[data-explore-discover]');
  const list=root.querySelector('[data-discovery-list]');
  const status=root.querySelector('[data-discovery-status]');
  const panel=root.querySelector('[data-discovery-selection]');
  const details=root.querySelector('[data-discovery-details]');
  const directions=root.querySelector('[data-discovery-directions]');
  let version=0, items=[], selected;

  function choose(id,{fromMap=false}={}) {
    const outing=items.find(item=>item.id===id);
    if(!outing||selected===outing) return;
    selected=outing;
    const path=outingTrack(outing);
    const destination=outingDirections(outing);
    directions.href=destination.href;
    directions.textContent=destination.label;
    panel.querySelector('[data-discovery-name]').textContent=outing.name;
    panel.querySelector('[data-discovery-access]').textContent=outing.access;
    panel.hidden=false;
    if(fromMap) setOpen(true);
    for(const button of list.querySelectorAll('button')) {
      const active=button.dataset.outing===id;
      button.setAttribute('aria-pressed',String(active));
      if(active&&fromMap) {
        button.focus({preventScroll:true});
        button.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
      }
    }
    onSelect(outing,path);
  }

  function renderList() {
    list.replaceChildren(...items.map(outing=>{
      const item=document.createElement('li');
      const button=document.createElement('button');
      button.type='button';
      button.dataset.outing=outing.id;
      button.setAttribute('aria-pressed','false');
      const kind=document.createElement('span');
      kind.className='map-discovery-kind';
      kind.dataset.traced=String(Boolean(outing.trace));
      kind.textContent=outing.trace?'Tracé':outing.referencePoint?'Repère':'Départ';
      const name=document.createElement('strong');
      name.textContent=outing.name;
      const duration=document.createElement('span');
      duration.textContent=outing.duration.label+(outing.distanceKm?' · '+distanceFormat.format(outing.distanceKm)+' km':'');
      const access=document.createElement('small');
      access.textContent=outingAccessLabel(outing);
      button.append(kind,name,duration,access);
      button.addEventListener('click',()=>choose(outing.id));
      item.append(button);
      return item;
    }));
  }

  async function refresh(center=getCenter()) {
    const request=++version;
    items=[];
    selected=undefined;
    if(panel.contains(document.activeElement)||list.contains(document.activeElement)) search.focus({preventScroll:true});
    panel.hidden=true;
    list.replaceChildren();
    status.textContent='Recherche de balades dans ce secteur…';
    onUpdate(items);
    const {outings,incomplete}=await nearbyMapOutings(center);
    if(request!==version) return;
    items=outings;
    renderList();
    status.textContent=items.length
      ? `${items.length} ${items.length===1?'idée':'idées'} à moins de ${radiusKm} km du centre de la carte${incomplete?' · certains tracés sont indisponibles':''}.`
      : incomplete?'Les tracés sont temporairement indisponibles. Réessaie ou déplace la carte.':'Aucune balade proposée dans ce secteur. Déplace la carte puis touche « Chercher ici ».';
    onUpdate(items);
  }

  search.addEventListener('click',()=>refresh());
  root.querySelector('[data-discovery-close]').addEventListener('click',()=>{
    setOpen(false);
    toggle.focus({preventScroll:true});
  });
  details.addEventListener('click',()=>{if(selected) onDetails(selected.id);});
  root.querySelector('[data-discovery-camera]').addEventListener('click',()=>{
    if(!selected) return;
    setOpen(false);
    showMap();
  });

  function setOpen(open) {
    root.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
  }

  return {
    choose,refresh,
    open() {
      setOpen(true);
      root.scrollIntoView({block:'nearest',behavior:'instant'});
      search.focus({preventScroll:true});
    },
    close() {version++;setOpen(false);},
  };
}
