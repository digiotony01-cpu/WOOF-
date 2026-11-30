const art = {
  'first-walk': {icon:'footprints',tone:'blue'},
  'walk-again': {icon:'compass',tone:'mint'},
  'first-mark': {icon:'paw-print',tone:'peach'},
};
const esc = value => String(value).replace(/[&<>"']/g, char =>
  ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[char]
);
const icon = name => '<i data-icon="'+name+'" aria-hidden="true"></i>';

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

function weeklyCard(mission,index) {
  return '<article class="expedition-card"'+(mission.unlocked?' data-complete':'')+'><span class="expedition-icon tone-'+index+'">'+icon(weeklyIcons[index])+'</span>'+
    '<div class="expedition-body"><h3>'+esc(mission.label)+'</h3><p>'+esc(mission.description)+'</p>'+
    '<progress max="'+mission.goal+'" value="'+mission.progress+'" aria-label="'+esc(mission.label)+'"></progress></div>'+
    '<strong class="expedition-count">'+(mission.unlocked?icon('circle-check')+'<span class="visually-hidden">Terminée</span>':mission.progress+' / '+mission.goal)+'</strong></article>';
}

export function renderAdventurePage(progress,expedition) {
  const total = progress.filter(mission => mission.unlocked).length;
  const dates = weekDate.format(expedition.startsAt)+' – '+weekDate.format(expedition.endsAt-1);
  return '<section class="adventure-hero"><div><p class="week-dates">'+esc(dates)+'</p>'+
    '<h2>Expédition de la semaine</h2>'+
    '<div class="adventure-hero-progress"><progress max="'+expedition.total+'" value="'+expedition.completed+'" aria-label="Missions terminées"></progress><strong>'+expedition.completed+' / '+expedition.total+'</strong></div>'+
    '</div><span class="adventure-compass" aria-hidden="true"></span></section>'+
    '<section class="expedition-list" aria-labelledby="week-title"><div class="mission-section-head"><h2 id="week-title">Trois missions</h2>'+
    '<span>Repart chaque lundi</span></div>'+expedition.missions.map(weeklyCard).join('')+
    '<button class="button primary adventure-go" data-page="walk">'+icon('footprints')+' Aller en promenade</button></section>'+
    '<section class="mission-section" aria-labelledby="mission-title"><div class="mission-section-head"><h2 id="mission-title">Insignes de départ</h2>'+
    '<span>'+total+' sur '+progress.length+'</span></div><div class="mission-grid">'+
    progress.map(mission => '<button class="mission-card" data-action="adventure-detail" data-id="'+esc(mission.id)+'">'+
      badge(mission)+'<span class="mission-body"><strong>'+esc(mission.label)+'</strong><span>'+esc(mission.description)+'</span>'+
      '<span class="mission-status'+(mission.unlocked?' earned':'')+'">'+icon(mission.unlocked?'circle-check':'lock-keyhole')+
      (mission.unlocked?'Débloqué':mission.progress+' / '+mission.goal)+'</span></span></button>').join('')+
    '</div></section>';
}

export function renderAdventureDetail(mission, gameEnabled) {
  return '<div class="mission-detail">'+badge(mission)+'<p>'+esc(mission.description)+'</p>'+
    '<p class="muted">'+(mission.unlocked?'Insigne débloqué dans ta collection.':'Progression · '+mission.progress+' / '+mission.goal)+'</p>'+
    (!mission.unlocked?'<button class="button primary" data-action="adventure-start" data-destination="'+
      (mission.id==='first-mark'&&gameEnabled===false?'settings">'+icon('settings')+' Préférences du jeu':
        'walk">'+icon('footprints')+' Aller en promenade')+'</button>':'')+
    '</div>';
}
