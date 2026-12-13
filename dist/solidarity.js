export const woofMonthlyCents=499;
export const woofShelters=[
  {id:'atpa-toulouse',name:'Refuge ATPA – SPA de Toulouse',area:'Toulouse',donation:'https://www.atpa-spa.fr/fr/je-donne/faire-un-don'},
  {id:'aimaa-epernay',name:'A.I.M.A.A. – Refuge d’Épernay',area:'Épernay',donation:'https://www.refuge-epernay.com/aider/don-adhesion/'},
  {id:'spa-basse-normandie',name:'SPA de Basse-Normandie',area:'Verson',donation:'https://www.helloasso.com/associations/spa-de-basse-normandie/formulaires/1'},
];
export const woofShelter=id=>woofShelters.find(shelter=>shelter.id===id);
