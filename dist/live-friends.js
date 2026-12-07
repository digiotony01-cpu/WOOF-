import {publicWoofBase} from './native-location.js?v=48';
import {decryptLive,encryptLive,liveInvite,newLiveKey,pointToShare} from './live-crypto.js?v=48';

const ownerKey='woof-live:owner';
const viewerKey='woof-live:viewer';
const serverPath='/api/live/v1/sessions';
const freshFor=75_000;

function stored(key) {
  try {return JSON.parse(sessionStorage.getItem(key));} catch {}
}
function remember(key,value) {
  try {
    if(value) sessionStorage.setItem(key,JSON.stringify(value));
    else sessionStorage.removeItem(key);
  } catch {}
}
function validSession(session) {
  return /^[a-f0-9]{32}$/.test(session?.id)&&/^[a-f0-9]{64}$/.test(session?.token)&&Number.isFinite(session?.expires);
}
function findPosition(precise) {
  return new Promise((resolve,reject)=>{
    if(!navigator.geolocation) {reject(new Error('La localisation est indisponible sur cet appareil.'));return;}
    navigator.geolocation.getCurrentPosition(resolve,error=>reject(new Error(error.code===1?
      'Autorise la position pour lancer le partage.':'Le GPS cherche encore une position. Réessaie dans un endroit dégagé.')),
    {enableHighAccuracy:precise,timeout:10_000,maximumAge:8_000});
  });
}
async function request(path='',{method='GET',token,body,keepalive=false}={}) {
  const headers={};
  if(token) headers.Authorization='Bearer '+token;
  if(body) headers['Content-Type']='application/json';
  const result=await fetch(new URL(serverPath+path,publicWoofBase()),{
    method,headers,body:body&&JSON.stringify(body),cache:'no-store',credentials:'omit',
    referrerPolicy:'no-referrer',keepalive,signal:keepalive?undefined:AbortSignal.timeout?.(12_000),
  });
  if(result.status===204) return;
  const json=await result.json().catch(()=>({}));
  if(!result.ok) {
    const error=new Error(json.error||'Le partage en direct est momentanément indisponible.');
    error.status=result.status;
    throw error;
  }
  return json;
}

