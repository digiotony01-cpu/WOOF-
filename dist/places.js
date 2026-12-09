const geoEndpoint = 'https://geo.api.gouv.fr/communes';
const resultLimit = 12;

function trace(waypoints) {
  const points = [waypoints[0]];
  for (let index = 1; index < waypoints.length; index += 1) {
    const [fromLat, fromLng] = waypoints[index - 1];
    const [toLat, toLng] = waypoints[index];
    const north = (toLat - fromLat) * 111_195;
    const east = (toLng - fromLng) * 111_195 * Math.cos(fromLat * Math.PI / 180);
    const steps = Math.max(1, Math.ceil(Math.hypot(north, east) / 32));
    for (let step = 1; step <= steps; step += 1) {
      const fraction = step / steps;
      points.push([fromLat + (toLat - fromLat) * fraction, fromLng + (toLng - fromLng) * fraction]);
    }
  }
  return points;
}

function preset(id, name, label, lat, lng, postcodes, waypoints) {
  return {id, name, label, lat, lng, zoom: 14, postcodes, samplePath: waypoints ? trace(waypoints) : undefined};
}

// The demonstration traces are illustrations, not navigable routes or permission to enter a site.
export const cityPresets = [
  preset('geneve', 'Genève', 'Suisse', 46.2056, 6.1508, [], [
    [46.21625, 6.1534], [46.21679, 6.15435], [46.21755, 6.15495], [46.21847, 6.15632],
  ]),
  preset('75056', 'Paris', 'Île-de-France · 75', 48.859, 2.341, ['75000', '75001'], [
    [48.86336, 2.32618], [48.86313, 2.32756], [48.86258, 2.32924], [48.86192, 2.33087], [48.86152, 2.33203],
  ]),
  preset('69123', 'Lyon', 'Rhône · 69', 45.7639, 4.8358, ['69000', '69002'], [
    [45.77652, 4.85447], [45.77551, 4.85492], [45.77442, 4.85496], [45.77337, 4.85433],
  ]),
  preset('13055', 'Marseille', 'Bouches-du-Rhône · 13', 43.2949, 5.3753, ['13000', '13001'], [
    [43.26059, 5.38372], [43.26042, 5.38237], [43.26013, 5.38146], [43.25948, 5.38129], [43.25928, 5.38220],
  ]),
  preset('33063', 'Bordeaux', 'Gironde · 33', 44.8447, -0.5704, ['33000'], [
    [44.84104, -0.56837], [44.84219, -0.56752], [44.84326, -0.56655], [44.84426, -0.56555],
  ]),
  preset('44109', 'Nantes', 'Loire-Atlantique · 44', 47.2133, -1.5531, ['44000'], [
    [47.21797, -1.54447], [47.21869, -1.54359], [47.21935, -1.54198], [47.22006, -1.54103],
  ]),
  preset('59350', 'Lille', 'Nord · 59', 50.6331, 3.0586, ['59000'], [
    [50.63682, 3.04436], [50.63782, 3.04367], [50.63888, 3.04298], [50.63963, 3.04255],
  ]),
  preset('67482', 'Strasbourg', 'Bas-Rhin · 67', 48.5844, 7.7534, ['67000'], [
    [48.59328, 7.77337], [48.59267, 7.77394], [48.59215, 7.77509], [48.59172, 7.77645],
  ]),
  preset('31555', 'Toulouse', 'Haute-Garonne · 31', 43.6022, 1.4418, ['31000']),
  preset('06088', 'Nice', 'Alpes-Maritimes · 06', 43.6987, 7.2697, ['06000']),
  preset('35238', 'Rennes', 'Ille-et-Vilaine · 35', 48.1107, -1.6792, ['35000']),
  preset('34172', 'Montpellier', 'Hérault · 34', 43.6084, 3.8778, ['34000']),
  preset('21231', 'Dijon', 'Côte-d’Or · 21', 47.3203, 5.0412, ['21000']),
  preset('74010', 'Annecy', 'Haute-Savoie · 74', 45.8991, 6.1308, ['74000']),
  preset('63113', 'Clermont-Ferrand', 'Puy-de-Dôme · 63', 45.7772, 3.0870, ['63000']),
  preset('38185', 'Grenoble', 'Isère · 38', 45.1885, 5.7245, ['38000']),
  preset('29019', 'Brest', 'Finistère · 29', 48.3890, -4.4869, ['29200']),
  preset('2A004', 'Ajaccio', 'Corse-du-Sud · 2A', 41.9192, 8.7386, ['20000']),
  preset('97411', 'Saint-Denis', 'La Réunion · 974', -20.8785, 55.4481, ['97400']),
];

