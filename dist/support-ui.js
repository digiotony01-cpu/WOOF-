import {woofMonthlyCents,woofShelter,woofShelters} from './solidarity.js?v=86';

const euros=new Intl.NumberFormat('fr-FR',{style:'currency',currency:'EUR'});
const supportMoney=cents=>euros.format(cents/100);
const supportApi='/api/billing/v1/';

export function supportPage(isNative=false) {
  const donationCents=Math.ceil(woofMonthlyCents/2);
  return `<div class="support-page">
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
          ${woofShelters.map(refuge=>`<option value="${refuge.id}">${refuge.name}</option>`).join('')}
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
      <h2 id="direct-donation-heading">Faire un don à un refuge</h2>
      <p>Choisis un refuge pour lui faire un don via son formulaire officiel.</p>
      <ul class="solidarity-refuges">
        ${woofShelters.map(refuge=>`<li><a class="button outline" href="${refuge.donation}" target="_blank" rel="noopener noreferrer">${refuge.name}</a></li>`).join('')}
      </ul>
    </section>
    <section class="panel solidarity-tip" aria-labelledby="solidarity-tip-heading">
      <div><h2 id="solidarity-tip-heading">Un coup de pouce à WOOF</h2>
      <p>Une contribution ponctuelle, du montant de ton choix, pour financer WOOF.</p></div>
      <a class="button outline" data-solidarity-tip hidden target="_blank" rel="noopener noreferrer">Soutenir WOOF via Stripe</a>
      <p class="muted" data-solidarity-tip-status>Paiement bientôt disponible.</p>
    </section>
  </div>`;
}

export function bindSupport(root,{isNative=false}={}) {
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
  let subscription=false,busy=false,attempt;
  const refresh=()=>{
    const refuge=woofShelter(select.value);
    preview.hidden=!refuge;
    button.disabled=busy||!subscription||!refuge;
  };
  select.addEventListener('change',()=>{
    attempt=null;
    refresh();
  },{signal});
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    if(busy||!subscription||!woofShelter(select.value)) return;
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
  return ()=>controller.abort();
}
