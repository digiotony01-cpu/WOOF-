import {gpsWeekGoal} from './gps-week.js?v=38';
import {mapBadges,missionPoints,reportStyles,trophies} from './rewards.js?v=38';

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
const shortDay=new Intl.DateTimeFormat('fr-FR',{weekday:'short'});
const fullDay=new Intl.DateTimeFormat('fr-FR',{weekday:'long',day:'numeric',month:'long'});
const weeklyIcons = ['footprints','calendar-days','map-pin'];

export function updateAdventureCard(expedition,dog) {
  const title=document.querySelector('#adventure-teaser-title');
  const label=document.querySelector('#adventure-next');
  const button=document.querySelector('#adventure-open');
  const bar=document.querySelector('#adventure-progress');
  if(dog) {
    title.textContent='Trois jours dehors';
    label.textContent=dog.name+(dog.days.size>=gpsWeekGoal?' · Objectif atteint':' · Balades GPS cette semaine');
    button.removeAttribute('data-page');
    button.dataset.action='gps-week';
    button.textContent='Voir le défi GPS';
    bar.max=gpsWeekGoal;
    bar.value=Math.min(dog.days.size,gpsWeekGoal);
    bar.setAttribute('aria-label','Jours de balade GPS');
  } else {
    const next=expedition.missions.find(mission=>!mission.unlocked);
    title.textContent='Expédition de la semaine';
    label.textContent=next?next.label:'Expédition terminée';
    button.removeAttribute('data-action');
    button.dataset.page='adventures';
    button.textContent='Ouvrir l’expédition';
    bar.max=expedition.total;
    bar.value=expedition.completed;
    bar.setAttribute('aria-label','Missions hebdomadaires terminées');
  }
  document.querySelector('#adventure-total').textContent=bar.value+' / '+bar.max;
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
  const {points:balance,earnedTrophies,earnedTrophyCount,nextTrophy}=rewards;
  const previous=earnedTrophies.at(-1)?.threshold ?? 0;
  const progress='<div class="trophy-next"><p>Plus que <strong>'+points.format(nextTrophy.threshold-balance)+
    ' points</strong> pour '+esc(nextTrophy.label)+'.</p><progress aria-label="Progression vers '+esc(nextTrophy.label)+
    '" max="'+(nextTrophy.threshold-previous)+'" value="'+(balance-previous)+'"></progress></div>';
  const trail=earnedTrophies.filter(trophy=>trophy.level);
  if(nextTrophy.level) trail.push(nextTrophy);
  const grid=items=>items.map(trophy=>{
    const earned=trophy.threshold<=balance;
    const active=trophy.threshold===nextTrophy.threshold;
    const badge=mapBadges.find(badge=>badge.id===trophy.badge);
    const style=reportStyles.find(style=>style.id===trophy.style);
    const gift=[badge?'Écusson '+badge.label:'',style?'Style de partage '+style.label:''].filter(Boolean).join(' · ');
    return '<li class="trophy-card reward-tone-'+trophy.tone+'"'+(earned?' data-earned':'')+(active?' data-next':'')+'>'+
      '<div class="trophy-art"><span class="trophy-emblem">'+icon(trophy.icon)+'</span><span class="trophy-threshold">'+
      points.format(trophy.threshold)+' pts</span></div><div class="trophy-body"><h3>'+esc(trophy.label)+'</h3>'+
      '<p class="trophy-state">'+icon(earned?'circle-check':'lock-keyhole')+(earned?'Obtenu':active?'Prochain trophée':'Verrouillé')+'</p>'+
      (gift?'<p class="trophy-gift">'+esc(gift)+'</p>':'')+'</div></li>';
  }).join('');
  return '<section class="trophy-gallery" aria-labelledby="trophy-title"><div class="trophy-head"><div><h2 id="trophy-title" tabindex="-1">Trophées</h2>'+
    '<p>'+earnedTrophyCount+(earnedTrophyCount===1?' trophée obtenu':' trophées obtenus')+'</p></div><strong class="trophy-balance">'+points.format(balance)+
    '<span> points d’aventure</span></strong></div>'+progress+'<ol class="trophy-grid">'+grid(trophies)+'</ol>'+
    '<div class="trophy-trail"><h3>Grand Sentier</h3><p>Après L’Horizon ouvert, un nouveau niveau tous les 500 points.</p>'+
    (trail.length?'<ol class="trophy-grid">'+grid(trail)+'</ol>':'')+'</div></section>';
}

