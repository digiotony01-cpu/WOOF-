import {mapBadges,missionPoints,reportStyles,trophies} from './rewards.js?v=18';

const art = {
  'first-walk': {icon:'footprints',tone:'blue'},
  'walk-again': {icon:'compass',tone:'mint'},
  'first-mark': {icon:'paw-print',tone:'peach'},
};
const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]
);
const icon = name => '<i data-icon="'+name+'" aria-hidden="true"></i>';
const points = new Intl.NumberFormat('fr-FR');

function badge(mission) {
  const design = art[mission.id];
  return '<span class="mission-art '+design.tone+(mission.unlocked?' earned':'')+'">'+
    '<span class="mission-sticker">'+icon(design.icon)+'</span></span>';
}

const weekDate = new Intl.DateTimeFormat('fr-FR',{day:'numeric',month:'short',timeZone:'UTC'});
const weeklyIcons = ['footprints','calendar-days','map-pin'];

export function updateAdventureCard(expedition) {
  const next = expedition.missions.find(mission => !mission.unlocked);
  document.querySelector('#adventure-next').textContent = next ? next.label : 'Expédition terminée';
  const bar = document.querySelector('#adventure-progress');
  bar.max = expedition.total;
  bar.value = expedition.completed;
  document.querySelector('#adventure-total').textContent = expedition.completed+' / '+expedition.total;
}

function pointsLabel(mission) {
  return '<span class="mission-points">+'+missionPoints[mission.id]+' pts d’aventure</span>';
}

function weeklyCard(mission,index,showReward) {
  return '<article class="expedition-card"'+(mission.unlocked?' data-complete':'')+'><span class="expedition-icon tone-'+index+'">'+icon(weeklyIcons[index])+'</span>'+
    '<div class="expedition-body"><h3>'+esc(mission.label)+'</h3><p>'+esc(mission.description)+'</p>'+
    '<progress max="'+mission.goal+'" value="'+mission.progress+'" aria-label="'+esc(mission.label)+'"></progress>'+
    (showReward?pointsLabel(mission):'')+'</div>'+
    '<strong class="expedition-count">'+(mission.unlocked?icon('circle-check')+'<span class="visually-hidden">Terminée</span>':mission.progress+' / '+mission.goal)+'</strong></article>';
}

function rewardCollection(rewards) {
  const {points,unlocked,next,equipped}=rewards;
  return '<section class="reward-collection" aria-labelledby="reward-title"><div class="reward-head"><div>'+
    '<h2 id="reward-title">Écussons de carte</h2><p>Équipe un écusson pour personnaliser ton compagnon sur la carte.</p></div>'+
    '<strong class="reward-balance">'+points+'<span> points d’aventure</span></strong></div>'+
    (next?'<div class="reward-next"><p>Encore '+(next.threshold-points)+' pts pour débloquer '+esc(next.label)+'.</p>'+
      '<progress max="'+next.threshold+'" value="'+points+'" aria-label="Progression vers '+esc(next.label)+'"></progress></div>':'')+
    '<div class="reward-grid">'+mapBadges.map(badge=>{
      const earned=unlocked.includes(badge), active=equipped===badge;
      return '<article class="reward-card reward-tone-'+badge.tone+'"><span class="reward-art">'+icon(badge.icon)+'</span>'+
        '<h3>'+esc(badge.label)+'</h3>'+(earned?'<button type="button" class="button outline" data-action="equip-reward" data-id="'+badge.id+'"'+
          ' aria-label="'+(active?'Retirer ':'Équiper ')+esc(badge.label)+'">'+(active?'Équipé · retirer':'Équiper')+'</button>':
          '<p class="reward-lock">'+icon('lock-keyhole')+' '+badge.threshold+' pts</p>')+'</article>';
    }).join('')+'</div></section>';
}

