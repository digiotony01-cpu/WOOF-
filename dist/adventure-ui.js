import {dogCosmetics,panoramaShopItems} from './dog-cosmetics.js?v=74';
import {gpsWeekGoal} from './gps-week.js?v=48';
import {adventureMilestones,missionPoints,nextAdventureMilestone,reportStyles,rewardTarget} from './rewards.js?v=81';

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

function shopPrice(value) {
  return points.format(value)+' pts d’aventure';
}
const pointAmount=value=>points.format(value)+' point'+(value===1?'':'s');

function milestoneCard(total,showAll) {
  const {previous,next,level}=nextAdventureMilestone(total);
  const label=level?'Grand Sentier · niveau '+level:pointAmount(next);
  return '<div class="reward-journey-card reward-milestone"><p>Prochain palier</p><h3>'+label+'</h3>'+
    '<p>Encore '+pointAmount(next-total)+' à gagner.</p>'+
    '<progress value="'+(total-previous)+'" max="'+(next-previous)+'" aria-label="Progression vers le prochain palier"></progress>'+
    '<p class="reward-progress-text">'+points.format(total)+' / '+points.format(next)+' points cumulés</p>'+
    (showAll?'<details><summary>Tous les paliers</summary><ol class="reward-milestone-list">'+
      adventureMilestones.map(threshold=>'<li'+(threshold<=total?' data-reached':'')+'>'+
      '<strong>'+points.format(threshold)+' pts</strong><span>'+(threshold<=total?'Atteint':'À venir')+'</span></li>').join('')+
      '</ol><p>Après 3 500 points, le Grand Sentier avance par paliers de 500 points.</p></details>':
      '<button type="button" class="button outline" data-action="trophies">Voir les paliers</button>')+'</div>';
}

export function adventureRewardsPanel(rewards,preferredId,{showAll=false}={}) {
  const {points:total,balance}=rewards;
  const target=rewardTarget(rewards,preferredId);
  return '<section class="reward-journey" aria-labelledby="reward-journey-title">'+
    '<h2 id="reward-journey-title">Tes points d’aventure</h2>'+
    '<dl><div><dt>Points cumulés</dt><dd>'+points.format(total)+'</dd></div>'+
    '<div><dt>Disponibles en boutique</dt><dd>'+points.format(balance)+'</dd></div></dl>'+
    '<div class="reward-journey-grid">'+milestoneCard(total,showAll)+
    (target?'<div class="reward-journey-card reward-target"><p>'+(target.tracked?'Objectif boutique':'À découvrir en boutique')+'</p>'+
      '<h3>'+esc(target.item.label)+'</h3><p>'+(target.missing?'Il te manque '+pointAmount(target.missing)+'.':'Ton solde permet cet achat.')+'</p>'+
      '<progress value="'+Math.min(balance,target.item.points)+'" max="'+target.item.points+'" aria-label="Progression vers l’objectif boutique"></progress>'+
      '<button type="button" class="button outline" data-action="shop-preview" data-id="'+target.item.id+'">Voir la récompense</button></div>':'')+
    '</div></section>';
}

function shopItemStatus(item,{balance,owned}) {
  if(owned.has(item.id)) return 'Dans ta collection';
  return shopPrice(item.points)+(balance<item.points?' · '+points.format(item.points-balance)+' pts manquants':' · Accessible');
}

export function dogRewardCollection(rewards) {
  return '<section class="reward-collection shop-collection" aria-labelledby="dog-rewards-title"><div class="reward-head">'+
    '<h2 id="dog-rewards-title" tabindex="-1">Personnaliser mon chien</h2></div>'+
    Object.entries(dogCosmetics).map(([key,{items}])=>'<h3 class="shop-category">'+
      ({title:'Titres',frame:'Cadres',background:'Fonds'}[key])+'</h3>'+
      '<div class="reward-grid shop-grid'+(key==='frame'?' shop-frame-grid':'')+'">'+items.map(item=>
      '<article class="reward-card dog-cosmetic-reward">'+
      (key==='frame'?'<div class="shop-frame-preview"><img src="dog-decor/frame-'+item.id+
        (['ivy','frosted','lagoon','royal'].includes(item.id)?'-hd':'')+'.webp" alt="" loading="lazy"></div>':
        '<span class="dog-cosmetic-sample" data-dog-'+key+'="'+item.id+'">'+
        (key==='title'?'<span class="dog-unlocked-title" data-dog-title="'+item.id+'">'+esc(item.label)+'</span>':'')+'</span>')+
      (key==='title'?'':'<h4>'+esc(item.label)+'</h4>')+
      '<p class="shop-price">'+shopItemStatus(item,rewards)+'</p>'+
      '<button class="button outline" type="button" data-action="shop-preview" data-id="'+item.id+'" aria-label="Aperçu de '+esc(item.label)+'">Aperçu</button></article>'
    ).join('')+'</div>').join('')+'</section>';
}

