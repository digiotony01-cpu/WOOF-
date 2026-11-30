const art = {
  'first-walk': {icon:'footprints',tone:'violet'},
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

function journeyCopy(progress) {
  const remaining = progress.find(mission => !mission.unlocked);
  return remaining ? 'Prochaine mission · '+remaining.label : 'Collection complète';
}

export function updateAdventureCard(progress) {
  const total = progress.filter(mission => mission.unlocked).length;
  document.querySelector('#adventure-next').textContent = journeyCopy(progress);
  const bar = document.querySelector('#adventure-progress');
  bar.max = progress.length;
  bar.value = total;
  document.querySelector('#adventure-total').textContent = total+' / '+progress.length;
}

export function renderAdventurePage(progress) {
  const total = progress.filter(mission => mission.unlocked).length;
  const counter = total+' / '+progress.length;
  return '<section class="adventure-hero"><div><h2>Le carnet de ta meute</h2>'+
    '<p>Chaque sortie compte. Relève une mission et ajoute son insigne à ta collection.</p>'+
    '<div class="adventure-hero-progress"><progress max="'+progress.length+'" value="'+total+'" aria-label="Insignes débloqués"></progress><strong>'+counter+'</strong></div>'+
    '</div></section><section class="mission-section" aria-labelledby="mission-title"><div class="mission-section-head"><h2 id="mission-title">Ta collection</h2>'+
    '<span>'+total+' insigne'+(total!==1?'s':'')+' sur '+progress.length+'</span></div><div class="mission-grid">'+
    progress.map(mission => '<button class="mission-card" data-action="adventure-detail" data-id="'+esc(mission.id)+'">'+
      badge(mission)+'<span class="mission-body"><strong>'+esc(mission.label)+'</strong><span>'+esc(mission.description)+'</span>'+
      '<span class="mission-status'+(mission.unlocked?' earned':'')+'">'+icon(mission.unlocked?'circle-check':'lock-keyhole')+
      (mission.unlocked?'Débloqué':mission.progress+' / '+mission.goal)+'</span></span></button>').join('')+
    '</div></section><button class="button primary adventure-go" data-page="walk">'+icon('footprints')+' Aller en promenade</button>';
}

export function renderAdventureDetail(mission, gameEnabled) {
  return '<div class="mission-detail">'+badge(mission)+'<p>'+esc(mission.description)+'</p>'+
    '<p class="muted">'+(mission.unlocked?'Insigne débloqué dans ta collection.':'Progression · '+mission.progress+' / '+mission.goal)+'</p>'+
    (!mission.unlocked?'<button class="button primary" data-action="adventure-start" data-destination="'+
      (mission.id==='first-mark'&&gameEnabled===false?'settings">'+icon('settings')+' Préférences du jeu':
        'walk">'+icon('footprints')+' Aller en promenade')+'</button>':'')+
    '</div>';
}
