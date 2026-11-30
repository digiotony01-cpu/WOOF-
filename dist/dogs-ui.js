const colors = {
  coral: 'Corail',
  moss: 'Sauge',
  lilac: 'Lilas',
  blue: 'Océan',
  sun: 'Citron',
};

const avatars = {
  sun: {label: 'Truffe', icon: 'dog'},
  moss: {label: 'Patte', icon: 'paw-print'},
  lilac: {label: 'Étoile', icon: 'sparkles'},
};

const number = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
const day = new Intl.DateTimeFormat('fr-FR', {dateStyle: 'medium'});
const escape = value => String(value ?? '').replace(/[&<>"']/g, char =>
  ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'})[char],
);

function avatarKey(dog) {
  return Object.hasOwn(avatars, dog?.avatar) ? dog.avatar : 'sun';
}

function colorKey(dog) {
  return Object.hasOwn(colors, dog?.color) ? dog.color : avatarKey(dog);
}

function icon(name) {
  return '<img class="dog-icon" src="icons/' + name + '.svg" alt="">';
}

function birthdayAge(birth) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birth ?? '')) return '';
  const [year, month, date] = birth.split('-').map(Number);
  const now = new Date();
  const months = (now.getFullYear() - year) * 12 + now.getMonth() + 1 - month - Number(now.getDate() < date);
  if (months < 0) return '';
  const years = Math.floor(months / 12);
  if (!years) return months ? months + ' mois' : 'Moins d’un mois';
  return years + (years > 1 ? ' ans' : ' an');
}

function avatar(dog, extra = '') {
  return '<span class="dog-emblem dog-color-' + colorKey(dog) + ' ' + extra + '">' + icon(avatars[avatarKey(dog)].icon) + '</span>';
}

function activity(dog, walks) {
  const journal = walks.filter(walk => walk.dog === dog.id);
  if (!journal.length) {
    return '<section class="panel dog-activity"><h2>Activité de ' + escape(dog.name) +
      '</h2><p class="muted">Sa première sortie apparaîtra ici une fois enregistrée.</p></section>';
  }

  const meters = journal.reduce((sum, walk) => sum + (Number.isFinite(walk.meters) ? Math.max(0, walk.meters) : 0), 0);
  const last = journal.reduce((latest, walk) => Number.isFinite(walk.ended) ? Math.max(latest, walk.ended) : latest, 0);
  const distance = meters >= 1000 ? number.format(meters / 1000) + ' km' : number.format(Math.round(meters)) + ' m';

  return '<section class="panel dog-activity"><div class="dog-activity-head"><h2>Activité de ' + escape(dog.name) +
    '</h2>' + (last ? '<p class="muted">Dernière sortie le ' + escape(day.format(last)) + '</p>' : '') +
    '</div><dl class="dog-metrics"><div><dt>Sorties dans le journal</dt><dd>' + icon('footprints') +
    escape(number.format(journal.length)) + '</dd></div><div><dt>Distance cumulée</dt><dd>' + icon('route') +
    escape(distance) + '</dd></div></dl></section>';
}

