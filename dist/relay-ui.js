import {chapters,experienceRequest,experiencesState,saveExperience,randomSecret,relayFromHash,relayLink,sealRelay,openRelayPart} from './experience-data.js?v=40';
import {showExperienceStory,storyPhoto} from './experience-cards.js?v=40';
import {canShareData} from './share-walk.js?v=40';
import {playCue} from './feedback.js?v=40';

const dueDate=new Intl.DateTimeFormat('fr-FR',{dateStyle:'long'});
const fields=`<label>Prénom à afficher<input name="name" maxlength="40" required></label>
  <label>Ta découverte<textarea name="note" maxlength="120" rows="2" required placeholder="Ex. Le vent dans les arbres l’a fait lever la tête."></textarea></label>
  <label>Photo à partager dans le relais (facultative)<input name="photo" type="file" accept="image/*"></label>`;

export function relayMarkup(escape) {
  const available=experiencesState().relays.filter(relay=>relay.expires>Date.now());
  return `<section class="panel relay-panel" id="experience-relay" aria-labelledby="relay-title">
    <h2 id="relay-title">Le relais des truffes</h2>
    <p>Fais le premier chapitre avec ton chien. Ton invité fait le second dans son propre quartier.</p>
    <form data-relay-create class="experience-form">
      <label>Défi<select name="chapter">${Object.entries(chapters).map(([id,chapter])=>`<option value="${id}">${chapter.title}</option>`).join('')}</select></label>
      <p data-relay-prompt></p><button class="button primary" type="submit">Ajouter ma découverte</button>
    </form>
    <div data-relay-list>${available.map(relay=>`<button class="button outline" type="button" data-relay-id="${escape(relay.id)}">${relay.owner?'Mon relais':'Relais reçu'} · ${escape(chapters[relay.chapter]?.title||'Relais des truffes')}</button>`).join('')}</div>
    <p data-relay-status class="muted" role="status"></p>
  </section>`;
}

async function fragmentFrom(form) {
  const values=new FormData(form);
  const name=String(values.get('name')).trim().slice(0,40), note=String(values.get('note')).trim().slice(0,120);
  if(!name||!note) throw new Error('Ajoute un prénom et une découverte.');
  return {name,note,photo:await storyPhoto(values.get('photo'))};
}

async function submit(form,work) {
  const button=form.querySelector('button[type="submit"]'), status=form.querySelector('[role="status"]');
  button.disabled=true;
  status.textContent='Envoi en cours…';
  try {await work();} catch(error){status.textContent=error.message;} finally {button.disabled=false;}
}

