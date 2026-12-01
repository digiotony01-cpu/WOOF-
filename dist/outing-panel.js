import {findOutings, getOuting, outingFilters} from './outings.js?v=19';

import {playCue,reveal} from './feedback.js?v=19';
import {loadSavedTrace,nearbyOutingRows,outingDurations,tracedOutings} from './traced-outings.js?v=19';

const savedKey = 'woof-saved-outings';
const filtersWithSaved = {...outingFilters,saved:{label:'À faire',description:'Tes idées de balade gardées sur cet appareil.'}};

function readSavedOutings() {
  try {
    const ids = JSON.parse(localStorage.getItem(savedKey));
    return new Set(Array.isArray(ids) ? ids.filter(id=>typeof id==='string'&&(getOuting(id)||id.includes('~'))) : []);
  } catch {
    return new Set();
  }
}

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function mountOutingPanel({getCity, onShow, onChooseCity, onLocate}) {
  const dialog = document.querySelector('#outings-dialog');
  const filters = dialog.querySelector('.outings-dialog-filters');
  const scope = dialog.querySelector('.outings-scope');
  const results = dialog.querySelector('.outings-results');
  let selected = 'short';
  let useAll = false;
  let visible=12, revision=0, reopen=false;
  let locatedCity;
  const saved = readSavedOutings();

  const buttons = new Map(Object.entries(filtersWithSaved).map(([id, filter]) => {
    const button = element('button', filter.label, 'chip');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (selected === id) return;
      selected = id;
      visible=12;
      if(Object.hasOwn(outingDurations,id)) useAll=false;
      playCue('select');
      render();
    });
    filters.append(button);
    return [id, button];
  }));

  function showAlternative(parent, text, callback) {
    const button = element('button', text, 'button outline');
    button.type = 'button';
    button.addEventListener('click', callback);
    parent.append(button);
    return button;
  }

  function createResult(outing) {
    const card = element('article', '', 'outings-result');
    const title = element('h3', outing.name);
    const meta = [outing.city, outing.duration?.label, outing.distanceKm ?
      new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(outing.distanceKm) + ' km' : ''];
    card.append(title, element('p', meta.filter(Boolean).join(' · '), 'outings-meta'));
    const documented=Boolean(outing.dogAccessDocumented);
    const access=element('span',documented?'Accès chiens documenté':'Accès chiens à vérifier','outing-dog-access');
    if(documented) access.dataset.documented='';
    card.append(access);
    if (outing.start) card.append(element('p', 'Départ · ' + outing.start));
    if (Number.isFinite(outing.distanceFromCenterKm)) {
      const distance = new Intl.NumberFormat('fr-FR', {maximumFractionDigits:1}).format(outing.distanceFromCenterKm);
      card.append(element('p', distance + ' km à vol d’oiseau depuis le point de recherche', 'outings-note'));
    }
    if (outing.summary) card.append(element('p', outing.summary));
    if (outing.terrain) card.append(element('p', outing.terrain, 'outings-note'));
    if (outing.access) card.append(element('p', outing.access, 'outings-note'));
    if (outing.caution) card.append(element('p', outing.caution, 'outings-note'));
    const actions = element('div', '', 'actions');
    const show = element('button', outing.trace?'Voir le parcours':'Voir le départ', 'button primary');
    show.type = 'button';
    show.setAttribute('aria-label', show.textContent+' : '+outing.name);
    show.addEventListener('click', () => {
      dialog.close();
      onShow(outing);
    });
    const source = element('a', 'Consulter la source', 'button outline');
    source.href = outing.source.url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.setAttribute('aria-label', 'Consulter la source : ' + outing.name);
    const keep = element('button','','button outline outing-save');
    keep.type = 'button';
    function updateSavedButton(){
      const active=saved.has(outing.id);
      keep.textContent=active?'Retirer de mes balades':'Garder pour plus tard';
      keep.setAttribute('aria-label',keep.textContent+' : '+outing.name);
      keep.setAttribute('aria-pressed',String(active));
    }
    updateSavedButton();
    keep.addEventListener('click', () => {
      const next = new Set(saved);
      if (next.has(outing.id)) next.delete(outing.id);
      else next.add(outing.id);
      try {
        localStorage.setItem(savedKey,JSON.stringify([...next]));
      } catch {
        scope.textContent = 'Cet appareil ne peut pas enregistrer tes idées pour le moment.';
        return;
      }
      saved.clear();
      for (const id of next) saved.add(id);
      updateSavedButton();
      playCue(saved.has(outing.id)?'saved':'select');
      if (selected === 'saved') {
        render();
        buttons.get('saved').focus();
      }
    });
    actions.append(show, source, keep);
    if(outing.source.routeUrl) {
      const gpx=element('a','Tracé officiel GPX','button outline');
      gpx.href=outing.source.routeUrl;
      gpx.target='_blank';
      gpx.rel='noopener noreferrer';
      actions.append(gpx);
    }
    card.append(actions);
    const date = new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeZone:'UTC'}).format(new Date(outing.source.checkedOn));
    const credit=element('small', outing.source.name+(outing.source.dataset?' · extrait du '+date+' · tracé simplifié':' · source consultée le '+date), 'outings-source');
    if(outing.source.licence) {
      const terms=element('a','Données et licence');
      terms.href=outing.source.licence;
      terms.target='_blank';
      terms.rel='noopener noreferrer';
      credit.append(' · ',terms);
    }
    card.append(credit);
    return card;
  }

  async function render(focusFrom) {
    const request=++revision;
    const city = locatedCity||getCity();
    const origin = {center:[city.lat,city.lng]};
    for (const [id, button] of buttons) {
      button.classList.toggle('selected', id === selected);
      button.setAttribute('aria-pressed', String(id === selected));
    }
    const savedView = selected === 'saved';
    results.replaceChildren();
    scope.textContent = savedView?'Tes balades gardées sur cet appareil.':useAll?'Sélection WOOF · toutes les zones.':'Départs à moins de 35 km de '+city.name+'.';
    const filter=selected;
    let matches=savedView?[]:findOutings(filter,{...origin,all:useAll});
    if ((!savedView&&!useAll&&Object.hasOwn(outingDurations,filter)) || (savedView&&saved.size)) {
      results.append(element('p','Recherche des parcours…','outings-note'));
      try {
        if(savedView) {
          const records=await Promise.allSettled([...saved].map(id=>getOuting(id)||loadSavedTrace(id)));
          if(request!==revision) return;
          matches=records.flatMap(record=>record.status==='fulfilled'&&record.value?[record.value]:[]);
          if(records.some(record=>record.status==='rejected')) scope.textContent+=' Certains tracés sont indisponibles.';
        } else {
          const {routes,incomplete}=await nearbyOutingRows(city);
          if(request!==revision) return;
          matches=matches.concat(tracedOutings(routes,filter,city)).sort((a,b)=>a.distanceFromCenterKm-b.distanceFromCenterKm);
          if(incomplete) scope.textContent+=' Certains tracés sont indisponibles.';
        }
      } catch {
        if(request!==revision) return;
        scope.textContent+=' Les tracés n’ont pas pu être chargés.';
      }
      results.replaceChildren();
    }
    if(!savedView) {
      const tools=element('div','','actions outing-location');
      showAlternative(tools,'Changer de secteur',()=>{
        reopen=true;
        dialog.close();
        onChooseCity();
      });
      const center=showAlternative(tools,'Autour de moi',async()=>{
        const request=revision;
        center.disabled=true;
        try {
          const point=await onLocate();
          if(!dialog.open||request!==revision) return;
          locatedCity={name:'ta position',lat:point.lat,lng:point.lng};
          useAll=false;
          visible=12;
          render();
          buttons.get(selected).focus();
        } catch { if(request===revision) scope.textContent='Position indisponible. Tu peux choisir un secteur.'; }
        finally { center.disabled=false; }
      });
      results.append(tools);
    }
    if (matches.length) {
      scope.textContent+=' '+matches.length+(matches.length===1?' idée.':' idées.');
      results.append(...matches.slice(0,visible).map(createResult));
      if(matches.length>visible) showAlternative(results,'Afficher plus de parcours',()=>{const from=visible;visible+=12;render(from);});
      if(focusFrom!==undefined) results.querySelectorAll('.outings-result button.primary')[focusFrom]?.focus();
    } else {
      const placeholder = element('section', '', 'outings-empty');
      const empty = savedView ? 'Garde une idée de balade pour la retrouver ici.' : selected==='dog'&&!useAll
        ? 'Aucun parcours avec règle d’accès documentée autour de '+city.name+'.'
        : useAll ? 'Aucune sortie documentée pour ce choix.' : 'Aucune sortie documentée pour ce choix autour de ' + city.name + '.';
      placeholder.append(element('p',empty));
      if (selected !== 'discover') showAlternative(placeholder, selected==='dog'?'Voir les parcours de 30 min':'Voir les idées à découvrir', () => {
        selected = selected==='dog'?'half':'discover';
        visible=12;
        render();
        buttons.get(selected).focus();
      });
      results.append(placeholder);
    }
    if (!savedView && !useAll && !matches.length) {
      showAlternative(results, 'Voir la sélection WOOF', () => {
        useAll = true;
        selected='discover';
        render();
        buttons.get(selected).focus();
      });
    }
    if (dialog.open) reveal(results,{distance:4});
    if (!savedView && useAll) showAlternative(results, 'Revenir autour de ' + city.name, () => {
      useAll = false;
      render();
      buttons.get(selected).focus();
    });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-outing-filter]');
    if (!button || dialog.open || !buttons.has(button.dataset.outingFilter)) return;
    selected = button.dataset.outingFilter;
    visible=12;
    reopen=false;
    useAll = false;
    render();
    dialog.showModal();
    playCue('open');
    buttons.get(selected).focus();
  });
  dialog.querySelector('.outings-close').addEventListener('click', () => dialog.close());
  return {cityChanged(){
    locatedCity=undefined;
    if(!reopen) return;
    reopen=false;
    useAll=false;
    visible=12;
    dialog.showModal();
    render();
    buttons.get(selected).focus();
  }};
}
