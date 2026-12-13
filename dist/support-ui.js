import {woofMonthlyCents,woofShelter,woofShelters} from './solidarity.js?v=91';
import {pointDistance,validPosition} from './footprint.js?v=48';
import {mountCitySearch} from './places.js?v=62';

const euros=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
const supportMoney=cents=>euros.format(cents/100);
const supportApi='/api/billing/v1/';
const localRadius=50_000;
const pageSize=5;
export const supportCityPreferenceKey='woof-support-city';

export function rankDonationShelters(origin) {
  const hasOrigin=validPosition(origin);
  const ranked=woofShelters.map(refuge=>({refuge,meters:hasOrigin?pointDistance(origin,refuge):null}));
  if(hasOrigin) ranked.sort((a,b)=>a.meters-b.meters);
  return ranked;
}

function savedSupportCity() {
  try {
    const city=JSON.parse(localStorage.getItem(supportCityPreferenceKey));
    if(validPosition(city)&&typeof city.name==='string'&&city.name.length>0&&city.name.length<=100) return city;
  } catch {}
}

function refugeDistance(meters) {
  if(meters===null) return '';
  return meters<1000?'moins de 1 km':Math.round(meters/1000)+' km';
}

export function supportPage(isNative=false) {
  const donationCents=Math.ceil(woofMonthlyCents/2);
  return `<div class="support-page">
    <section class="panel solidarity-location" aria-labelledby="solidarity-location-heading">
      <h2 id="solidarity-location-heading">Un refuge près de toi</h2>
      <p data-solidarity-location role="status">${woofShelters.length} refuges avec une page de don vérifiée en France.</p>
      <div class="solidarity-location-actions">
        <button type="button" class="button outline" data-solidarity-city>Ville ou code postal</button>
        <button type="button" class="button outline" data-solidarity-gps>Autour de moi</button>
      </div>
      <div class="solidarity-location-links">
        <button type="button" data-solidarity-direct>Faire un don <span aria-hidden="true">↓</span></button>
        <button type="button" data-solidarity-directory>Carte des refuges <span aria-hidden="true">→</span></button>
      </div>
    </section>
    <dialog id="solidarity-city-search"></dialog>
    <section class="panel solidarity-offer" aria-labelledby="solidarity-heading">
      <header class="solidarity-heading">
        <div><h2 id="solidarity-heading">Abonnement solidaire</h2>
        <p>Finance WOOF et aide un refuge de ton choix.</p></div>
        <p class="solidarity-price"><strong>${supportMoney(woofMonthlyCents)}</strong><span>par mois</span></p>
      </header>
      <dl class="solidarity-breakdown">
        <div><dt>Pour le refuge</dt><dd>${supportMoney(donationCents)}</dd></div>
        <div><dt>Pour WOOF avant frais et taxes</dt><dd>${supportMoney(woofMonthlyCents-donationCents)}</dd></div>
      </dl>
      <p class="muted">WOOF reverse 50 % de chaque mensualité payée, arrondis au centime supérieur. Résiliation possible à tout moment.</p>
      <form class="solidarity-form" data-solidarity-form>
        <label for="solidarity-refuge">Refuge à soutenir</label>
        <select id="solidarity-refuge" name="refuge" required>
          <option value="">Choisir un refuge</option>
          ${woofShelters.map(refuge=>`<option value="${refuge.id}">${refuge.name} · ${refuge.area}</option>`).join('')}
        </select>
        <p data-solidarity-preview hidden>WOOF reversera la part de cet abonnement à ce refuge à chaque mensualité payée.</p>
        <div class="actions">
          <button type="submit" class="button primary" disabled>S’abonner · ${supportMoney(woofMonthlyCents)}</button>
        </div>
        <p data-solidarity-status role="status">${isNative?'Ouvre la version web de WOOF pour voir les options de paiement.':'Vérification des paiements…'}</p>
      </form>
      <a class="solidarity-portal" data-solidarity-portal hidden target="_blank" rel="noopener noreferrer">Gérer ou résilier mon abonnement</a>
    </section>
    <section class="panel solidarity-tip" aria-labelledby="direct-donation-heading">
      <h2 id="direct-donation-heading" tabindex="-1">Faire un don à un refuge</h2>
      <p>Donne directement au refuge sur sa page officielle.</p>
      <ul class="solidarity-refuges" data-solidarity-refuges></ul>
      <button type="button" class="button outline" data-solidarity-more hidden>Voir plus de refuges</button>
      <p class="solidarity-attribution muted">Localisation des refuges © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> et sites officiels.</p>
    </section>
    <section class="panel solidarity-tip" aria-labelledby="solidarity-tip-heading">
      <div><h2 id="solidarity-tip-heading">Un coup de pouce à WOOF</h2>
      <p>Une contribution ponctuelle, du montant de ton choix, pour financer WOOF.</p></div>
      <a class="button outline" data-solidarity-tip hidden target="_blank" rel="noopener noreferrer">Soutenir WOOF via Stripe</a>
      <p class="muted" data-solidarity-tip-status>Paiement bientôt disponible.</p>
    </section>
  </div>`;
}

