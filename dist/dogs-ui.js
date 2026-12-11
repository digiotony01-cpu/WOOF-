import {cleanDogCosmetics,dogCosmetics} from './dog-cosmetics.js?v=74';
import {breedInfo,breedNames,cleanFriend,friendPortraitSrc,traits} from './dog-friends.js?v=74';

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
  const picture=friendPortraitSrc(dog);
  return '<div class="friend-profile"'+flair.themes+'>'+(picture?'<img class="friend-card-portrait" src="'+picture+'" alt="Portrait de '+escape(dog.name)+'">':'')+
    '<h3>'+escape(dog.name)+'</h3>'+flair.title+
    (details.length?'<p>'+details.map(escape).join(' · ')+'</p>':'')+temperament(dog)+breedPanel(dog.breed)+'</div>';
}

export function renderFriends(profile,{view,incoming,friends=[],requests='',dogCards=''}={}) {
  const dogs=profile?.dogs??[];
  const back='<button class="button outline adventure-back" type="button" data-action="friends-back">← Retour à Amis</button>';
  if(view==='buddies') return back+'<section class="panel friend-directory"><h2>Les copains</h2>'+
    (friends.length?'<div class="friend-list">'+friends.map(({dogId,friend,note,walking})=>{
      const owner=dogs.find(dog=>dog.id===dogId);
      if(!owner) return '';
      return '<button class="friend-row friend-card-link" type="button" data-action="view-friend" data-id="'+escape(friend.id)+
        '" data-dog-id="'+dogId+'">'+avatar(friend)+'<span><strong>'+escape(friend.name)+'</strong><small>Copain de '+
        escape(owner.name)+(friend.breed?' · '+escape(friend.breed):'')+'</small>'+
        (walking?'<small class="friend-walking">En balade</small>':'')+(note?'<small>'+escape(note)+'</small>':'')+'</span><b aria-hidden="true">›</b></button>';
    }).join('')+'</div>':'<p class="muted">Les chiens que tu ajoutes apparaissent ici.</p>')+'</section>';
  const invite=incoming?'<section class="panel friend-incoming"><h2>Fiche reçue</h2>'+friendCard(incoming)+
    (dogs.length?'<label>Ajouter aux copains de <select id="friend-dog">'+dogs.map(dog=>'<option value="'+dog.id+'">'+escape(dog.name)+'</option>').join('')+'</select></label>'+
      '<button class="button primary" data-action="add-friend">Envoyer une demande d’ami</button>':
      '<button class="button primary" data-action="add-local-dog">Ajouter mon chien</button>')+'</section>':'';
  return back+invite+'<section class="panel friend-directory"><h2>Mes fiches WOOF</h2>'+
    (dogs.length?'<div class="friend-own-profiles">'+dogCards+'</div>':
      '<button class="button primary" data-action="add-local-dog">Ajouter mon chien</button>')+
    '</section><section class="panel friend-directory"><h2>Ajouter un copain</h2>'+
    '<form class="friend-import" data-form="friend-link"><label>Lien d’une fiche WOOF<input name="url" type="url" required maxlength="6800"></label>'+
    '<button class="button primary" type="submit">Ouvrir la fiche</button><p class="form-error" role="alert"></p></form></section>'+
    '<div class="friend-requests">'+requests+'</div>';
}

export function compareDogCards(own,friend) {
  const rows=[
    ['Race',own.breed,friend.breed],
    ['Âge',own.age,friend.age],
    ['Poids',own.weight?number.format(own.weight)+' kg':'',friend.weight?number.format(friend.weight)+' kg':''],
    ...Object.entries(traits).map(([field,{label,options}])=>[label,options[own[field]],options[friend[field]]]),
  ].filter(([,left,right])=>left||right);
  return '<table class="friend-compare"><thead><tr><th scope="col">Fiche</th><th scope="col">'+escape(own.name)+
    '</th><th scope="col">'+escape(friend.name)+'</th></tr></thead><tbody>'+
    (rows.length?rows.map(([label,left,right])=>'<tr><th scope="row">'+escape(label)+'</th><td>'+escape(left||'—')+
    '</td><td>'+escape(right||'—')+'</td></tr>').join(''):'<tr><td colspan="3">Il n’y a pas encore de détail renseigné à comparer.</td></tr>')+
    '</tbody></table>';
}

function avatar(dog, extra = '') {
  return '<span class="dog-emblem dog-color-' + colorKey(dog) + ' ' + extra + '">' + icon('woof-nose') + '</span>';
}