export function renderDogs(profile, {selectedDogId} = {}) {
  const dogs = profile.dogs ?? [];
  const selected = dogs.find(dog => dog.id === Number(selectedDogId)) ?? dogs[0];
  const add = '<button class="button outline dog-add" data-action="add-dog">' + icon('plus') + ' Ajouter un chien</button>';
  if (!selected) {
    return '<section class="panel dog-empty">' + avatar(null) + '<h2>Votre premier compagnon</h2>' +
      '<p class="muted">Créez sa fiche pour personnaliser son avatar et retrouver ses promenades.</p>' + add + '</section>';
  }

  const id = escape(selected.id);
  const name = escape(selected.name);
  const details = [
    selected.breed,
    birthdayAge(selected.birth),
    Number.isFinite(selected.weight) && selected.weight > 0 ? number.format(selected.weight) + ' kg' : '',
  ].filter(Boolean);
  const bio = typeof selected.bio === 'string' ? selected.bio.trim() : '';

  return '<div class="dog-section">' +
    '<section class="dog-profile dog-color-' + colorKey(selected) + '" aria-label="Fiche de ' + name + '">' +
    '<div class="dog-profile-head"><span class="dog-profile-current">' + icon('circle-check') + ' Pour la prochaine promenade</span>' +
    '<button class="button dog-edit" data-action="edit-dog" data-dog-id="' + id + '">Modifier la fiche</button></div>' +
    '<div class="dog-profile-body">' + avatar(selected, 'dog-profile-avatar') +
    '<div class="dog-profile-info"><h2>' + name + '</h2>' +
    (details.length ? '<ul class="dog-details" aria-label="Informations du chien">' +
      details.map(detail => '<li>' + escape(detail) + '</li>').join('') + '</ul>' : '') +
    (bio ? '<p class="dog-bio">' + escape(bio) + '</p>' : '') +
    '</div></div><div class="dog-profile-foot"><button class="button primary" data-page="walk">' +
    icon('footprints') + ' Ouvrir la promenade</button></div></section>' +
    '<section class="panel dog-companions"><div class="dog-companions-head"><h2>Mes chiens</h2>' + add + '</div>' +
    '<div class="dog-list" role="group" aria-label="Choisir le chien pour la promenade">' +
    dogs.map(dog => {
      const current = dog.id === selected.id;
      return '<button class="dog-choice" data-action="select-dog" data-dog-id="' + escape(dog.id) +
        '" aria-pressed="' + current + '">' + avatar(dog) + '<span>' + escape(dog.name) + '</span>' +
        (current ? icon('circle-check') : '') + '</button>';
    }).join('') + '</div></section>' + activity(selected, profile.walks ?? []) + '</div>';
}

export function dogForm(dog) {
  const editing = Boolean(dog);
  const validBirth = /^\d{4}-\d{2}-\d{2}$/.test(dog?.birth ?? '') ? dog.birth : '';
  const today = new Date();
  const year = today.getFullYear();
  const latestBirth = year + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const weight = Number.isFinite(dog?.weight) ? dog.weight : '';

  return '<form class="dog-form" data-form="' + (editing ? 'dog-edit' : 'dog') + '">' +
    (editing ? '<input type="hidden" name="id" value="' + escape(dog.id) + '">' : '') +
    '<div class="dog-form-fields"><label>Prénom<input name="name" required maxlength="40" value="' +
    escape(dog?.name) + '"></label><label>Race ou croisement<input name="breed" maxlength="60" value="' +
    escape(dog?.breed) + '"></label><label>Date de naissance<input name="birth" type="date" max="' + latestBirth +
    '" value="' + validBirth + '"></label><label>Poids en kg<input name="weight" type="number" min="0.1" max="200" step="0.1" inputmode="decimal" value="' +
    escape(weight) + '"></label></div>' +
    '<fieldset class="dog-form-options"><legend>Avatar</legend><div class="dog-avatar-options">' +
    Object.entries(avatars).map(([key, entry]) =>
      '<label class="dog-avatar-option"><input type="radio" name="avatar" value="' + key + '"' +
      (key === avatarKey(dog) ? ' checked' : '') + '><span>' + icon(entry.icon) +
      escape(entry.label) + '</span></label>').join('') +
    '</div></fieldset><fieldset class="dog-form-options"><legend>Couleur de la fiche</legend><div class="dog-color-options">' +
    Object.entries(colors).map(([key, label]) =>
      '<label class="dog-color-option dog-color-' + key + '"><input type="radio" name="color" value="' + key + '"' +
      (key === colorKey(dog) ? ' checked' : '') + '><span>' + escape(label) + '</span></label>').join('') +
    '</div></fieldset><label>À propos <span class="dog-form-hint">180 caractères maximum</span>' +
    '<textarea name="bio" maxlength="180" rows="2" placeholder="Ce qui le rend unique…">' + escape(dog?.bio) + '</textarea></label>' +
    '<p class="form-error" role="alert"></p><button class="button primary dog-save" type="submit">' +
    (editing ? 'Sauvegarder les modifications' : 'Créer la fiche') + '</button></form>';
}
