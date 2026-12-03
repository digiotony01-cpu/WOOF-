import {chooseHero,completeHero,experiencesState,heroModes,repeatHero,saveExperience,addStamp,slots,stamps} from './experience-data.js?v=38';
import {showExperienceStory} from './experience-cards.js?v=38';
import {bindRelays,relayMarkup} from './relay-ui.js?v=38';
import {bindRefugeWalks,refugeWalks} from './refuge-walks.js?v=38';
import {getOuting} from './outings.js?v=38';
import {outingDirections} from './outing-details.js?v=38';
import {playCue} from './feedback.js?v=38';

const branchLabels={pause:'Lui laisser le temps',continue:'Continuer à explorer'};
const branchNotes={pause:'Reste dans un endroit autorisé et libre de passage. Laisse ton chien sentir à son rythme, puis reviens par le chemin connu.',
  continue:'Suis une allée autorisée que tu peux quitter facilement. Fais demi-tour à la moitié du temps prévu.'};
const day=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium'});

function dogFields(dogs,escape) {
  return dogs.length?`<label>Ton chien<select name="dog" required>${dogs.map(dog=>`<option value="${escape(dog.id)}">${escape(dog.name)}</option>`).join('')}</select></label>`:
    '<label>Prénom de ton chien<input name="dog" maxlength="40" required autocomplete="off"></label>';
}

function selectedDog(form,dogs) {
  const value=String(new FormData(form).get('dog')??'').trim();
  const profile=dogs.find(dog=>dog.id===value);
  if(profile) return {id:profile.id,name:profile.name};
  if(value&&!dogs.length) return {id:'name-'+value.toLocaleLowerCase('fr-FR'),name:value.slice(0,40)};
}

function heroSection(escape,dogs) {
  const {hero,history}=experiencesState();
  let content;
  if(!hero) {
    const last=history[0];
    const favorite=last&&repeatHero(history,last).filter(entry=>entry.slot===last.slot).length;
    content=`<form class="experience-form hero-choose" data-hero-new>${dogFields(dogs,escape)}
      <label>Temps disponible<select name="minutes"><option value="15">15 min</option><option value="20" selected>20 min</option><option value="30">30 min</option></select></label>
      <label>Son envie du moment<select name="mode">${Object.entries(heroModes).map(([id,mode])=>`<option value="${id}">${mode.title}</option>`).join('')}</select></label>
      <button class="button primary" type="submit">Préparer son aventure</button><p class="muted" role="status"></p></form>
      ${last?`<div class="experience-last"><p><strong>Dernière aventure de ${escape(last.dog.name)}</strong> · ${escape(last.place.name)}</p>
        ${favorite>=2?`<p>Tu as indiqué que cette version lui a plu ${favorite} fois ${last.slot==='evening'?'en soirée':'le '+slots[last.slot]}.</p>`:''}
        <button class="button outline" type="button" data-hero-last>Voir la carte souvenir</button></div>`:''}`;
  } else {
    const outing=getOuting(hero.place.id);
    const directions=outing&&outingDirections(outing);
    content=`<div class="hero-route">
      <div><p class="experience-meta">${escape(hero.dog.name)} · Objectif ${hero.minutes} min</p><h3>${escape(hero.place.name)}</h3>
      <p>${escape(hero.place.access)}</p>
      ${outing?`<a href="${escape(outing.source.url)}" target="_blank" rel="noopener noreferrer">Règles et horaires du lieu</a>`:''}</div>
      <div class="actions">${directions?`<a class="button outline" href="${escape(directions.href)}" target="_blank" rel="noopener noreferrer">${directions.label}</a>`:''}
      <button class="button outline" type="button" data-hero-gps>Ouvrir Promenade</button></div></div>
      ${hero.branch?`<div class="hero-chapter"><h3>${branchLabels[hero.branch]}</h3><p>${branchNotes[hero.branch]}</p>
        <form class="experience-form" data-hero-finish><label>Au retour, comment ça s’est passé ?<select name="mood" required>
          <option value="">Choisir ton impression</option><option value="yes">Ça lui a plu</option><option value="mixed">Un peu de tout</option><option value="no">On essaiera autrement</option></select></label>
          <button class="button bright" type="submit">Terminer et voir le souvenir</button><p role="status"></p></form></div>`:
        `<div class="hero-chapter"><h3>À lui de choisir</h3><p>${heroModes[hero.mode].prompt} Choisis ensuite la suite depuis un endroit sûr.</p>
        <div class="hero-branches">${Object.entries(branchLabels).map(([id,label])=>`<button class="button outline" type="button" data-hero-branch="${id}"><strong>${label}</strong><span>${id==='pause'?'Une pause et le retour par le chemin connu.':'Une allée autorisée et un demi-tour à mi-temps.'}</span></button>`).join('')}</div></div>`}
      <button class="button experience-text-button" type="button" data-hero-reset>Changer d’aventure</button>`;
  }
  return `<section class="panel hero-quest" id="experience-hero" aria-labelledby="hero-quest-title">
    <div class="hero-quest-heading"><i data-icon="paw-print" aria-hidden="true"></i><div><h2 id="hero-quest-title">La balade dont ton chien est le héros</h2>
    <p>Un repère de départ et deux façons de vivre la balade. Son rythme guide le choix.</p></div></div>${content}</section>`;
}