// Approximate landmark centers, checked against Wikimedia GeoData entries in November 2026.
// These are map references. They carry no indication of access, opening hours or dog permission.
export const cityLandmarks = {
  geneve: [
    [46.21855, 6.15073, 'Parc Mon Repos'],
    [46.20732, 6.16774, 'Parc La Grange'],
    [46.20739, 6.15590, 'Jet d’eau'],
    [46.20000, 6.14500, 'Parc des Bastions'],
  ],
  '75056': [
    [48.86361, 2.32667, 'Jardin des Tuileries'],
    [48.84694, 2.33694, 'Jardin du Luxembourg'],
    [48.88111, 2.38306, 'Parc des Buttes-Chaumont'],
  ],
  '69123': [
    [45.78060, 4.85417, 'Parc de la Tête d’Or'],
    [45.77610, 4.81489, 'Parc de la Cerisaie'],
    [45.75784, 4.83218, 'Place Bellecour'],
  ],
  '13055': [
    [43.26039, 5.38225, 'Parc Borély'],
    [43.30430, 5.39450, 'Palais Longchamp'],
    [43.28056, 5.39472, 'Parc du 26e Centenaire'],
  ],
  '33063': [
    [44.84895, -0.57801, 'Jardin public'],
    [44.85287, -0.60238, 'Parc bordelais'],
    [44.84170, -0.56910, 'Miroir d’eau'],
  ],
  '44109': [
    [47.21944, -1.54278, 'Jardin des plantes'],
    [47.22580, -1.55444, 'Île de Versailles'],
    [47.22377, -1.58233, 'Parc de Procé'],
  ],
  '59350': [
    [50.64111, 3.04444, 'Citadelle de Lille'],
    [50.62788, 3.06859, 'Parc Jean-Baptiste-Lebas'],
    [50.63524, 3.05783, 'Square Foch'],
  ],
  '67482': [
    [48.59188, 7.77600, 'Parc de l’Orangerie'],
    [48.57556, 7.77472, 'Parc de la Citadelle'],
    [48.60950, 7.80000, 'Parc de Pourtalès'],
  ],
};

const presetById = new Map(cityPresets.map(city => [city.id, city]));
const normalized = value => value.toLocaleLowerCase('fr-FR').normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\d]+/gu, ' ').trim();

