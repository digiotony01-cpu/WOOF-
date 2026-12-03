const path='/api/sos/v1/';
const ownerKey='woof:sos-owner:v1';
const activeKey='woof:sos-alerts:v1';
const alertId=/^[a-f0-9]{32}$/;

async function sosApi(action,{method='GET',body,owner,signal}={}) {
  const headers={};
  if(body) headers['Content-Type']='application/json';
  if(owner) headers.Authorization='Bearer '+owner;
  const response=await fetch(path+action,{method,headers,body:body&&JSON.stringify(body),signal,cache:'no-store'});
  if(!response.ok) {
    const data=await response.json().catch(()=>({}));
    const error=new Error(data.error||'Le service SOS est momentanément indisponible.');
    error.status=response.status;
    throw error;
  }
  return response.json();
}

function approximatePosition() {
  if(!navigator.geolocation) return Promise.reject(new Error('La localisation est indisponible sur cet appareil.'));
  return new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(({coords})=>{
    resolve({lat:Math.round(coords.latitude*100)/100,lng:Math.round(coords.longitude*100)/100});
  },()=>reject(new Error('Localisation indisponible. Autorise-la, puis réessaie depuis le secteur concerné.')),
  {timeout:15_000,maximumAge:0}));
}
async function sosPhoto(file) {
  if(!file?.size) return '';
  if(file.size>15_000_000||!['image/jpeg','image/png','image/webp'].includes(file.type)) {
    throw new Error('Choisis une photo JPG, PNG ou WebP de moins de 15 Mo.');
  }
  const bitmap=await createImageBitmap(file);
  try {
    const canvas=document.createElement('canvas');
    const scale=Math.min(1,240/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));
    canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.65);
  } finally {bitmap.close();}
}
function sosSaved() {
  try {
    const data=JSON.parse(localStorage.getItem(activeKey)||'[]');
    return Array.isArray(data)?data.filter(item=>alertId.test(item?.id)&&item.expires>Date.now()):[];
  } catch {return [];}
}
function sosOwner() {
  let value=localStorage.getItem(ownerKey);
  if(!/^[a-f0-9]{64}$/.test(value??'')) {
    value=Array.from(crypto.getRandomValues(new Uint8Array(32)),byte=>byte.toString(16).padStart(2,'0')).join('');
    localStorage.setItem(ownerKey,value);
  }
  return value;
}
async function pushRegistration() {
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)) {
    throw new Error('Les notifications sont indisponibles dans ce navigateur. Sur iPhone, ouvre WOOF depuis son icône sur l’écran d’accueil.');
  }
  const registration=await navigator.serviceWorker.getRegistration();
  if(!registration?.active) throw new Error('Recharge WOOF pour activer les notifications.');
  return registration;
}
function sosNode(tag,text) {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}

export function renderSosAlerts() {
  return `<section class="panel sos-local" aria-label="Alertes de disparition WOOF" data-sos-local>
    <button class="sos-lost-button" type="button" data-action="sos-report">
      <i data-icon="paw-print" aria-hidden="true"></i><span><strong>J’ai perdu mon chien</strong>
      <small>Alerter les Woofers à proximité</small></span>
    </button>
    <div data-sos-owner></div>
    <div class="sos-receive actions">
      <button class="button outline" type="button" data-sos-subscribe>Activer les alertes près de moi</button>
      <button class="button outline" type="button" data-sos-unsubscribe hidden>Désactiver les alertes</button>
    </div>
    <p data-sos-status role="status"></p>
    <div data-sos-inbox></div>
  </section>`;
}
export function openSosReport({dogs,modal,escape,onPublished,selectedDog}) {
  if(!dogs.length) {
    modal('J’ai perdu mon chien','<p>Ajoute sa fiche pour pouvoir alerter les Woofers.</p>'+
      '<button class="button primary" type="button" data-action="add-local-dog">Ajouter mon chien</button>');
    return;
  }
  const options=dogs.map(dog=>'<option value="'+dog.id+'"'+(dog.id===selectedDog?' selected':'')+'>'+escape(dog.name)+'</option>').join('');
  modal('J’ai perdu mon chien',`<form data-sos-report>
    <label>Chien à signaler<select name="dog">${options}</select></label>
    <label>Dernier lieu où il a été vu<input name="place" required maxlength="120" placeholder="Commune, parc ou quartier"></label>
    <label>Signes distinctifs ou consignes<textarea name="description" rows="2" maxlength="600"></textarea></label>
    <label>Photo à diffuser (facultatif)<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <label>Contact à diffuser (facultatif)<input name="contact" maxlength="120"></label>
    <p class="muted">Utilise ce bouton depuis le secteur de la disparition. WOOF arrondit ta position et alerte les abonnés dans un rayon de 10 km. Toute personne qui reçoit le lien pourra voir la fiche et le contact saisi pendant 48 h.</p>
    <p class="form-error" role="alert"></p>
    <button class="button sos-send-button">Publier et alerter les Woofers</button>
    </form>`);
  const form=document.querySelector('[data-sos-report]');
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const button=form.querySelector('button');
    if(button.disabled) return;
    button.disabled=true;
    const feedback=form.querySelector('.form-error');
    feedback.textContent='';
    try {
      const fields=new FormData(form);
      const dog=dogs.find(item=>item.id===Number(fields.get('dog')));
      if(!dog) throw new Error('Choisis un chien de ton profil.');
      const owner=sosOwner();
      const position=await approximatePosition();
      const photo=await sosPhoto(fields.get('photo'));
      const registration=await navigator.serviceWorker?.getRegistration().catch(()=>null);
      const subscription=await registration?.pushManager?.getSubscription().catch(()=>null);
      if(!form.isConnected||!form.closest('dialog')?.open) return;
      const result=await sosApi('alerts',{method:'POST',body:{position,owner,endpoint:subscription?.endpoint,
        name:dog.name,breed:dog.breed,place:fields.get('place'),description:fields.get('description'),contact:fields.get('contact'),photo}});
      try {localStorage.setItem(activeKey,JSON.stringify([{...result,name:dog.name},...sosSaved()]));} catch {}
      form.closest('dialog')?.close();
      onPublished(result.id);
    } catch(error) {feedback.textContent=error.message;}
    finally {button.disabled=false;}
  });
}

