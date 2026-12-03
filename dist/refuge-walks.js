const programs=[
  {name:'Refuge ATPA – SPA de Toulouse',area:'Toulouse',country:'France',
    detail:'Les bénévoles accompagnent les chiens en promenade. Le refuge demande un engagement sur la durée.',
    url:'https://www.atpa-spa.fr/fr/je-m-engage/je-deviens-benevole'},
  {name:'SPA de Basse-Normandie',area:'Basse-Normandie',country:'France',
    detail:'Formation en compagnie de bénévoles avant de promener seul. Activité réservée aux adultes.',
    url:'https://www.spa-basse-normandie.org/devenir-benevole/'},
  {name:'A.I.M.A.A. – Refuge d’Épernay',area:'Épernay',country:'France',
    detail:'Promenade proposée parmi les missions bénévoles. Le refuge demande une formation et une assurance responsabilité civile.',
    url:'https://www.refuge-epernay.com/aider/benevolat/'},
  {name:'SPA Genève · Refuge de Vailly',area:'Bernex',country:'Suisse',
    detail:'Promenades pour adultes après une formation théorique. Les créneaux se réservent auprès du refuge.',
    url:'https://www.sgpa.ch/jaide/promenades'},
];

export function refugeWalks() {
  return `<section class="panel experience-refuges" id="experience-refuges" aria-labelledby="refuge-walks-title">
    <h2 id="refuge-walks-title" tabindex="-1">Sortir avec un refuge</h2>
    <p>Tu peux proposer ton aide même sans chien. Choisis un programme où le refuge organise les promenades et indique comment participer.</p>
    <label class="experience-country">Pays<select data-refuge-country><option value="">France et Suisse</option><option>France</option><option>Suisse</option></select></label>
    <ul class="refuge-programs">${programs.map(({name,area,country,detail,url})=>`<li data-country="${country}">
      <div><p class="muted">${area} · ${country}</p><h3>${name}</h3><p>${detail}</p></div>
      <a class="button outline" href="${url}" target="_blank" rel="noopener noreferrer">Voir l’inscription officielle</a></li>`).join('')}</ul>
    <div class="actions"><button class="button outline" type="button" data-action="directory-refuges">Tous les refuges sur la carte</button></div>
  </section>`;
}

export function bindRefugeWalks(root) {
  const selector=root.querySelector('[data-refuge-country]');
  selector.addEventListener('change',()=>{
    for(const entry of root.querySelectorAll('[data-country]')) entry.hidden=Boolean(selector.value&&entry.dataset.country!==selector.value);
  });
}