export function bindRelays(root,{modal,dogName,refresh,escape}) {
  const status=root.querySelector('[data-relay-status]');
  const create=root.querySelector('[data-relay-create]');
  const picker=create.elements.namedItem('chapter');
  const prompt=create.querySelector('[data-relay-prompt]');
  const updatePrompt=()=>{prompt.textContent=chapters[picker.value].first;};
  updatePrompt();
  picker.addEventListener('change',updatePrompt);

  function remember(relay) {
    const data=experiencesState();
    data.relays=[relay,...data.relays.filter(item=>item.id!==relay.id&&item.expires>Date.now())].slice(0,16);
    if(!saveExperience()) status.textContent='Ce navigateur conserve le relais uniquement pendant cette session.';
  }

  function connectLink(dialog,relay) {
    const url=relayLink(relay);
    const input=dialog.querySelector('[data-relay-link]');
    if(!input) return;
    input.value=url;
    const share=dialog.querySelector('[data-relay-share]');
    const data={title:'À toi le relais sur WOOF',url};
    share.hidden=!canShareData(data);
    share.addEventListener('click',()=>navigator.share(data).catch(error=>{if(error.name!=='AbortError') input.select();}));
    dialog.querySelector('[data-relay-copy]').addEventListener('click',async()=>{
      try {await navigator.clipboard.writeText(url);dialog.querySelector('[data-relay-feedback]').textContent='Lien copié.';}
      catch {input.focus();input.select();}
    });
  }

  async function open(relay) {
    const info=await experienceRequest('/relays/'+relay.id,{credential:relay.owner||relay.invite});
    const chapter=chapters[info.chapter];
    const first=await openRelayPart('first',info.first,relay.key);
    const second=info.second&&await openRelayPart('second',info.second,relay.key);
    const stored={...relay,chapter:info.chapter,expires:info.expires};
    remember(stored);
    const invitation=relay.owner&&!second?`<label>Lien privé<input data-relay-link readonly></label><div class="actions">
      <button class="button primary" type="button" data-relay-share>Envoyer le lien</button>
      <button class="button outline" type="button" data-relay-copy>Copier le lien</button></div>`:'';
    const answer=!relay.owner&&!second?`<p>${chapter.second}</p><form class="experience-form" data-relay-answer>${fields}
      <p role="status"></p><button class="button primary" type="submit">Terminer le relais</button></form>`:'';
    modal(chapter.title,`<p><strong>${escape(first.name)}</strong> · ${escape(first.note)}</p>
      ${second?`<p><strong>${escape(second.name)}</strong> · ${escape(second.note)}</p>`:''}${answer}${invitation}
      <p class="muted">Relais privé jusqu’au ${dueDate.format(info.expires)}. Les deux chapitres sont chiffrés. Le lien donne accès aux personnes qui le reçoivent.</p>
      <div class="actions">${second?'<button class="button bright" type="button" data-relay-story>Créer notre story</button>':''}
        ${relay.owner?'<button class="button outline" type="button" data-relay-refresh>Actualiser</button><button class="button outline" type="button" data-relay-delete>Effacer le relais partagé</button>':''}</div>
      <p role="status" data-relay-feedback></p>`);
    const dialog=document.querySelector('#dialog');
    const feedback=dialog.querySelector('[data-relay-feedback]');
    connectLink(dialog,stored);
    dialog.querySelector('[data-relay-story]')?.addEventListener('click',async event=>{
      const button=event.currentTarget;
      button.disabled=true;
      feedback.textContent='Préparation de la story…';
      try {await showExperienceStory(modal,chapter.title,[first,second],()=>dialog.open&&dialog.contains(button));}
      catch(error) {feedback.textContent=error.message;} finally {button.disabled=false;}
    });
    dialog.querySelector('[data-relay-refresh]')?.addEventListener('click',()=>open(stored).catch(error=>{feedback.textContent=error.message;}));
    dialog.querySelector('[data-relay-delete]')?.addEventListener('click',async event=>{
      const button=event.currentTarget;
      if(button.dataset.confirm!=='true') {button.dataset.confirm='true';button.textContent='Confirmer l’effacement';return;}
      button.disabled=true;
      try {
        await experienceRequest('/relays/'+relay.id,{method:'DELETE',credential:relay.owner});
        const data=experiencesState();data.relays=data.relays.filter(item=>item.id!==relay.id);saveExperience();
        dialog.close();refresh();
      } catch(error) {feedback.textContent=error.message;} finally {button.disabled=false;}
    });
    const form=dialog.querySelector('[data-relay-answer]');
    if(form) {
      form.elements.namedItem('name').value=dogName;
      form.addEventListener('submit',event=>{
        event.preventDefault();
        submit(form,async()=>{
          const box=await sealRelay('second',await fragmentFrom(form),relay.key);
          await experienceRequest('/relays/'+relay.id,{method:'PATCH',credential:relay.invite,body:{box}});
          playCue('saved');
          await open(stored);
        });
      });
    }
  }

  create.addEventListener('submit',event=>{
    event.preventDefault();
    const chapter=picker.value;
    modal('Ton premier chapitre',`<p>${chapters[chapter].first}</p><form class="experience-form" data-relay-draft>${fields}
      <p class="muted">Partage uniquement une photo autorisée et une découverte que tu veux montrer à ton invité.</p>
      <p role="status"></p><button class="button primary" type="submit">Créer le lien privé</button></form>`);
    const form=document.querySelector('[data-relay-draft]');
    form.elements.namedItem('name').value=dogName;
    form.addEventListener('submit',event=>{
      event.preventDefault();
      submit(form,async()=>{
        const key=randomSecret();
        const box=await sealRelay('first',await fragmentFrom(form),key);
        const info=await experienceRequest('/relays',{method:'POST',body:{chapter,box}});
        const relay={...info,key,chapter};
        remember(relay);
        playCue('saved');
        refresh();
        await open(relay);
      });
    });
  });
  for(const button of root.querySelectorAll('[data-relay-id]')) button.addEventListener('click',()=>{
    const relay=experiencesState().relays.find(item=>item.id===button.dataset.relayId);
    open(relay).catch(error=>{status.textContent=error.message;});
  });
  const incoming=relayFromHash(location.hash);
  if(incoming) {
    history.replaceState(null,'','#experiences');
    open(incoming).then(refresh).catch(error=>{status.textContent=error.message;});
  }
}
