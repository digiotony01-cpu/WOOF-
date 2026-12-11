const checkedOn = '2026-11-29';
const tourism = (slug, routeUrl) => ({
  name: 'Office de tourisme Pays de Gex – Monts Jura',
  url: 'https://www.paysdegex-montsjura.com/itineraires/' + slug + '/',
  checkedOn,
  ...(routeUrl ? {routeUrl} : {}),
});
const paris = slug => ({
  name: 'Ville de Paris',
  url: 'https://www.paris.fr/lieux/' + slug,
  checkedOn,
});
const targetFifteen = {min:15, max:15, label:'Objectif 15 min', kind:'target'};
const freeDuration = {min:null, max:null, label:'À ton rythme', kind:'free'};
const officialDuration = (minutes, label) => ({min:minutes, max:minutes, label, kind:'published'});
const parisAccessCheckedOn='2026-12-02';
const leashAllies='Chiens autorisés en laisse dans les allées.';
const parisStops=[
  ['jardin-du-ranelagh-1778','Jardin du Ranelagh',48.858896,2.269648,leashAllies,true],
  ['jardins-des-champs-elysees-2471','Jardins des Champs-Élysées',48.867887,2.315269,leashAllies,true],
  ['promenade-de-l-avenue-de-breteuil-14917','Promenade de l’avenue de Breteuil',48.850572,2.311656,leashAllies,true],
  ['jardin-nelson-mandela-1765','Jardin Nelson Mandela',48.861469,2.346304,leashAllies,true],
  ['jardin-de-l-imperatrice-eugenie-2849','Jardin de l’Impératrice Eugénie',48.848625,2.392159,leashAllies],
  ['square-alexandre-et-rene-parodi-2752','Square Alexandre et René Parodi',48.874975,2.278926,leashAllies],
  ['square-du-caporal-peugeot-2632','Square du Caporal Peugeot',48.886947,2.289959,'Chiens admis en laisse.'],
  ['square-nadar-2676','Square Nadar',48.886247,2.341457,'Chiens en laisse dans les allées menant à l’espace canin.'],
  ['square-georges-melies-2592','Square Georges Méliès',48.841251,2.410279,leashAllies],
  ['square-rejane-2711','Square Réjane',48.848855,2.40513,'Chiens en laisse dans l’allée principale menant à l’espace canin.'],
  ['square-du-tchad-2622','Square du Tchad',48.846372,2.256026,leashAllies],
  ['square-georges-cain-2435','Square Georges Cain',48.858052,2.362439,leashAllies],
  ['square-robert-schuman-2610','Square Robert Schuman',48.868288,2.271132,leashAllies],
  ['square-du-general-anselin-2611','Square du Général Anselin',48.868737,2.272963,leashAllies],
  ['square-albert-besnard-2627','Square Albert Besnard',48.884847,2.296424,'Chiens en laisse dans les allées. Pelouses interdites aux chiens.'],
  ['jardin-de-la-place-jean-paul-ii-1206','Jardin de la place Jean-Paul II',48.853774,2.34849,leashAllies],
].map(([slug,name,lat,lng,access,short])=>({
  id:slug,name,city:'Paris',cityId:'75056',area:'Paris',center:[lat,lng],
  start:'Repère publié par la Ville de Paris',referencePoint:true,
  duration:short?targetFifteen:freeDuration,distanceKm:null,terrain:'Allées d’un jardin public',
  dogAccessDocumented:true,access,
  summary:short?'Fais une courte boucle dans les allées autorisées, à ton rythme.':'Un repère pour une halte dans le quartier.',
  caution:'Horaires et entrées sur la fiche municipale.',
  source:{...paris(slug),checkedOn:parisAccessCheckedOn},
  tags:short?['short','discover']:['discover'],
}));

export const outingFilters = {
  short: {label:'15 min'},
  half: {label:'30 min'},
  hour: {label:'1 h'},
  long: {label:'2 h'},
  dog: {label:'Accès chiens documenté'},
  quiet: {label:'Au calme', description:'Des allées où tu peux adapter ta sortie. La fréquentation et le bruit varient selon l’heure.'},
  discover: {label:'À découvrir', description:'Des parcours documentés pour changer d’air.'},
};