export function bindSupport(root,{isNative=false,city,locate,openDirectory}={}) {
  const controller=new AbortController();
  const {signal}=controller;
  const form=root.querySelector('[data-solidarity-form]');
  const select=form.elements.refuge;
  const button=form.querySelector('button');
  const status=form.querySelector('[data-solidarity-status]');
  const preview=form.querySelector('[data-solidarity-preview]');
  const portal=root.querySelector('[data-solidarity-portal]');
  const tip=root.querySelector('[data-solidarity-tip]');
  const tipStatus=root.querySelector('[data-solidarity-tip-status]');
  const dialog=root.querySelector('#solidarity-city-search');
  const cityButton=root.querySelector('[data-solidarity-city]');
  const gpsButton=root.querySelector('[data-solidarity-gps]');
  const mapButton=root.querySelector('[data-solidarity-directory]');
  const directButton=root.querySelector('[data-solidarity-direct]');
  const directHeading=root.querySelector('#direct-donation-heading');
  const locationStatus=root.querySelector('[data-solidarity-location]');
  const list=root.querySelector('[data-solidarity-refuges]');
  const more=root.querySelector('[data-solidarity-more]');
  let subscription=false,busy=false,attempt;
  let origin=savedSupportCity()??(validPosition(city)?city:undefined);
  let ranked=rankDonationShelters(origin);
  let shown=pageSize;
  let gpsRequest=0;
  let locating=false;
  const refresh=()=>{
    const refuge=woofShelter(select.value);
    preview.hidden=!refuge;
    button.disabled=busy||locating||!subscription||!refuge;
    cityButton.disabled=busy;
    gpsButton.disabled=busy||locating;
  };
  function renderRefugeList() {
    const fragment=document.createDocumentFragment();
    for(const {refuge,meters} of ranked.slice(0,shown)) {
      const item=document.createElement('li');
      const link=document.createElement('a');
      link.href=refuge.donation;
      link.target='_blank';
      link.rel='noopener noreferrer';
      const info=document.createElement('div');
      const name=document.createElement('strong');
      name.textContent=refuge.name;
      const detail=document.createElement('span');
      detail.textContent=meters===null?refuge.area:refuge.area+' · '+refugeDistance(meters);
      info.append(name,detail);
      const arrow=document.createElement('span');
      arrow.textContent='↗';
      arrow.setAttribute('aria-hidden','true');
      link.append(info,arrow);
      item.append(link);
      fragment.append(item);
    }
    list.replaceChildren(fragment);
    more.hidden=shown>=ranked.length;
  }
  function renderLocation() {
    const selected=select.value;
    select.replaceChildren(new Option('Choisir un refuge',''));
    for(const {refuge,meters} of ranked) {
      const distance=refugeDistance(meters);
      const label=[refuge.name,refuge.area,distance].filter(Boolean).join(' · ');
      select.add(new Option(label,refuge.id));
    }
    select.value=selected;
    if(origin) {
      const nearby=ranked.filter(({meters})=>meters<=localRadius).length;
      const count=nearby===0?'Aucun refuge avec don vérifié à moins de 50 km.':
        nearby===1?'1 refuge vérifié à moins de 50 km.':nearby+' refuges vérifiés à moins de 50 km.';
      locationStatus.textContent=origin.name+' · '+count+' Distances à vol d’oiseau.';
    }
    renderRefugeList();
    refresh();
  }
  const citySearch=mountCitySearch(dialog,{onSelect(next){
    if(signal.aborted) return;
    gpsRequest++;
    locating=false;
    origin=next;
    try {localStorage.setItem(supportCityPreferenceKey,JSON.stringify(next));} catch {}
    ranked=rankDonationShelters(origin);
    shown=pageSize;
    select.value='';
    attempt=null;
    renderLocation();
  }});
  cityButton.addEventListener('click',()=>citySearch.open(),{signal});
  gpsButton.addEventListener('click',async()=>{
    const request=++gpsRequest;
    locating=true;
    locationStatus.textContent='Recherche de ta position…';
    refresh();
    try {
      const next=await locate?.();
      if(signal.aborted||request!==gpsRequest) return;
      if(!validPosition(next)) throw new Error('Position indisponible');
      origin={...next,name:'Ta position'};
      ranked=rankDonationShelters(origin);
      shown=pageSize;
      select.value='';
      attempt=null;
      renderLocation();
    } catch {
      if(!signal.aborted&&request===gpsRequest) locationStatus.textContent='Position indisponible. Recherche ta ville ou ton code postal.';
    } finally {
      if(!signal.aborted&&request===gpsRequest) {
        locating=false;
        refresh();
      }
    }
  },{signal});
  mapButton.addEventListener('click',()=>openDirectory?.(origin),{signal});
  directButton.addEventListener('click',()=>{
    directHeading.scrollIntoView({block:'start'});
    directHeading.focus({preventScroll:true});
  },{signal});
  more.addEventListener('click',()=>{
    const previous=shown;
    shown+=pageSize;
    renderRefugeList();
    list.children[previous]?.firstElementChild?.focus();
  },{signal});
  renderLocation();
  select.addEventListener('change',()=>{
    attempt=null;
    refresh();
  },{signal});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||locating||!subscription||!woofShelter(select.value)) return;
    attempt??=crypto.randomUUID();
    busy=true;
    select.disabled=true;
    refresh();
    status.textContent='Ouverture du paiement Stripe…';
    try {
      const result=await fetch(supportApi+'checkout',{method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({refuge:select.value,attempt}),signal});
      const payload=await result.json();
      if(!result.ok) throw new Error(payload.error);
      location.assign(payload.url);
    } catch(error) {
      if(!signal.aborted) status.textContent=error.message||'Paiement temporairement indisponible.';
    } finally {
      busy=false;
      select.disabled=false;
      refresh();
    }
  },{signal});
  if(!isNative) {
    void fetch(supportApi+'status',{signal}).then(result=>{
      if(!result.ok) throw new Error('Stripe indisponible.');
      return result.json();
    }).then(config=>{
      if(signal.aborted) return;
      subscription=config.subscription===true;
      const returned=new URLSearchParams(location.search).get('soutien')==='retour';
      status.textContent=config.testMode?'Mode test Stripe. Aucun paiement réel.':
        returned&&config.portal?'Retrouve ton abonnement dans le portail Stripe.':
        subscription?'Paiement sécurisé via Stripe.':'Les abonnements ouvrent prochainement.';
      if(config.support) {tip.href=config.support;tip.hidden=false;tipStatus.hidden=true;}
      if(config.portal) {portal.href=config.portal;portal.hidden=false;}
      refresh();
    }).catch(()=>{
      if(!signal.aborted) status.textContent='Le paiement est temporairement indisponible.';
    });
  }
  return ()=>{
    controller.abort();
    if(dialog.open) dialog.close();
  };
}