function trophyGallery(rewards) {
  const {points:balance,earnedTrophies,nextTrophy}=rewards;
  const previous=earnedTrophies.at(-1)?.threshold ?? 0;
  const progress=nextTrophy?'<div class="trophy-next"><p>Plus que <strong>'+points.format(nextTrophy.threshold-balance)+
    ' points</strong> pour '+esc(nextTrophy.label)+'.</p><progress aria-label="Progression vers '+esc(nextTrophy.label)+
    '" max="'+(nextTrophy.threshold-previous)+'" value="'+(balance-previous)+'"></progress></div>':
    '<p class="trophy-next">Tu as remporté tous les trophées.</p>';
  const cards=trophies.map(trophy=>{
    const earned=earnedTrophies.includes(trophy);
    const badge=mapBadges.find(badge=>badge.id===trophy.badge);
    const style=reportStyles.find(style=>style.id===trophy.style);
    const gift=[badge?'Écusson '+badge.label:'',style?'Style de partage '+style.label:''].filter(Boolean).join(' · ');
    return '<li class="trophy-card reward-tone-'+trophy.tone+'"'+(earned?' data-earned':'')+(trophy===nextTrophy?' data-next':'')+'>'+
      '<div class="trophy-art"><span class="trophy-emblem">'+icon(trophy.icon)+'</span><span class="trophy-threshold">'+
      points.format(trophy.threshold)+' pts</span></div><div class="trophy-body"><h3>'+esc(trophy.label)+'</h3>'+
      '<p class="trophy-state">'+icon(earned?'circle-check':'lock-keyhole')+(earned?'Obtenu':trophy===nextTrophy?'Prochain trophée':'Verrouillé')+'</p>'+
      (gift?'<p class="trophy-gift">'+esc(gift)+'</p>':'')+'</div></li>';
  }).join('');
  return '<section class="trophy-gallery" aria-labelledby="trophy-title"><div class="trophy-head"><div><h2 id="trophy-title" tabindex="-1">Trophées</h2>'+
    '<p>'+earnedTrophies.length+' sur '+trophies.length+' obtenus</p></div><strong class="trophy-balance">'+points.format(balance)+
    '<span> points d’aventure</span></strong></div>'+progress+'<ol class="trophy-grid">'+cards+'</ol></section>';
}

export function renderAdventurePage(progress,expedition,rewards) {
  const total = progress.filter(mission => mission.unlocked).length;
  const dates = weekDate.format(expedition.startsAt)+' – '+weekDate.format(expedition.endsAt-1);
  return '<section class="adventure-hero"><div><p class="week-dates">'+esc(dates)+'</p>'+
    '<h2>Expédition de la semaine</h2>'+
    '<div class="adventure-hero-progress"><progress max="'+expedition.total+'" value="'+expedition.completed+'" aria-label="Missions terminées"></progress><strong>'+expedition.completed+' / '+expedition.total+'</strong></div>'+
    (rewards?'<button type="button" class="button outline adventure-trophy-link" data-action="trophies">'+icon('shield')+' Voir les trophées</button>':'')+
    '</div><span class="adventure-compass" aria-hidden="true"></span></section>'+
    '<section class="expedition-list" aria-labelledby="week-title"><div class="mission-section-head"><h2 id="week-title">Trois missions</h2>'+
    '<span>Repart chaque lundi</span></div>'+expedition.missions.map((mission,index)=>weeklyCard(mission,index,Boolean(rewards))).join('')+
    (rewards?'<p class="expedition-bonus">'+icon('sparkles')+' +'+missionPoints['weekly-complete']+' points si les trois missions sont terminées.</p>':'')+
    '<button class="button primary adventure-go" data-page="walk">'+icon('footprints')+' Aller en promenade</button></section>'+
    (rewards?trophyGallery(rewards)+rewardCollection(rewards):'')+
    '<section class="mission-section" aria-labelledby="mission-title"><div class="mission-section-head"><h2 id="mission-title">Insignes de départ</h2>'+
    '<span>'+total+' sur '+progress.length+'</span></div><div class="mission-grid">'+
    progress.map(mission => '<button class="mission-card" data-action="adventure-detail" data-id="'+esc(mission.id)+'">'+
      badge(mission)+'<span class="mission-body"><strong>'+esc(mission.label)+'</strong><span>'+esc(mission.description)+'</span>'+
      '<span class="mission-status'+(mission.unlocked?' earned':'')+'">'+icon(mission.unlocked?'circle-check':'lock-keyhole')+
      (mission.unlocked?'Débloqué':mission.progress+' / '+mission.goal)+'</span>'+ (rewards?pointsLabel(mission):'')+'</span></button>').join('')+
    '</div></section>';
}

export function renderAdventureDetail(mission, gameEnabled, showReward) {
  return '<div class="mission-detail">'+badge(mission)+'<p>'+esc(mission.description)+'</p>'+
    '<p class="muted">'+(mission.unlocked?'Insigne débloqué dans ta collection.':'Progression · '+mission.progress+' / '+mission.goal)+'</p>'+
    (showReward?pointsLabel(mission):'')+
    (!mission.unlocked?'<button class="button primary" data-action="adventure-start" data-destination="'+
      (mission.id==='first-mark'&&gameEnabled===false?'settings">'+icon('settings')+' Préférences du jeu':
        'walk">'+icon('footprints')+' Aller en promenade')+'</button>':'')+
    '</div>';
}
