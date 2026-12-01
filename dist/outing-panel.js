import {findOutings, getOuting, outingFilters} from './outings.js?v=23';

import {playCue,reveal} from './feedback.js?v=23';
import {loadSavedTrace,nearbyOutingRows,outingDurations,tracedOutings} from './traced-outings.js?v=23';
import {readLocalFavorites,writeLocalFavorites} from './favorites.js?v=23';

const pageSize=12;
const distanceFormat=new Intl.NumberFormat('fr-FR',{maximumFractionDigits:1});
const sourceDate=new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeZone:'UTC'});
const filtersWithSaved = {...outingFilters,saved:{label:'À faire',description:'Tes idées de balade gardées sur cet appareil.'}};

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

export function mountOutingPanel({getCity,onShow,onChooseCity,onLocate,readFavorites=readLocalFavorites,writeFavorites=writeLocalFavorites}) {
  const dialog = document.querySelector('#outings-dialog');
  const filters = dialog.querySelector('.outings-dialog-filters');
  const scope = dialog.querySelector('.outings-scope');
  const results = dialog.querySelector('.outings-results');
  let selected = 'short';
  let useAll = false;
  let revision=0, reopen=false, nearbyRequest;
  let locatedCity;
  let saved = new Set(readLocalFavorites());

  function refreshFavorites() {
    try {saved=new Set(readFavorites());} catch {}
  }

  const buttons = new Map(Object.entries(filtersWithSaved).map(([id, filter]) => {
    const button = element('button', filter.label, 'chip');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (selected === id) return;
      selected = id;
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
      distanceFormat.format(outing.distanceKm) + ' km' : ''];
    card.append(title, element('p', meta.filter(Boolean).join(' · '), 'outings-meta'));
    const documented=Boolean(outing.dogAccessDocumented);
    const access=element('span',documented?'Accès chiens documenté':'Accès chiens à vérifier','outing-dog-access');
    if(documented) access.dataset.documented='';
    card.append(access);
    if (outing.start) card.append(element('p', 'Départ · ' + outing.start));
    if (Number.isFinite(outing.distanceFromCenterKm)) {
      const distance = distanceFormat.format(outing.distanceFromCenterKm);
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
      refreshFavorites();
      const next = new Set(saved);
      if (next.has(outing.id)) next.delete(outing.id);
      else next.add(outing.id);
      try {
        saved=new Set(writeFavorites([...next]));
      } catch {
        scope.textContent = 'Cet appareil ne peut pas enregistrer tes idées pour le moment.';
        return;
      }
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
    const date = sourceDate.format(new Date(outing.source.checkedOn));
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

  function nearby(city) {
    const key=city.lat+','+city.lng;
    if(nearbyRequest?.key===key) return nearbyRequest.result;
    const result=nearbyOutingRows(city).then(payload=>{
      if(payload.incomplete&&nearbyRequest?.result===result) nearbyRequest=undefined;
      return payload;
    },error=>{
      if(nearbyRequest?.result===result) nearbyRequest=undefined;
      throw error;
    });
    nearbyRequest={key,result};
    return result;
  }

  async function render() {
    const request=++revision;
    refreshFavorites();
    const city=locatedCity||getCity();
    const filter=selected;
    const savedView=filter==='saved';
    const base=savedView?'Tes balades gardées sur cet appareil.':
      useAll?'Sélection WOOF · toutes les zones.':'Départs à moins de 35 km de '+city.name+'.';
    for(const [id,button] of buttons) {
      button.classList.toggle('selected',id===filter);
      button.setAttribute('aria-pressed',String(id===filter));
    }
    const matches=savedView?[...saved].map(getOuting).filter(Boolean):findOutings(filter,{center:[city.lat,city.lng],all:useAll});
    const cards=element('div','','outings-cards');
    const loading=element('p','Recherche d’autres parcours…','outings-loading muted');
    loading.hidden=true;
    const more=element('button','Afficher plus de parcours','button outline');
    more.type='button';
    more.addEventListener('click',()=>{
      const index=cards.children.length;
      appendPage();
      cards.children[index]?.querySelector('button.primary')?.focus();
    });
    function updateSummary(extra='') {
      scope.textContent=base+(matches.length?' '+matches.length+(matches.length===1?' idée.':' idées.'):'')+extra;
    }
    function appendPage(limit=cards.children.length+pageSize) {
      cards.append(...matches.slice(cards.children.length,limit).map(createResult));
      more.hidden=cards.children.length>=matches.length;
    }
    results.replaceChildren();
    if(!savedView) {
      const tools=element('div','','actions outing-location');
      showAlternative(tools,'Changer de secteur',()=>{
        reopen=true;
        dialog.close();
        onChooseCity();
      });
      const center=showAlternative(tools,'Autour de moi',async()=>{
        center.disabled=true;
        try {
          const point=await onLocate();
          if(!dialog.open||request!==revision) return;
          locatedCity={name:'ta position',lat:point.lat,lng:point.lng};
          useAll=false;
          render();
          buttons.get(selected).focus();
        } catch { if(request===revision) scope.textContent='Position indisponible. Tu peux choisir un secteur.'; }
        finally { center.disabled=false; }
      });
      results.append(tools);
    }
    results.append(cards,loading,more);
    appendPage();
    updateSummary();
    if(dialog.open) reveal(cards,{distance:3});
    const pendingSaved=savedView?[...saved].filter(id=>!getOuting(id)):[];
    const searchNearby=!savedView&&!useAll&&Object.hasOwn(outingDurations,filter);
    if(searchNearby||pendingSaved.length) {
      loading.hidden=false;
      let incomplete=false;
      try {
        if(savedView) {
          const records=await Promise.allSettled(pendingSaved.map(loadSavedTrace));
          if(request!==revision||!dialog.open) return;
          matches.push(...records.flatMap(record=>record.status==='fulfilled'&&record.value?[record.value]:[]));
          incomplete=records.some(record=>record.status==='rejected');
        } else {
          const payload=await nearby(city);
          if(request!==revision||!dialog.open) return;
          matches.push(...tracedOutings(payload.routes,filter,city));
          incomplete=payload.incomplete;
        }
      } catch {
        if(request!==revision||!dialog.open) return;
        incomplete=true;
      }
      loading.hidden=true;
      const visible=cards.children.length;
      appendPage(Math.max(pageSize,visible));
      updateSummary(incomplete?' Certains tracés sont indisponibles.':'');
    }
    if(!matches.length) {
      const placeholder=element('section','','outings-empty');
      const empty=savedView?'Garde une idée de balade pour la retrouver ici.':
        filter==='dog'&&!useAll?'Aucun parcours avec règle d’accès documentée autour de '+city.name+'.':
        useAll?'Aucune sortie documentée pour ce choix.':'Aucune sortie documentée pour ce choix autour de '+city.name+'.';
      placeholder.append(element('p',empty));
      if(filter!=='discover') showAlternative(placeholder,filter==='dog'?'Voir les parcours de 30 min':'Voir les idées à découvrir',()=>{
        selected=filter==='dog'?'half':'discover';
        render();
        buttons.get(selected).focus();
      });
      results.append(placeholder);
    }
    if(!savedView&&!useAll&&!matches.length) {
      showAlternative(results,'Voir la sélection WOOF',()=>{
        useAll=true;
        selected='discover';
        render();
        buttons.get(selected).focus();
      });
    }
    if(!savedView&&useAll) showAlternative(results,'Revenir autour de '+city.name,()=>{
      useAll=false;
      render();
      buttons.get(selected).focus();
    });
  }

  document.addEventListener('click', event => {
    const button = event.target.closest('[data-outing-filter]');
    if (!button || dialog.open || !buttons.has(button.dataset.outingFilter)) return;
    selected = button.dataset.outingFilter;
    reopen=false;
    useAll = false;
    dialog.showModal();
    render();
    playCue('open');
    buttons.get(selected).focus();
  });
  dialog.querySelector('.outings-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close',()=>{if(!dialog.open) revision++;});
  function reopenOutings() {
    if(!reopen) return;
    reopen=false;
    dialog.showModal();
    render();
    buttons.get(selected).focus();
  }
  return {
    cityChanged(){
      locatedCity=undefined;
      useAll=false;
      reopenOutings();
    },
    cityPickerClosed:reopenOutings,
  };
}
