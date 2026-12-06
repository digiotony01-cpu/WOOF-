import {around,experienceRequest,experiencesState,saveExperience,randomSecret,sensations,slots} from './experience-data.js?v=46';

const dateLabel=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium',timeZone:'UTC'});

function node(tag,text) {
  const element=document.createElement(tag);
  if(text) element.textContent=text;
  return element;
}

export function mountSensoryMap({map,L,layer,modal,escape}) {
  const toggle=document.querySelector('[data-action="sensory-map"]');
  const status=document.querySelector('[data-sense-map-status]');
  let visible=false, generation=0, loaded=[];

  function localPlaces() {
    const {lat,lng}=map.getCenter();
    return around({lat,lng}).slice(0,20);
  }

  function draw(places,notes) {
    layer.clearLayers();
    for(const place of places) {
      const observed=notes.some(note=>note.place===place.id);
      const pin=L.circleMarker(place.center,{radius:8,color:'#fff',weight:2,fillColor:observed?'#007969':'#b36a2d',fillOpacity:1});
      pin.bindTooltip(node('span',place.name+(observed?' · Observations récentes':'')));
      pin.on('click',()=>show(place.id));
      pin.addTo(layer);
    }
  }

  async function load() {
    const call=++generation;
    const places=localPlaces();
    loaded=[];
    status.hidden=false;
    if(!places.length) {
      layer.clearLayers();
      status.textContent='Aucun repère documenté dans ce secteur.';
      return;
    }
    const query=new URLSearchParams({places:places.map(place=>place.id).join(',')});
    status.textContent='Chargement des observations du quartier…';
    try {const {notes}=await experienceRequest('/senses?'+query);if(call!==generation) return;loaded=notes;}
    catch {if(call!==generation) return;status.textContent='Observations indisponibles pour le moment.';draw(places,[]);return;}
    draw(places,loaded);
    const count=new Set(loaded.map(note=>note.place)).size;
    status.textContent=count?`${count} ${count===1?'repère renseigné':'repères renseignés'} sur ${places.length} · observations des 28 derniers jours.`:
      'Aucune observation récente sur ces repères. Tu peux ajouter la première.';
  }

  function show(placeId) {
    const places=localPlaces();
    modal('À hauteur de truffe',places.length?`<p>Choisis un repère public. L’ambiance peut varier avec l’heure et la fréquentation.</p>
      <label>Repère<select data-sense-place>${places.map(place=>`<option value="${escape(place.id)}">${escape(place.name)}</option>`).join('')}</select></label>
      <ul class="sensory-notes" data-sense-notes></ul><form class="experience-form" data-sense-form>
      <label>Ce que tu observes maintenant<select name="value" required><option value="">Choisir une observation</option>${Object.entries(sensations).map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      <p class="muted">Le repère public et le moment de la journée sont partagés avec les autres promeneurs.</p>
      <div class="actions"><button class="button primary" type="submit">Ajouter mon observation</button>
      <button class="button outline" type="button" data-sense-view>Afficher sur la carte</button></div><p role="status" data-sense-status></p></form>`:
      '<p>La carte a besoin de repères publics documentés dans ce secteur. Choisis une autre ville sur la carte pour consulter les observations.</p>');
    if(!places.length) return;
    const dialog=document.querySelector('#dialog');
    const picker=dialog.querySelector('[data-sense-place]');
    const list=dialog.querySelector('[data-sense-notes]');
    const output=dialog.querySelector('[data-sense-status]');
    const form=dialog.querySelector('[data-sense-form]');
    if(places.some(place=>place.id===placeId)) picker.value=placeId;
    let request=0;
    async function read() {
      const call=++request;
      list.replaceChildren(node('li','Chargement des observations…'));
      try {
        const {notes}=await experienceRequest('/senses?'+new URLSearchParams({places:picker.value}));
        if(call!==request) return;
        list.replaceChildren(...(notes.length?notes.map(note=>node('li',
          `${sensations[note.value]} · ${slots[note.slot]} · ${note.count} ${note.count===1?'observation':'observations'} · dernière le ${dateLabel.format(note.day*86_400_000)}`)):
          [node('li','Aucune observation récente pour ce repère.')]));
      } catch(error) {if(call===request) list.replaceChildren(node('li',error.message));}
    }
    picker.addEventListener('change',read);
    dialog.querySelector('[data-sense-view]').addEventListener('click',()=>{
      const place=places.find(item=>item.id===picker.value);
      if(place) map.setView(place.center,16,{animate:false});
      dialog.close();
    });
    form.addEventListener('submit',async event=>{
      event.preventDefault();
      const button=form.querySelector('button[type="submit"]');
      button.disabled=true;
      output.textContent='Envoi de l’observation…';
      const data=experiencesState();
      data.device??=randomSecret();
      saveExperience();
      try {
        await experienceRequest('/senses',{method:'POST',body:{place:picker.value,value:form.elements.namedItem('value').value,device:data.device}});
        output.textContent='Observation ajoutée.';
        await read();
        if(visible) load();
      } catch(error) {output.textContent=error.message;} finally {button.disabled=false;}
    });
    read();
  }

  function toggleLayer(openForm=false) {
    if(visible&&!openForm) {
      visible=false;
      generation++;
      layer.clearLayers();
      status.hidden=true;
    } else {
      visible=true;
      load();
      show();
    }
    toggle.setAttribute('aria-pressed',String(visible));
  }

  map.on('moveend',()=>{if(visible) load();});
  return {toggle:toggleLayer};
}