function passport(dogs,escape) {
  const cards=experiencesState().memories;
  return `<section class="panel experience-passport" id="experience-passport" aria-labelledby="passport-title">
    <h2 id="passport-title">Passeport des premières fois</h2><p>Garde les moments qui comptent, même sur une petite sortie.</p>
    <form class="experience-form passport-form" data-passport-form>${dogFields(dogs,escape)}
      <label>Première fois<select name="type">${Object.entries(stamps).filter(([id])=>id!=='hero').map(([id,item])=>`<option value="${id}">${item.title}</option>`).join('')}</select></label>
      <label>Un détail à retenir<textarea name="note" rows="2" maxlength="120" placeholder="Facultatif"></textarea></label>
      <button class="button primary" type="submit">Ajouter le timbre</button><p role="status"></p>
    </form>${cards.length?`<ul class="passport-grid">${cards.map((entry,index)=>{
      const stamp=stamps[entry.type];
      if(!stamp) return '';
      return `<li class="passport-stamp" data-tone="${stamp.tone}">
        <div class="passport-icon"><i data-icon="${stamp.icon}" aria-hidden="true"></i></div>
        <p>${escape(entry.dog.name)} · ${day.format(entry.date)}</p><h3>${stamp.title}</h3>
        <p>${escape(entry.note)}</p><button class="button outline" type="button" data-stamp-story="${index}">Carte souvenir</button></li>`;
    }).join('')}</ul>`:'<p class="muted">Le premier timbre apparaîtra ici.</p>'}</section>`;
}

export function experiencesPage({dogs=[],escape}) {
  return `<div class="experiences-grid">
    <nav class="experience-switch" aria-label="Expériences WOOF">
      <a href="#experience-hero" data-experience-anchor>Balade en héros</a>
      <button class="button outline" type="button" data-action="open-sensory">Carte sensorielle</button>
      <a href="#experience-relay" data-experience-anchor>Relais</a>
      <a href="#experience-passport" data-experience-anchor>Passeport</a>
      <a href="#experience-refuges" data-experience-anchor>Refuges</a>
    </nav>${heroSection(escape,dogs)}${relayMarkup(escape)}${passport(dogs,escape)}${refugeWalks()}</div>`;
}

export function bindExperiences(root,{dogs=[],escape,modal,center,prepare,refresh,notice}) {
  const relay=root.querySelector('#experience-relay');
  bindRelays(relay,{modal,dogName:dogs[0]?.name??'',refresh,escape});
  bindRefugeWalks(root);
  for(const anchor of root.querySelectorAll('[data-experience-anchor]')) anchor.addEventListener('click',event=>{
    event.preventDefault();
    const section=root.querySelector(anchor.hash);
    section.scrollIntoView({block:'start',behavior:'instant'});
    const title=section.querySelector('h2');
    title.tabIndex=-1;title.focus({preventScroll:true});
  });
  const data=experiencesState();
  const store=()=>{if(!saveExperience()) notice('Ce navigateur garde tes changements pendant cette session.');};
  root.querySelector('[data-hero-new]')?.addEventListener('submit',event=>{
    event.preventDefault();
    const form=event.currentTarget, values=new FormData(form);
    const dog=selectedDog(form,dogs), mode=values.get('mode');
    const place=chooseHero(center(),mode);
    if(!dog) {
      form.querySelector('[role="status"]').textContent='Ajoute le prénom de ton chien.';
      return;
    }
    const departure=place?{id:place.id,name:place.name,access:place.access}:
      {id:null,name:'Une allée près de chez toi',access:'Choisis un chemin public familier et vérifie que les chiens y sont autorisés.'};
    data.hero={dog,mode,minutes:Number(values.get('minutes')),place:departure};
    store();refresh('hero-quest-title');
  });
  const tellHero=entry=>showExperienceStory(modal,'La balade de '+entry.dog.name,[{name:entry.dog.name,note:branchLabels[entry.branch]}])
    .catch(error=>notice(error.message));
  root.querySelector('[data-hero-last]')?.addEventListener('click',()=>tellHero(data.history[0]));
  root.querySelector('[data-hero-reset]')?.addEventListener('click',()=>{data.hero=undefined;store();refresh('hero-quest-title');});
  root.querySelector('[data-hero-gps]')?.addEventListener('click',()=>prepare(data.hero).catch(error=>notice(error.message)));
  for(const button of root.querySelectorAll('[data-hero-branch]')) button.addEventListener('click',()=>{
    data.hero.branch=button.dataset.heroBranch;store();playCue('select');refresh('hero-quest-title');
  });
  root.querySelector('[data-hero-finish]')?.addEventListener('submit',event=>{
    event.preventDefault();
    const entry=completeHero(data,new FormData(event.currentTarget).get('mood'));
    if(entry){store();playCue('saved');refresh('hero-quest-title');tellHero(entry);}
  });
  root.querySelector('[data-passport-form]').addEventListener('submit',event=>{
    event.preventDefault();
    const form=event.currentTarget, values=new FormData(form), dog=selectedDog(form,dogs);
    if(!dog||!addStamp(data,{type:values.get('type'),dog,note:values.get('note')})) {
      form.querySelector('[role="status"]').textContent=dog?'Ce timbre existe déjà pour ce chien.':'Indique le prénom de ton chien.';
      return;
    }
    store();playCue('saved');refresh('passport-title');notice('Timbre ajouté au passeport de '+dog.name+'.');
  });
  for(const button of root.querySelectorAll('[data-stamp-story]')) button.addEventListener('click',()=>{
    const entry=data.memories[Number(button.dataset.stampStory)];
    showExperienceStory(modal,stamps[entry.type].title,[{name:entry.dog.name,note:entry.note||stamps[entry.type].title}])
      .catch(error=>notice(error.message));
  });
}