function searchKind(query) {
  if (/^[0-9]{5}$/.test(query)) return 'postal';
  if (/^\d{5}\s+[\p{L}\p{M}\p{Pd}’' .()]{2,56}$/u.test(query)) return 'combined';
  if (/^[\p{L}\p{M}\p{Pd}’' .()]{2,64}$/u.test(query) && normalized(query).replaceAll(' ', '').length >= 2) return 'name';
  return null;
}

function cityFromApi(item) {
  const coordinates = item?.centre?.coordinates;
  if (!item || typeof item.nom !== 'string' || typeof item.code !== 'string' ||
      !Array.isArray(coordinates) || coordinates.length < 2) return null;
  const [lng, lat] = coordinates;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  const presetCity = presetById.get(item.code);
  if (presetCity) return presetCity;
  return {
    id: item.code,
    name: item.nom,
    label: item.codeDepartement ? 'France · ' + item.codeDepartement : 'France',
    lat,
    lng,
    zoom: 14,
  };
}

export async function findCities(query, {signal, onUnavailable} = {}) {
  const combined=query.trim().match(/^(\d{5})\s+(.+)$/);
  if(combined) {
    const matches=await findCities(combined[1],{signal,onUnavailable});
    return matches.filter(city=>normalized(city.name).includes(normalized(combined[2])));
  }
  const term = query.trim().replace(/\s+/g, ' ');
  const kind = searchKind(term);
  if (!term) return cityPresets.slice(0, resultLimit);
  if (!kind) return [];
  signal?.throwIfAborted();
  const wanted = normalized(term);
  const matches = cityPresets.filter(city => kind === 'postal' ? city.postcodes.includes(term) : normalized(city.name).includes(wanted));
  const exactMatch = city => normalized(city.name) === wanted;
  const params = new URLSearchParams({
    [kind === 'postal' ? 'codePostal' : 'nom']: term,
    fields: 'nom,code,codeDepartement,centre',
    limit: String(resultLimit),
  });
  if (kind === 'name') params.set('boost', 'population');

  let remote = [];
  try {
    const deadline = AbortSignal.timeout(5000);
    const response = await fetch(geoEndpoint + '?' + params, {
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!response.ok) throw new Error('Recherche de communes indisponible.');
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Réponse du service de communes invalide.');
    remote = data.slice(0, resultLimit).map(cityFromApi).filter(Boolean);
  } catch (error) {
    if (signal?.aborted) throw error;
    onUnavailable?.();
  }
  const cities = [...new Map([...matches, ...remote].map(city => [city.id, city])).values()];
  if (kind === 'name') cities.sort((a, b) => Number(exactMatch(b)) - Number(exactMatch(a)));
  return cities.slice(0, resultLimit);
}

export function mountCitySearch(dialog, {onSelect}) {
  if (!dialog || typeof onSelect !== 'function') throw new TypeError('Dialogue ou fonction de sélection manquante.');
  dialog.classList.add('city-search');
  const prefix = dialog.id || 'city-search';
  const titleId = prefix + '-title';
  const inputId = prefix + '-query';
  const sourceId = prefix + '-source';
  dialog.setAttribute('aria-labelledby', titleId);
  dialog.innerHTML = `
    <div class="dialog-head city-search-head">
      <h2 id="${titleId}">Explorer une ville</h2>
      <button class="icon-button city-search-close" type="button" aria-label="Fermer la recherche">×</button>
    </div>
    <form class="city-search-form" role="search">
      <label class="city-search-label" for="${inputId}">Commune ou code postal</label>
      <div class="city-search-fields">
        <input id="${inputId}" type="search" placeholder="Ex. Rennes ou 35000" maxlength="64" autocomplete="off" aria-describedby="${sourceId}" autofocus>
        <button class="button primary" type="submit">Rechercher</button>
      </div>
      <p class="city-search-source" id="${sourceId}">La recherche en ligne transmet ce nom ou code postal à l’API Géo.</p>
    </form>
    <p class="city-search-feedback" role="status"></p>
    <ul class="city-search-list" aria-label="Communes"></ul>`;

  const form = dialog.querySelector('form');
  const input = form.querySelector('input');
  const list = dialog.querySelector('ul');
  const feedback = dialog.querySelector('[role="status"]');
  let request;
  let scheduled;

  function render(cities, message) {
    const fragment = document.createDocumentFragment();
    for (const city of cities) {
      const item = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'city-search-result';
      const name = document.createElement('strong');
      name.className = 'city-search-result-name';
      name.textContent = city.name;
      const meta = document.createElement('span');
      meta.className = 'city-search-result-meta';
      meta.textContent = city.label;
      button.append(name, meta);
      button.addEventListener('click', () => {
        dialog.close();
        onSelect(city);
      });
      item.append(button);
      fragment.append(item);
    }
    list.replaceChildren(fragment);
    feedback.textContent = message;
  }

  async function search() {
    const query = input.value.trim();
    const kind = searchKind(query);
    if (!query) {
      render(cityPresets.slice(0, resultLimit), 'Villes proposées');
      return;
    }
    if (!kind) {
      render([], 'Saisissez un nom de commune ou un code postal à cinq chiffres.');
      return;
    }
    feedback.textContent = 'Recherche en cours…';
    const controller = new AbortController();
    request = controller;
    let unavailable = false;
    try {
      const results = await findCities(query, {
        signal: controller.signal,
        onUnavailable: () => { unavailable = true; },
      });
      if (controller.signal.aborted) return;
      const count = results.length;
      let message = count === 0 ? 'Aucune commune trouvée.' : count === 1 ? '1 commune' : count + ' communes';
      if (unavailable) message = count ? 'Recherche en ligne indisponible. Villes enregistrées.' : 'Recherche en ligne indisponible. Effacez le champ pour voir les villes enregistrées.';
      render(results, message);
    } catch (error) {
      if (!controller.signal.aborted) render([], 'Recherche indisponible.');
    } finally {
      if (request === controller) request = null;
    }
  }

  function cancelPending() {
    clearTimeout(scheduled);
    request?.abort();
    request = null;
  }

  input.addEventListener('input', event => {
    cancelPending();
    if (event.isComposing) return;
    if (!input.value.trim()) search();
    else scheduled = setTimeout(search, 380);
  });
  input.addEventListener('compositionend', () => {
    cancelPending();
    scheduled = setTimeout(search, 380);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    cancelPending();
    search();
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const target = event.target;
    if (target !== input && !list.contains(target)) return;
    const choices = [...list.querySelectorAll('button')];
    if (!choices.length) return;
    event.preventDefault();
    const index = choices.indexOf(target);
    if (target === input && event.key === 'ArrowUp') choices.at(-1).focus();
    else choices[index + (event.key === 'ArrowDown' ? 1 : -1)]?.focus();
    if (index === 0 && event.key === 'ArrowUp') input.focus();
  });
  dialog.querySelector('.city-search-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', cancelPending);

  return {
    open() {
      if (dialog.open) return;
      input.value = '';
      render(cityPresets.slice(0, resultLimit), 'Villes proposées');
      dialog.showModal();
      input.focus();
    },
  };
}