export const outings = [
  {
    id:'berges-journans', name:'Les berges du Journans', city:'Gex', cityId:'01173', area:'Pays de Gex',
    center:[46.330494,6.056996], start:'Accès depuis l’avenue Francis-Blanchard',
    duration:targetFifteen, distanceKm:null, terrain:'Parcours aménagé le long de la rivière',
    officialDuration:officialDuration(70,'1 h 10 selon le topo'),
    dogAccessDocumented:true,
    access:'Animaux acceptés selon le topo. Tiens ton chien en laisse sur cette voie partagée.',
    summary:'Suis les panneaux sur les arbres le long de l’eau. Fais demi-tour à ton rythme. La boucle officielle complète fait 3,9 km et prend environ 1 h 10 selon le topo.',
    caution:'Le parcours est aussi ouvert aux vélos. L’affluence varie.',
    evidence:['Départ, absence de véhicules motorisés et accès aux animaux documentés par l’office de tourisme.'],
    source:tourism('promenade-des-berges-du-journans',
      'https://static.apidae-tourisme.com/filestore/objets-touristiques/plans/235/101/38299115/les-berges-de-journans.gpx'),
    tags:['short','quiet','discover'],
  },
  {
    id:'sources-allondon', name:'Les sources de l’Allondon', city:'Échenevex', cityId:'01153', area:'Pays de Gex',
    center:[46.296628,6.028954], start:'Parking du chemin de la Source',
    duration:officialDuration(45,'45 min selon le topo'), distanceKm:1.4, terrain:'Sentier forestier, racines et passages humides',
    dogAccessDocumented:true,
    access:'Animaux acceptés selon l’office de tourisme. Rester sur le sentier balisé.',
    summary:'Suis le sentier du vallon jusqu’aux résurgences. La fiche officielle décrit le retour et une variante en boucle.',
    caution:'Les berges peuvent être glissantes par temps humide.',
    evidence:['Distance, durée, départ et balisage publiés dans le topo officiel.'],
    source:tourism('promenade-des-sources-de-lallondon',
      'https://static.apidae-tourisme.com/filestore/objets-touristiques/plans/5/132/34243589/des-sources-de-l-allondon.gpx'),
    tags:['hour','discover'],
  },
  {
    id:'lac-divonne', name:'Le tour du lac de Divonne', city:'Divonne-les-Bains', cityId:'01143', area:'Pays de Gex',
    center:[46.354613,6.147165], start:'Esplanade du Lac, 181 avenue de la Plage',
    duration:freeDuration, distanceKm:3.3, terrain:'Promenade aménagée au bord du lac',
    dogAccessDocumented:true,
    access:'La promenade est recommandée avec un chien par l’office de tourisme. Suivre la signalisation aux accès.',
    summary:'Le sentier des planètes jalonne cette boucle autour du lac et donne des repères le long de l’hippodrome.',
    caution:'Promenade partagée avec les vélos et les rollers.',
    evidence:['Boucle de 3,3 km et promenade avec chien documentées par l’office de tourisme.'],
    source:{
      name:'Office de tourisme Pays de Gex – Monts Jura',
      url:'https://www.paysdegex-montsjura.com/nos-balades-avec-nos-amis-les-chiens-dans-le-pays-de-gex/',
      checkedOn,
    },
    tags:['discover'],
  },
  {
    id:'montsouris', name:'Les allées de Montsouris', city:'Paris', cityId:'75056', area:'Paris 14ᵉ',
    center:[48.824187,2.339934], start:'Parc Montsouris, 2 rue Gazan',
    duration:targetFifteen, distanceKm:null, terrain:'Allées d’un parc paysager',
    drinkingWater:'Points d’eau potable recensés par la Ville.',
    shade:'Grands arbres signalés dans le parc.',
    dogAccessDocumented:true,
    access:'Chiens admis en laisse uniquement dans les allées.',
    summary:'Commence par les allées du parc et reviens par le même chemin. Le lac et les grands arbres offrent des repères pour choisir un détour.',
    caution:'Consulter les horaires affichés à l’entrée, qui changent avec la saison.',
    evidence:['Allées, accès et règles relatives aux chiens documentés par la Ville de Paris.'],
    source:paris('parc-montsouris-1810'),
    tags:['short','quiet','discover'],
  },
  {
    id:'tino-rossi', name:'Les quais du jardin Tino Rossi', city:'Paris', cityId:'75056', area:'Paris 5ᵉ',
    center:[48.849063,2.355809], start:'Accès par le pont de Sully, quai Saint-Bernard',
    duration:targetFifteen, distanceKm:null, terrain:'Allées paysagères en bord de Seine',
    drinkingWater:'Points d’eau potable recensés par la Ville.',
    dogAccessDocumented:true,
    access:'Chiens autorisés en laisse dans les allées.',
    summary:'Un aller-retour vers les sculptures du jardin depuis le pont de Sully.',
    caution:'L’accès depuis l’Institut du monde arabe comporte un escalier. Vérifier les travaux en cours sur la fiche municipale.',
    evidence:['Départs et points d’eau potable répertoriés par la Ville. Disponibilité de l’eau à confirmer sur place.'],
    source:paris('jardin-tino-rossi-1786'),
    tags:['short','discover'],
  },
  {
    id:'coulee-verte', name:'La coulée verte René-Dumont', city:'Paris', cityId:'75056', area:'Paris 12ᵉ',
    center:[48.839727,2.412970], start:'Côté rue Édouard-Lartet',
    duration:freeDuration, distanceKm:4.5,
    terrain:'Promenade urbaine avec viaducs, tunnels et passerelles',
    dogAccessDocumented:true,
    access:'Chiens autorisés en laisse dans les allées.',
    summary:'Remonte l’ancienne voie ferrée vers la Bastille. Les 4,5 km correspondent à la promenade complète en aller simple.',
    caution:'Consulter les horaires et accès ouverts sur la fiche municipale.',
    evidence:['Longueur de la promenade et accès aux chiens documentés par la Ville de Paris.'],
    source:paris('coulee-verte-rene-dumont-1772'),
    tags:['discover'],
  },
  {
    id:'parc-des-evaux', name:'Les allées du parc des Évaux', city:'Onex', area:'Genève',
    center:[46.190674,6.091342], start:'110 chemin François-Chavaz, Onex',
    duration:{min:30,max:30,label:'Objectif 30 min',kind:'target'},
    terrain:'Allées du parc',
    dogAccessDocumented:true,
    access:'Le parc accueille les chiens. Garde ton chien en laisse sur les allées et respecte les zones signalées.',
    summary:'Depuis le centre sportif, suis les allées et fais demi-tour après environ un quart d’heure.',
    caution:'La Fondation des Évaux demande la laisse en forêt du 1er avril au 15 juillet. Consulte le plan des zones autorisées.',
    source:{name:'Fondation des Évaux',url:'https://www.evaux.ch/infos-pratiques/les-chiens',checkedOn:'2026-12-01'},
    tags:['half','discover'],
  },
  {
    id:'bercy-grandes-pelouses', name:'Les allées des Grandes Pelouses de Bercy', city:'Paris', cityId:'75056', area:'Paris 12ᵉ',
    center:[48.837245,2.381664], start:'Repère de la Ville dans le secteur des Grandes Pelouses',
    referencePoint:true,
    duration:{min:30,max:30,label:'Objectif 30 min',kind:'target'},
    terrain:'Allées du parc',
    dogAccessDocumented:true,
    access:'La Ville autorise les chiens en laisse dans les allées des Grandes Pelouses.',
    summary:'Promène-toi sur les allées du secteur des Grandes Pelouses. Adapte le nombre de tours au temps dont tu disposes.',
    caution:'Vérifie les horaires et les règles propres aux autres jardins du parc.',
    source:{name:'Ville de Paris',url:'https://www.paris.fr/lieux/parc-de-bercy-grandes-pelouses-5',checkedOn:'2026-12-01'},
    tags:['half','discover'],
  },
  ...parisStops,
];

