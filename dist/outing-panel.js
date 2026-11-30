import {findOutings, getOuting, outingFilters} from './outings.js?v=16';

import {playCue,reveal} from './feedback.js?v=16';

const savedKey = 'woof-saved-outings';
const filtersWithSaved = {...outingFilters,saved:{label:'À faire',description:'Tes idées de balade gardées sur cet appareil.'}};

function readSavedOutings() {
  try {
    const ids = JSON.parse(localStorage.getItem(savedKey));
    return new Set(Array.isArray(ids) ? ids.filter(getOuting) : []);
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

export function mountOutingPanel({getCity, onShow, onChooseCity}) {
  const panel = document.querySelector('#outing-panel');
  const dialog = document.querySelector('#outings-dialog');
  const filters = dialog.querySelector('.outings-dialog-filters');
  const scope = dialog.querySelector('.outings-scope');
  const results = dialog.querySelector('.outings-results');
  let selected = 'short';
  let useAll = false;
  const saved = readSavedOutings();

  const buttons = new Map(Object.entries(filtersWithSaved).map(([id, filter]) => {
    const button = element('button', filter.label, 'chip');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (selected === id) return;
      selected = id;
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
  }

  function createResult(outing) {
    const card = element('article', '', 'outings-result');
    const title = element('h3', outing.name);
    const meta = [outing.city, outing.duration?.label, outing.distanceKm ?
      new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 }).format(outing.distanceKm) + ' km' : ''];
    card.append(title, element('p', meta.filter(Boolean).join(' · '), 'outings-meta'));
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
    const show = element('button', 'Voir le départ', 'button primary');
    show.type = 'button';
    show.setAttribute('aria-label', 'Voir le départ : ' + outing.name);
    show.addEventListener('click', () => {
      dialog.close();
      onShow(outing);
    });
    const source = element('a', 'Consulter la source', 'button outline');
    source.href = outing.source.url;
    source.target = '_blank';
    source.rel = 'noopener noreferrer';
    source.setAttribute('aria-label', 'Consulter la source : ' + outing.name);
    const keep = element('button','Garder pour plus tard','button outline outing-save');
    keep.type = 'button';
    keep.setAttribute('aria-label','Garder pour plus tard : '+outing.name);
    keep.setAttribute('aria-pressed',String(saved.has(outing.id)));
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
      keep.setAttribute('aria-pressed',String(saved.has(outing.id)));
      playCue(saved.has(outing.id)?'saved':'select');
      if (selected === 'saved') {
        render();
        buttons.get('saved').focus();
      }
    });
    actions.append(show, source, keep);
    card.append(actions);
    const date = new Intl.DateTimeFormat('fr-FR',{dateStyle:'short',timeZone:'UTC'}).format(new Date(outing.source.checkedOn));
    card.append(element('small', outing.source.name + ' · source consultée le ' + date, 'outings-source'));
    return card;
  }

  function render() {
    const city = getCity();
    const origin = {center: [city.lat, city.lng]};
    for (const [id, button] of buttons) {
      button.classList.toggle('selected', id === selected);
      button.setAttribute('aria-pressed', String(id === selected));
    }
    const savedView = selected === 'saved';
    const matches = savedView ? [...saved].map(getOuting) : findOutings(selected,{...origin,all:useAll});
    results.replaceChildren();
    scope.textContent = savedView?'':useAll?'Toutes les zones couvertes par la sélection WOOF.':'Autour de '+city.name+'.';
    const description = filtersWithSaved[selected].description;
    if (description) scope.textContent = [scope.textContent,description].filter(Boolean).join(' ');
    if (matches.length) {
      results.append(...matches.map(createResult));
    } else {
      const placeholder = element('section', '', 'outings-empty');
      const empty = savedView ? 'Garde une idée de balade pour la retrouver ici.' :
        useAll ? 'Aucune sortie documentée pour ce choix.' : 'Aucune sortie documentée pour ce choix autour de ' + city.name + '.';
      placeholder.append(element('p',empty));
      if (selected !== 'discover') showAlternative(placeholder, 'Voir les idées à découvrir', () => {
        selected = 'discover';
        render();
        buttons.get(selected).focus();
      });
      results.append(placeholder);
    }
    if (!savedView && !useAll && !matches.length) {
      showAlternative(results, 'Choisir une autre ville', () => {
        dialog.close();
        onChooseCity();
      });
      showAlternative(results, 'Voir toutes les zones couvertes', () => {
        useAll = true;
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

  panel.addEventListener('click', event => {
    const button = event.target.closest('[data-outing-filter]');
    if (!button) return;
    selected = button.dataset.outingFilter;
    useAll = false;
    render();
    dialog.showModal();
    playCue('open');
    buttons.get(selected).focus();
  });
  dialog.querySelector('.outings-close').addEventListener('click', () => dialog.close());
}