export function renderDogCard(selected,{social=false,territoryArea=0}={}) {
  const id = escape(selected.id);
  const name = escape(selected.name);
  const details = [
    selected.breed,
    birthdayAge(selected.birth),
    Number.isFinite(selected.weight) && selected.weight > 0 ? number.format(selected.weight) + ' kg' : '',
  ].filter(Boolean);
  const flair=decoration(selected);
  const bio = typeof selected.bio === 'string' ? selected.bio.trim() : '';

  return '<section class="dog-profile dog-color-' + colorKey(selected) + '"'+flair.themes+' data-own-dog="'+id+'" aria-label="Fiche de ' + name + '">' +
    '<div class="dog-profile-head"><div class="dog-profile-tools">'+
    '<button class="icon-button" data-action="edit-dog" data-dog-id="'+id+'" aria-label="Modifier la fiche" title="Modifier la fiche">'+icon('pencil')+'</button>'+
    (social?'<button class="icon-button" data-action="dog-cosmetics" data-dog-id="'+id+'" aria-label="Personnaliser" title="Personnaliser">'+icon('brush')+'</button>'+
    '<button class="icon-button" data-action="dog-photos" data-dog-id="'+id+'" aria-label="Photos de '+name+'" title="Photos">'+icon('camera')+'</button>'+
    '<button class="icon-button" data-action="share-dog" data-dog-id="'+id+'" aria-label="Partager sa fiche" title="Partager sa fiche">'+icon('share')+'</button>':'')+'</div></div>'+
    '<div class="dog-profile-body">'+(social?'<button class="dog-portrait-trigger" data-action="dog-portrait" data-dog-id="'+id+
      '" aria-label="Changer la photo de '+name+'">'+avatar(selected,'dog-profile-avatar')+'</button>':avatar(selected,'dog-profile-avatar'))+
    '<div class="dog-profile-info"><h2>' + name + '</h2>' + flair.title +
    (details.length ? '<ul class="dog-details" aria-label="Informations du chien">' +
      details.map(detail => '<li>' + escape(detail) + '</li>').join('') + '</ul>' : '') +
    (bio ? '<p class="dog-bio">' + escape(bio) + '</p>' : '') +
    '<p class="dog-territory-area">Étendue du territoire <strong>'+number.format(territoryArea)+' m²</strong></p>'+
    '</div></div>'+temperament(selected)+'</section>';
}

export function renderDogs(profile, {selectedDogId,social=false,territoryArea=0} = {}) {
  const dogs = profile.dogs ?? [];
  const selected = dogs.find(dog => dog.id === Number(selectedDogId)) ?? dogs[0];
  const add = '<button class="button outline dog-add" data-action="add-dog">' + icon('plus') + ' Ajouter un chien</button>';
  if (!selected) {
    return '<section class="panel dog-empty">' + avatar(null) + '<h2>Votre premier compagnon</h2>' +
      '<p class="muted">Créez sa fiche pour personnaliser son avatar et retrouver ses promenades.</p>' + add + '</section>';
  }

  return '<div class="dog-section">'+renderDogCard(selected,{social,territoryArea})+
    breedPanel(selected.breed)+
    '<section class="panel dog-companions"><div class="dog-companions-head"><h2>Mes chiens</h2>' + add + '</div>' +
    '<div class="dog-list" role="group" aria-label="Choisir le chien pour la promenade">' +
    dogs.map(dog => {
      const current = dog.id === selected.id;
      return '<button class="dog-choice" data-action="select-dog" data-dog-id="' + escape(dog.id) +
        '" aria-pressed="' + current + '">' + avatar(dog) + '<span>' + escape(dog.name) + '</span>' +
        (current ? icon('circle-check') : '') + '</button>';
    }).join('') + '</div></section>' + '</div>';
}

export function dogForm(dog,{social=false,quick=false}={}) {
  const editing = Boolean(dog);
  const validBirth = /^\d{4}-\d{2}-\d{2}$/.test(dog?.birth ?? '') ? dog.birth : '';
  const today = new Date();
  const year = today.getFullYear();
  const latestBirth = year + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
  const weight = Number.isFinite(dog?.weight) ? dog.weight : '';

  const name='<label>Prénom<input name="name" required maxlength="40"'+(quick?' autofocus':'')+' value="'+
    escape(dog?.name)+'"></label>';
  const details='<div class="dog-form-fields">'+(quick?'':name)+
    '<label>Race ou croisement<input name="breed" list="dog-breed-names" maxlength="60" value="' +
    escape(dog?.breed) + '"></label><label>Date de naissance<input name="birth" type="date" max="' + latestBirth +
    '" value="' + validBirth + '"></label><label>Poids en kg<input name="weight" type="number" min="0.1" max="200" step="0.1" inputmode="decimal" value="' +
    escape(weight) + '"></label></div><datalist id="dog-breed-names">'+breedNames.map(name=>'<option value="'+escape(name)+'"></option>').join('')+'</datalist>' +
    '<label>À propos <span class="dog-form-hint">180 caractères maximum</span>' +
    '<textarea name="bio" maxlength="180" rows="2" placeholder="Ce qui le rend unique…">' + escape(dog?.bio) + '</textarea></label>' +
    (social?'<fieldset class="dog-form-options"><legend>Faire connaissance</legend><div class="dog-form-fields">'+
      Object.entries(traits).map(([field,{label,options}])=>'<label>'+label+'<select name="'+field+'"><option value="">Non renseigné</option>'+
        Object.entries(options).map(([key,value])=>'<option value="'+key+'"'+(dog?.[field]===key?' selected':'')+'>'+value+'</option>').join('')+'</select></label>').join('')+
      '</div><label>Conseils pour l’approcher<textarea name="meeting" maxlength="240" rows="3" placeholder="Ex. Le laisser venir de lui-même, sans se pencher.">'+escape(dog?.meeting)+'</textarea></label></fieldset>':'');
  return '<form class="dog-form" data-form="' + (editing ? 'dog-edit' : 'dog') + '">' +
    (editing ? '<input type="hidden" name="id" value="' + escape(dog.id) + '">' : '') +
    '<input type="hidden" name="avatar" value="sun">'+
    (quick?name+'<details class="dog-form-more"><summary>Compléter sa fiche (facultatif)</summary>'+details+'</details>':details)+
    '<p class="form-error" role="alert"></p><button class="button primary dog-save" type="submit">' +
    (editing ? 'Sauvegarder les modifications' : 'Créer la fiche') + '</button></form>';
}