export function mountSosAlerts(root,{modal}) {
  const life=new AbortController();
  const {signal}=life;
  const status=root.querySelector('[data-sos-status]');
  const owners=root.querySelector('[data-sos-owner]');
  const inbox=root.querySelector('[data-sos-inbox]');
  const subscribe=root.querySelector('[data-sos-subscribe]');
  const unsubscribe=root.querySelector('[data-sos-unsubscribe]');
  const button=(label,fn)=>{
    const node=sosNode('button',label);
    node.type='button';
    node.className='button outline';
    node.addEventListener('click',fn,{signal});
    return node;
  };
  async function show(id) {
    if(!alertId.test(id)) return;
    try {
      const card=await sosApi('alerts/'+id,{signal});
      if(signal.aborted) return;
      modal('Chien disparu','<div class="sos-dog-card"></div>');
      const target=document.querySelector('.sos-dog-card');
      target.append(sosNode('h3',card.name));
      if(card.photo) {
        const image=document.createElement('img');
        image.src=card.photo;
        image.alt=card.name;
        target.append(image);
      }
      target.append(sosNode('p','Dernier lieu signalé · '+card.place));
      for(const field of [card.breed,card.description,card.contact&&'Contact · '+card.contact]) {
        if(field) target.append(sosNode('p',field));
      }
    } catch(error) {if(!signal.aborted) status.textContent=error.message;}
  }
  function showOwned() {
    owners.replaceChildren();
    for(const alert of sosSaved()) {
      const row=document.createElement('div');
      row.className='sos-owned actions';
      row.append(button('Voir l’alerte de '+alert.name,()=>show(alert.id)),
        button('Chien retrouvé',async event=>{
          const control=event.currentTarget;
          control.disabled=true;
          try {
            await sosApi('alerts/'+alert.id,{method:'DELETE',owner:sosOwner()});
            localStorage.setItem(activeKey,JSON.stringify(sosSaved().filter(item=>item.id!==alert.id)));
            showOwned();
            await refresh();
            status.textContent='L’alerte a été retirée.';
          } catch(error) {status.textContent=error.message;}
          finally {control.disabled=false;}
        }));
      owners.append(row);
    }
  }
  async function refresh() {
    if(signal.aborted) return;
    const registration=await navigator.serviceWorker?.getRegistration().catch(()=>null);
    const subscription=await registration?.pushManager?.getSubscription().catch(()=>null);
    if(signal.aborted||!subscription) return;
    const {alerts,subscribed}=await sosApi('inbox',{method:'POST',body:{endpoint:subscription.endpoint},signal});
    if(signal.aborted) return;
    unsubscribe.hidden=!subscribed;
    subscribe.textContent=subscribed?'Actualiser ma zone d’alerte':'Activer les alertes près de moi';
    inbox.replaceChildren();
    if(alerts.length) inbox.append(sosNode('h3','Chiens recherchés près de toi'));
    for(const alert of alerts) inbox.append(button(alert.name+' · '+alert.place,()=>show(alert.id)));
  }
  subscribe.addEventListener('click',async ()=>{
    subscribe.disabled=true;
    try {
      const registrationRequest=pushRegistration();
      if('PushManager' in window&&'Notification' in window&&'serviceWorker' in navigator) {
        const [permission,registration]=await Promise.all([Notification.requestPermission(),registrationRequest]);
        if(permission!=='granted') throw new Error('Autorise les notifications dans les réglages de ton navigateur.');
        await enableAlerts(registration);
      } else await registrationRequest;
      await refresh();
      status.textContent='Alertes activées pour ta zone. Actualise-la si tu changes de secteur.';
    } catch(error) {if(!signal.aborted) status.textContent=error.message;}
    finally {subscribe.disabled=false;}
  },{signal});
  async function enableAlerts(registration) {
      const position=await approximatePosition();
      const {publicKey}=await sosApi('config');
      const key=Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
      const current=await registration.pushManager.getSubscription();
      const subscription=current??await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      await sosApi('subscribe',{method:'POST',body:{endpoint:subscription.endpoint,keys:subscription.toJSON().keys,position}});
  }
  unsubscribe.addEventListener('click',async ()=>{
    unsubscribe.disabled=true;
    try {
      const registration=await pushRegistration();
      const subscription=await registration.pushManager.getSubscription();
      if(subscription) {
        await sosApi('unsubscribe',{method:'POST',body:{endpoint:subscription.endpoint}});
        await subscription.unsubscribe();
      }
      unsubscribe.hidden=true;
      subscribe.textContent='Activer les alertes près de moi';
      inbox.replaceChildren();
      status.textContent='Alertes désactivées.';
    } catch(error) {if(!signal.aborted) status.textContent=error.message;}
    finally {unsubscribe.disabled=false;}
  },{signal});
  showOwned();
  const requested=location.hash.match(/^#sos=([a-f0-9]{32})$/)?.[1];
  if(requested) show(requested);
  refresh().catch(()=>{});
  const timer=setInterval(()=>refresh().catch(()=>{}),30_000);
  return ()=>{clearInterval(timer);life.abort();};
}