export function renderAdventurePage(progress,expedition,rewards,challenges=[],compact=false) {
  const total = progress.filter(mission => mission.unlocked).length;
  const dates = weekDate.format(expedition.startsAt)+' – '+weekDate.format(expedition.endsAt-1);
  const weekly='<section class="adventure-hero"><div><p class="week-dates">'+esc(dates)+'</p>'+
    '<h2>Expédition de la semaine</h2>'+
    '<div class="adventure-hero-progress"><progress max="'+expedition.total+'" value="'+expedition.completed+'" aria-label="Missions terminées"></progress><strong>'+expedition.completed+' / '+expedition.total+'</strong></div>'+
    (rewards?'<button type="button" class="button outline adventure-trophy-link" data-action="trophies">'+icon('shield')+' Voir les trophées</button>':'')+
    '</div><span class="adventure-compass" aria-hidden="true"></span></section>'+
    '<section class="expedition-list" aria-labelledby="week-title"><div class="mission-section-head"><h2 id="week-title">Trois missions</h2>'+
    '<span>Repart chaque lundi</span></div>'+expedition.missions.map((mission,index)=>weeklyCard(mission,index,Boolean(rewards))).join('')+
    (rewards?'<p class="expedition-bonus">'+icon('sparkles')+' +'+missionPoints['weekly-complete']+' points si les trois missions sont terminées.</p>':'')+
    '<button class="button primary adventure-go" data-page="walk">'+icon('footprints')+' Aller en promenade</button></section>';
  const collection=rewards?renderFieldChallenges(challenges)+trophyGallery(rewards)+rewardCollection(rewards):'';
  return (compact?collection+'<details class="panel adventure-extra"><summary>Expédition et missions de simulation</summary>'+
    '<p class="muted">L’expédition accepte les balades et les simulations. Les défis GPS suivent les sorties réelles.</p>'+weekly+'</details>':weekly+collection)+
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


export function renderGpsWeek(week,rewardEarned,activeWalk) {
  const reward=rewardEarned?'Bonus obtenu':'+'+missionPoints['gps-week']+' pts, une fois par semaine';
  const calendars=week.dogs.map(dog=>{
    const count=dog.days.size;
    return '<div class="gps-week-dog"><h3>'+esc(dog.name)+'</h3><p>'+
      (count>=gpsWeekGoal?'Objectif atteint · '+count+' jours':count+' jour'+(count===1?'':'s')+' sur '+gpsWeekGoal)+'</p>'+
      '<ol class="gps-week-days" aria-label="Sorties GPS de '+esc(dog.name)+'">'+week.days.map(({date,today},index)=>{
        const walked=dog.days.has(index);
        return '<li'+(today?' aria-current="date"':'')+(walked?' data-walked':'')+'>'+
          '<span aria-hidden="true">'+shortDay.format(date)+'</span><span class="visually-hidden">'+fullDay.format(date)+
          (walked?', sortie enregistrée':', aucune sortie enregistrée')+'</span>'+
          (walked?icon('circle-check'):'')+'</li>';
      }).join('')+'</ol></div>';
  }).join('');
  return '<section class="gps-week" aria-labelledby="gps-week-title"><header><div>'+
    '<h2 id="gps-week-title" tabindex="-1">Trois jours dehors</h2>'+
    '<p>Enregistre une balade GPS avec le même chien sur trois jours de ton choix, du lundi au dimanche. Une sortie avec un trajet suffit par jour.</p>'+
    '</div><span class="gps-week-bonus">'+icon(rewardEarned?'circle-check':'sparkles')+reward+'</span></header>'+calendars+
    (activeWalk?'<button class="button outline" data-page="walk">Revenir à la sortie en cours</button>':
      '<button class="button primary" data-action="prepare-gps">'+icon('footprints')+' Préparer une balade GPS</button>')+'</section>';
}

function renderFieldChallenges(challenges) {
  return '<section class="field-challenges" aria-labelledby="field-challenges-title"><h2 id="field-challenges-title">Défis à renouveler</h2>'+
    challenges.map(item=>'<article class="field-challenge"><span class="expedition-icon">'+icon(item.icon)+'</span>'+
      '<div><p class="field-challenge-period">'+(item.id.startsWith('monthly-')?'Ce mois-ci':'Cette semaine')+'</p>'+
      '<h3>'+esc(item.label)+'</h3><p>'+esc(item.description)+'</p><progress max="'+item.goal+'" value="'+item.progress+
      '" aria-label="'+esc(item.label)+'"></progress></div><div class="field-challenge-points"><strong>'+
      (item.unlocked?'Terminé':item.progress+' / '+item.goal)+'</strong>'+pointsLabel(item)+'</div></article>').join('')+'</section>';
}
