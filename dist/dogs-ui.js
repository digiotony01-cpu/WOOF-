import {cleanDogCosmetics,dogCosmetics} from './dog-cosmetics.js?v=60';
import {breedInfo,breedNames,cleanFriend,traits} from './dog-friends.js?v=59';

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

export function publicDog(dog) {
  return cleanFriend({...dog,id:dog.socialId,age:birthdayAge(dog.birth)});
}

function temperament(dog) {
  const rows=Object.entries(traits).flatMap(([key,{label,options}])=>{
    return Object.hasOwn(options,dog[key])?[[label,options[dog[key]]]]:[];
  });
  if(dog.meeting) rows.push(['Conseils pour l’approcher',dog.meeting]);
  return rows.length?'<dl class="dog-traits">'+rows.map(([label,value])=>
    '<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('')+'</dl>':'';
}

function breedPanel(breed) {
  const info=breedInfo(breed);
  if(!info) return '';
  return '<section class="panel dog-breed"><h3>Comprendre le '+escape(info.label)+'</h3><p>'+escape(info.origin)+'</p>'+
    '<dl class="dog-traits"><div><dt>Besoins à adapter</dt><dd>'+escape(info.needs)+'</dd></div>'+
    '<div><dt>Particularités</dt><dd>'+escape(info.notes)+'</dd></div></dl>'+
    '<p class="muted">Le tempérament et les besoins varient selon le chien.</p>'+
    '<a href="'+info.source+'" target="_blank" rel="noopener noreferrer">Standard de la race · FCI</a></section>';
}

function decoration(dog) {
  const selected=cleanDogCosmetics(dog.cosmetics);
  const title=dogCosmetics.title.items.find(item=>item.id===selected?.title);
  return {
    themes:(selected?.frame?' data-dog-frame="'+selected.frame+'"':'')+
      (selected?.background?' data-dog-background="'+selected.background+'"':''),
    title:title?'<p class="dog-unlocked-title" data-dog-title="'+title.id+'">'+escape(title.label)+'</p>':'',
  };
}

export function dogShopPreview(dog,item) {
  const subject={...dog,cosmetics:{...dog?.cosmetics,[item.kind]:item.id}};
  const flair=decoration(subject);
  return '<div class="dog-profile dog-shop-preview dog-color-'+colorKey(subject)+'"'+flair.themes+'>'+
    '<div class="dog-profile-body">'+avatar(subject,'dog-profile-avatar')+
    '<div class="dog-profile-info"><h3>'+escape(subject.name??'Ton chien')+'</h3>'+flair.title+'</div></div></div>';
}

export function friendCard(dog) {
  const details=[dog.breed,dog.age?'Âge au partage · '+dog.age:'',dog.weight?number.format(dog.weight)+' kg':''].filter(Boolean);
  const flair=decoration(dog);
  return '<div class="friend-profile"'+flair.themes+'><h3>'+escape(dog.name)+'</h3>'+flair.title+
    (details.length?'<p>'+details.map(escape).join(' · ')+'</p>':'')+temperament(dog)+breedPanel(dog.breed)+'</div>';
}

export function renderFriends(profile, incoming) {
  const dogs=profile?.dogs??[], friends=profile?.friends??[];
  const field='<form class="friend-import" data-form="friend-link"><label>Lien d’une fiche WOOF<input name="url" type="url" required maxlength="4200"></label>'+
    '<button class="button outline" type="submit">Ouvrir la fiche</button><p class="form-error" role="alert"></p></form>';
  const invite=incoming?'<section class="panel friend-incoming"><h2>Fiche reçue</h2>'+friendCard(incoming)+
    (dogs.length?'<label>Ajouter aux amis de <select id="friend-dog">'+dogs.map(dog=>'<option value="'+dog.id+'">'+escape(dog.name)+'</option>').join('')+'</select></label>'+
      '<button class="button primary" data-action="add-friend">Ajouter à mes amis</button>':
      '<button class="button primary" data-action="add-local-dog">Ajouter mon chien</button>')+'</section>':'';
  return invite+'<section class="panel friend-directory"><div class="friend-head"><div><h2>Les amis de ton chien</h2>'+
    '<p class="muted">Garde les fiches des chiens rencontrés en balade. Ce carnet reste dans ce navigateur.</p></div>'+
    '<button class="button outline" data-page="dogs">Ma fiche chien</button></div>'+field+
    (friends.length?'<div class="friend-list">'+friends.map(({dogId,friend,note})=>{
      const owner=dogs.find(dog=>dog.id===dogId);
      if(!owner) return '';
      return '<article class="friend-row"><div><h3>'+escape(friend.name)+'</h3><p class="muted">Ami de '+escape(owner.name)+
        (friend.breed?' · '+escape(friend.breed):'')+'</p>'+(note?'<p>'+escape(note)+'</p>':'')+'</div><div class="actions">'+
        '<button class="button outline" data-action="view-friend" data-id="'+escape(friend.id)+'" data-dog-id="'+dogId+'">Voir la fiche</button></div></article>';
    }).join('')+'</div>':'<p class="muted">Une fiche partagée peut être ajoutée ici après une rencontre.</p>')+'</section>';
}

function avatar(dog, extra = '') {
  return '<span class="dog-emblem dog-color-' + colorKey(dog) + ' ' + extra + '">' + icon(avatars[avatarKey(dog)].icon) + '</span>';
}

function activity(dog, walks) {
  const journal = walks.filter(walk => (walk.dogIds??[walk.dog]).includes(dog.id));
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

export function renderDogs(profile, {selectedDogId,social=false} = {}) {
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
  const flair=decoration(selected);
  const bio = typeof selected.bio === 'string' ? selected.bio.trim() : '';

  return '<div class="dog-section">' +
    '<section class="dog-profile dog-color-' + colorKey(selected) + '"'+flair.themes+' aria-label="Fiche de ' + name + '">' +
    '<div class="dog-profile-head"><span class="dog-profile-current">' + icon('circle-check') + ' Pour la prochaine promenade</span>' +
    '<button class="button dog-edit" data-action="edit-dog" data-dog-id="' + id + '">Modifier la fiche</button></div>' +
    '<div class="dog-profile-body">' + avatar(selected, 'dog-profile-avatar') +
    '<div class="dog-profile-info"><h2>' + name + '</h2>' + flair.title +
    (details.length ? '<ul class="dog-details" aria-label="Informations du chien">' +
      details.map(detail => '<li>' + escape(detail) + '</li>').join('') + '</ul>' : '') +
    (bio ? '<p class="dog-bio">' + escape(bio) + '</p>' : '') +
    '</div></div>'+temperament(selected)+'<div class="dog-profile-foot"><button class="button primary" data-page="walk">' +
    icon('footprints') + ' Ouvrir la promenade</button>'+(social?'<button class="button outline" data-action="dog-cosmetics" data-dog-id="'+id+'">Personnaliser</button><button class="button outline" data-action="share-dog" data-dog-id="'+id+'">Partager sa fiche</button>':'')+'</div></section>' +
    breedPanel(selected.breed)+
    '<section class="panel dog-companions"><div class="dog-companions-head"><h2>Mes chiens</h2>' + add + '</div>' +
    '<div class="dog-list" role="group" aria-label="Choisir le chien pour la promenade">' +
    dogs.map(dog => {
      const current = dog.id === selected.id;
      return '<button class="dog-choice" data-action="select-dog" data-dog-id="' + escape(dog.id) +
        '" aria-pressed="' + current + '">' + avatar(dog) + '<span>' + escape(dog.name) + '</span>' +
        (current ? icon('circle-check') : '') + '</button>';
    }).join('') + '</div></section>' + activity(selected, profile.walks ?? []) + '</div>';
}

export function dogForm(dog,{social=false}={}) {
  const editing = Boolean(dog);
  const validBirth = /^\d{4}-\d{2}-\d{2}$/.test(dog?.birth ?? '') ? dog.birth : '';
  const today = new Date();
  const year = today.getFullYear();
  const latestBirth = year + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const weight = Number.isFinite(dog?.weight) ? dog.weight : '';

  return '<form class="dog-form" data-form="' + (editing ? 'dog-edit' : 'dog') + '">' +
    (editing ? '<input type="hidden" name="id" value="' + escape(dog.id) + '">' : '') +
    '<div class="dog-form-fields"><label>Prénom<input name="name" required maxlength="40" value="' +
    escape(dog?.name) + '"></label><label>Race ou croisement<input name="breed" list="dog-breed-names" maxlength="60" value="' +
    escape(dog?.breed) + '"></label><label>Date de naissance<input name="birth" type="date" max="' + latestBirth +
    '" value="' + validBirth + '"></label><label>Poids en kg<input name="weight" type="number" min="0.1" max="200" step="0.1" inputmode="decimal" value="' +
    escape(weight) + '"></label></div><datalist id="dog-breed-names">'+breedNames.map(name=>'<option value="'+escape(name)+'"></option>').join('')+'</datalist>' +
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
    (social?'<fieldset class="dog-form-options"><legend>Faire connaissance</legend><div class="dog-form-fields">'+
      Object.entries(traits).map(([field,{label,options}])=>'<label>'+label+'<select name="'+field+'"><option value="">Non renseigné</option>'+
        Object.entries(options).map(([key,value])=>'<option value="'+key+'"'+(dog?.[field]===key?' selected':'')+'>'+value+'</option>').join('')+'</select></label>').join('')+
      '</div><label>Conseils pour l’approcher<textarea name="meeting" maxlength="240" rows="3" placeholder="Ex. Le laisser venir de lui-même, sans se pencher.">'+escape(dog?.meeting)+'</textarea></label></fieldset>':'')+
    '<p class="form-error" role="alert"></p><button class="button primary dog-save" type="submit">' +
    (editing ? 'Sauvegarder les modifications' : 'Créer la fiche') + '</button></form>';
}