export function panoramaRewardCollection(rewards) {
  return '<section class="reward-collection shop-collection" aria-labelledby="panorama-shop-title">'+
    '<div class="reward-head"><h2 id="panorama-shop-title">Panoramas du parc</h2></div>'+
    '<div class="reward-grid shop-grid">'+panoramaShopItems.map(item=>
      '<article class="reward-card"><img class="shop-panorama" src="'+item.image+'" alt="" loading="lazy">'+
      '<h3>'+esc(item.label)+'</h3><p class="shop-price">'+shopItemStatus(item,rewards)+'</p>'+
      '<button class="button outline" type="button" data-action="shop-preview" data-id="'+item.id+'" aria-label="Aperçu de '+
      esc(item.label)+'">Aperçu</button></article>'
    ).join('')+'</div></section>';
}

export function rewardCollection(rewards) {
  return '<section class="reward-collection shop-collection" aria-labelledby="reward-title"><div class="reward-head">'+
    '<h2 id="reward-title">Styles de story</h2></div>'+
    '<p>Les styles se débloquent avec les points cumulés.</p>'+
    '<div class="reward-grid shop-grid">'+reportStyles.filter(style=>style.threshold>0).map(style=>
    '<article class="reward-card"><span class="reward-style-preview" data-story-art="'+style.art+
    '" style="--reward-start:'+style.colors[0]+';--reward-end:'+style.colors[1]+';--reward-accent:'+style.colors[2]+
    ';--story-picture:url(dog-decor/'+style.art+'.webp)">'+icon('camera')+'</span>'+
    '<h3>'+esc(style.label)+'</h3><p class="shop-price">'+
    (style.threshold<=rewards.points?'Disponible dans l’éditeur':'À débloquer à '+points.format(style.threshold)+' pts cumulés')+'</p>'+
    '<button class="button outline" type="button" data-action="story-style-preview" data-id="'+style.id+'">Aperçu</button></article>'
  ).join('')+'</div></section>';
}

export function trophyGallery(groups,awards=[]) {
  const all=groups.flatMap(group=>group.trophies);
  const completed=all.filter(trophy=>trophy.earned||awards.includes('trophy@'+trophy.id)).length;
  return '<section class="trophy-gallery walk-trophy-gallery" aria-labelledby="trophy-title">'+
    '<div class="trophy-head"><div><h2 id="trophy-title" tabindex="-1">Trophées</h2><p>'+
    completed+' sur '+all.length+' obtenus</p></div></div>'+
    groups.map(({art,label,trophies})=>'<details class="walk-trophy-group">'+
      '<summary><img src="trophies/'+art+'.webp" alt="" width="50" height="50"><strong>'+esc(label)+'</strong><span>'+
      trophies.filter(trophy=>trophy.earned).length+' / '+trophies.length+'</span></summary><ol class="trophy-grid">'+
      trophies.map((trophy,tier)=>{
        const distance=trophy.key==='total'||trophy.key==='longest';
        const show=value=>distance?points.format(value/1000)+' km':points.format(value)+(trophy.key==='area'?' m²':'');
        const key='trophy@'+trophy.id;
        const claimed=awards.includes(key);
        return '<li class="trophy-card walk-trophy-card"'+(trophy.earned||claimed?' data-earned':'')+'>'+
          '<div class="trophy-art" data-tier="'+(tier%4)+'"><img loading="lazy" src="trophies/badges/'+trophy.id+'.webp" alt="" width="112" height="112"></div>'+
          '<div class="trophy-body"><h3>'+esc(trophy.label)+'</h3><p>'+esc(trophy.description)+'</p>'+
          '<p class="trophy-state">'+icon(trophy.earned?'circle-check':'lock-keyhole')+
          (claimed?'Validé · +25 pts':trophy.earned?'Prêt à valider':show(trophy.value)+' / '+show(trophy.goal))+'</p>'+
          (trophy.earned&&!claimed?'<button class="button outline claim-trophy" type="button" data-action="adventure-claim" data-id="'+key+'">Valider · +25 pts</button>':'')+
          '<progress aria-label="'+esc(trophy.label)+'" value="'+Math.min(trophy.goal,trophy.value)+'" max="'+trophy.goal+'"></progress></div></li>';
      }).join('')+'</ol></details>').join('')+
    '<p class="muted trophy-notes">Les horaires suivent l’heure locale du départ. Pour les sorties entre Woofeurs, ouvre le partage précis d’un autre Woofeur et balade-toi à ses côtés pendant 5 minutes. Les surfaces sont estimées, chaque m² est compté une seule fois.</p></section>';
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
  return (rewards?renderFieldChallenges(challenges):'')+
    (compact?'<details class="panel adventure-extra"><summary>Expédition de la semaine</summary>'+
    '<p class="muted">L’expédition accepte les balades et les simulations.</p>'+weekly+'</details>':weekly)+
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