export function mountLiveFriends({map,leaflet:L,layer=L.layerGroup().addTo(map),openMap,getDogName,onNearbySample}) {
  const dialog=document.querySelector('#live-dialog');
  if(!dialog) return;
  const banner=document.querySelector('#live-banner');
  const caption=banner.querySelector('p');
  const body=dialog.querySelector('.live-body');
  const stopButton=banner.querySelector('[data-live-stop]');
  const leaveButton=banner.querySelector('[data-live-leave]');
  let owner, viewer=stored(viewerKey), pendingStop=stored(ownerKey);
  let publishing, reading, accepting, startVersion=0, shownAt=0, reached=false, lastInvite;
  let ownerMessage='', viewerMessage='';
  if(!validSession(viewer)||viewer.expires<=Date.now()) {viewer=undefined;remember(viewerKey);}
  if(!validSession(pendingStop)||pendingStop.expires<=Date.now()) {pendingStop=undefined;remember(ownerKey);}

  function paint() {
    banner.hidden=!owner&&!viewer&&!pendingStop;
    stopButton.hidden=!owner;
    leaveButton.hidden=!viewer;
    const ownerStatus=owner?'Visible pour ton invité · '+ownerMessage:pendingStop?'Mode fantôme · arrêt en cours de synchronisation':'';
    const text=[ownerStatus,viewer?viewerMessage:''].filter(Boolean).join(' · ');
    if(caption.textContent!==text) caption.textContent=text;
  }
  function forgetViewer() {
    viewer=undefined;
    shownAt=0;reached=false;
    layer.clearLayers();
    remember(viewerKey);
    paint();
  }
  async function revoke() {
    const pending=pendingStop;
    if(!pending) return true;
    if(pending.expires>Date.now()) {
      try {await request('/'+pending.id,{method:'DELETE',token:pending.token,keepalive:true});}
      catch(error) {if(error.status!==404) return false;}
    }
    if(pendingStop===pending) {
      pendingStop=undefined;
      remember(ownerKey);
      if(dialog.open&&body.querySelector('[data-live-form]')) showControls();
    }
    paint();
    return true;
  }
  async function ghost() {
    startVersion++;
    if(owner) pendingStop=owner;
    owner=undefined;
    if(pendingStop) remember(ownerKey,{id:pendingStop.id,token:pendingStop.token,expires:pendingStop.expires});
    paint();
    if(dialog.open) showControls();
    const stopped=await revoke();
    if(dialog.open&&body.querySelector('[data-live-form]')) {
      if(stopped) showControls();
      const notice=body.querySelector('[data-live-status]');
      notice.textContent=stopped?'Mode fantôme activé.':'Arrêt en attente du réseau. Le dernier repère s’efface si la connexion reste coupée.';
    }
  }
  function showControls() {
    if(owner) {showOwner();return;}
    body.innerHTML='<p><strong>Mode fantôme</strong> · Ta position est privée.</p>'+
      '<form data-live-form><label>Durée<select name="duration"><option value="15">15 minutes</option>'+
      '<option value="30">30 minutes</option><option value="60">1 heure</option></select></label>'+
      '<label>Nom du chien sur la carte<input name="name" maxlength="40" placeholder="Facultatif"></label>'+
      '<label class="live-check"><input type="checkbox" name="precise"> Partager ma position précise</label>'+
      '<p class="muted">Par défaut, ton invité voit ta zone approximative. La position se met à jour quand WOOF est à l’écran.</p>'+
      '<button class="button primary" type="submit">Activer le partage</button></form>'+
      '<p role="status" data-live-status></p>';
    body.querySelector('[name="name"]').value=getDogName()??'';
    const form=body.querySelector('form');
    form.querySelector('button').disabled=Boolean(pendingStop);
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=form.querySelector('button'), status=body.querySelector('[data-live-status]');
      button.disabled=true;
      const revision=++startVersion;
      let session;
      try {
        const values=new FormData(form), precise=values.has('precise'), name=String(values.get('name')).trim().slice(0,40);
        status.textContent='Recherche de ta position…';
        const position=await findPosition(precise);
        const point=pointToShare(position.coords,precise,name);
        if(!point) throw new Error('La position actuelle est trop imprécise pour le partage choisi.');
        if(revision!==startVersion||!form.isConnected||!dialog.open) return;
        const key=newLiveKey();
        session=await request('',{method:'POST',body:{duration:Number(values.get('duration'))}});
        if(revision!==startVersion||!form.isConnected||!dialog.open) {
          await request('/'+session.id,{method:'DELETE',token:session.owner,keepalive:true});
          return;
        }
        owner={id:session.id,token:session.owner,invite:session.invite,expires:session.expires,key,precise,name};
        remember(ownerKey,{id:owner.id,token:owner.token,expires:owner.expires});
        ownerMessage='Position en cours d’envoi';
        paint();
        showOwner();
        await publish(point);
      } catch(error) {
        status.textContent=error.message;
      } finally {button.disabled=Boolean(pendingStop);}
    });
  }
  function showOwner() {
    const current=owner;
    if(!current) return;
    const time=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'}).format(current.expires);
    body.innerHTML='<p><strong>Partage actif jusqu’à <span data-live-time></span></strong></p>'+
      '<p class="muted">Ce lien ouvre la carte sur un seul appareil. Envoie-le à la personne que tu veux retrouver.</p>'+
      '<label>Lien privé<input data-live-link readonly></label><div class="actions">'+
      '<button class="button primary" type="button" data-live-send>Partager le lien</button>'+
      '<button class="button outline" type="button" data-live-copy>Copier le lien</button>'+
      '<button class="button outline" type="button" data-live-ghost>Mode fantôme</button></div><p role="status" data-live-status></p>';
    body.querySelector('[data-live-time]').textContent=time;
    const link=new URL('/',publicWoofBase());
    link.hash='direct='+[current.id,current.invite,current.key].join('.');
    const field=body.querySelector('[data-live-link]'), status=body.querySelector('[data-live-status]');
    field.value=link.href;
    const send=body.querySelector('[data-live-send]');
    send.hidden=typeof navigator.share!=='function';
    send.addEventListener('click',async()=>{
      try {await navigator.share({title:'Retrouve-moi en balade sur WOOF',url:link.href});}
      catch(error) {if(error.name!=='AbortError') status.textContent='Tu peux copier le lien pour l’envoyer.';}
    });
    body.querySelector('[data-live-copy]').addEventListener('click',async()=>{
      try {await navigator.clipboard.writeText(link.href);status.textContent='Lien privé copié.';}
      catch {field.focus();field.select();status.textContent='Lien sélectionné.';}
    });
    body.querySelector('[data-live-ghost]').addEventListener('click',ghost);
  }
  async function publish(initial) {
    const current=owner;
    if(!current||publishing||document.hidden) return;
    if(current.expires<=Date.now()) {await ghost();return;}
    publishing=true;
    try {
      const point=initial??pointToShare((await findPosition(current.precise)).coords,current.precise,current.name);
      if(!point) throw new Error('Attente d’un signal GPS plus précis');
      const box=await encryptLive(point,current.key,current.id);
      if(owner!==current||document.hidden) return;
      await request('/'+current.id,{method:'PATCH',token:current.token,body:{box}});
      if(owner===current) ownerMessage=current.precise?'Position précise':'Zone approximative';
    } catch(error) {
      if(owner!==current) return;
      if(error.status===404) await ghost();
      else ownerMessage=error.message;
    } finally {publishing=false;paint();}
  }
  function draw(point,updated) {
    layer.clearLayers();
    shownAt=updated;
    const coordinates=[point.lat,point.lng];
    if(!point.precise) L.circle(coordinates,{radius:850,color:'#6e4a8f',fillOpacity:.16,weight:2,interactive:false}).addTo(layer);
    const marker=L.circleMarker(coordinates,{radius:10,color:'#fff',weight:3,fillColor:'#6e4a8f',fillOpacity:1}).addTo(layer);
    const title=point.name||'Ton ami';
    const tooltip=document.createElement('span');
    tooltip.textContent=title+(point.precise?' · En balade':' · Zone approximative');
    marker.bindTooltip(tooltip);
    if(!reached) {reached=true;openMap();map.setView(coordinates,point.precise?16:13,{animate:false});}
    const time=new Intl.DateTimeFormat('fr-FR',{hour:'2-digit',minute:'2-digit'}).format(updated);
    viewerMessage=tooltip.textContent+' · Actualisé à '+time;
  }
  async function refreshViewer() {
    const current=viewer;
    if(!current||reading||document.hidden) return;
    if(current.expires<=Date.now()) {forgetViewer();return;}
    reading=true;
    try {
      const data=await request('/'+current.id,{token:current.token});
      const point=data.box&&await decryptLive(data.box,current.key,current.id);
      if(current!==viewer) return;
      if(point&&Number.isFinite(data.updated)&&Date.now()-data.updated<freshFor) {
        if(data.updated!==shownAt) {
          draw(point,data.updated);
          if(point.precise) onNearbySample?.(point,data.updated,current.id);
        }
      } else {
        layer.clearLayers();shownAt=0;
        viewerMessage='Attente d’une position récente';
      }
    } catch(error) {
      if(current!==viewer) return;
      if(error.status===404) forgetViewer();
      else viewerMessage='Mise à jour indisponible';
    } finally {reading=false;paint();}
  }
  function incoming() {
    const invite=liveInvite(location.hash);
    if(!invite||lastInvite===location.hash) return;
    lastInvite=location.hash;
    body.innerHTML='<p>Un ami t’invite à le retrouver sur la carte.</p>'+
      '<p class="muted">Sa position s’affichera le temps du partage. Tu peux consulter la carte en mode fantôme.</p>'+
      '<button class="button primary" type="button" data-live-join>Voir sur la carte</button><p role="status" data-live-status></p>';
    if(!dialog.open) dialog.showModal();
    const button=body.querySelector('button'), status=body.querySelector('[data-live-status]');
    button.addEventListener('click',async()=>{
      if(accepting) return;
      accepting=button.disabled=true;
      try {
        const result=await request('/'+invite.id+'/join',{method:'POST',token:invite.invite});
        forgetViewer();
        viewer={id:invite.id,key:invite.key,token:result.viewer,expires:result.expires};
        remember(viewerKey,viewer);
        history.replaceState(null,'','#map');
        dialog.close();
        openMap();
        viewerMessage='Attente de la position de ton ami';
        paint();
        await refreshViewer();
      } catch(error) {status.textContent=error.message;}
      finally {accepting=button.disabled=false;}
    });
  }
  window.addEventListener('hashchange',incoming);
  window.addEventListener('popstate',incoming);
  window.addEventListener('online',()=>{revoke();publish();refreshViewer();});
  window.addEventListener('pagehide',()=>{
    if(owner) request('/'+owner.id,{method:'DELETE',token:owner.token,keepalive:true}).catch(()=>{});
  });
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden) {publish();refreshViewer();}
  });
  document.querySelectorAll('[data-live-open]').forEach(button=>{
    button.addEventListener('click',()=>{
      showControls();
      if(!dialog.open) dialog.showModal();
    });
    button.disabled=false;
  });
  dialog.querySelector('[data-live-close]').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{if(!owner) startVersion++;});
  stopButton.addEventListener('click',ghost);
  leaveButton.addEventListener('click',forgetViewer);
  document.addEventListener('woof-clear-local',()=>{forgetViewer();ghost();});
  setInterval(()=>{publish();revoke();},12_000);
  setInterval(refreshViewer,6_000);
  setInterval(()=>{
    if(viewer&&(viewer.expires<=Date.now()||shownAt&&Date.now()-shownAt>=freshFor)) {
      layer.clearLayers();shownAt=0;
      viewerMessage='Attente d’une position récente';
      if(viewer.expires<=Date.now()) forgetViewer();
      paint();
    }
  },1000);
  if(viewer) {viewerMessage='Retrouver ton ami';refreshViewer();}
  if(pendingStop) revoke();
  incoming();
  paint();
}