function coordinates(center) {
  if (center == null) return null;
  const [lat,lng] = Array.isArray(center) ? center : [center.lat,center.lng];
  return Number.isFinite(lat) && Math.abs(lat) <= 90 &&
    Number.isFinite(lng) && Math.abs(lng) <= 180 ? [lat,lng] : null;
}

function distanceKm([aLat,aLng],[bLat,bLng]) {
  const toRadians = Math.PI / 180;
  const h = Math.sin((bLat-aLat) * toRadians / 2) ** 2 +
    Math.cos(aLat * toRadians) * Math.cos(bLat * toRadians) *
    Math.sin((bLng-aLng) * toRadians / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(Math.min(1,h)));
}

/**
 * A center limits suggestions to the pilot catalog within a straight-line radius
 * unless the user explicitly asks to see all zones.
 * Filtering and distance ranking happen in the browser without a location request.
 */
export function findOutings(filter = 'all', {cityId,center,radiusKm=35,all=false} = {}) {
  const origin = coordinates(center);
  if (center != null && !origin) return [];
  if (!all && (!Number.isFinite(radiusKm) || radiusKm < 0)) return [];
  const matching = outings.filter(outing =>
    (!cityId || cityId === outing.cityId) && (filter === 'all' || (filter === 'dog' ? outing.dogAccessDocumented : outing.tags.includes(filter)))
  );
  if (!origin) return matching;
  return matching.map(outing => ({outing, distance:distanceKm(origin,outing.center)}))
    .filter(result => all || result.distance <= radiusKm)
    .sort((a,b) => a.distance-b.distance)
    .map(result => ({...result.outing, distanceFromCenterKm:result.distance}));
}

export function getOuting(id) {
  return outings.find(outing => outing.id === id);
}
