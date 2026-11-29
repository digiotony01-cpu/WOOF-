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

export const outingFilters = {
  short: {label:'15 minutes', description:'Une sortie à la carte. Fais demi-tour vers 7 minutes, avec une marge pour le retour.'},
  quiet: {label:'Au calme', description:'Des allées où tu peux adapter ta sortie. La fréquentation et le bruit varient selon l’heure.'},
  discover: {label:'À découvrir', description:'Des parcours documentés pour changer d’air.'},
};

export const outings = [
  {
    id:'berges-journans', name:'Les berges du Journans', city:'Gex', cityId:'01173', area:'Pays de Gex',
    center:[46.330494,6.056996], start:'Accès depuis l’avenue Francis-Blanchard',
    duration:targetFifteen, distanceKm:null, terrain:'Parcours aménagé le long de la rivière',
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
    access:'Animaux acceptés selon l’office de tourisme. Rester sur le sentier balisé.',
    summary:'Suis le sentier du vallon jusqu’aux résurgences. La fiche officielle décrit le retour et une variante en boucle.',
    caution:'Les berges peuvent être glissantes par temps humide.',
    evidence:['Distance, durée, départ et balisage publiés dans le topo officiel.'],
    source:tourism('promenade-des-sources-de-lallondon',
      'https://static.apidae-tourisme.com/filestore/objets-touristiques/plans/5/132/34243589/des-sources-de-l-allondon.gpx'),
    tags:['discover'],
  },
  {
    id:'lac-divonne', name:'Le tour du lac de Divonne', city:'Divonne-les-Bains', cityId:'01143', area:'Pays de Gex',
    center:[46.354613,6.147165], start:'Esplanade du Lac, 181 avenue de la Plage',
    duration:freeDuration, distanceKm:3.3, terrain:'Promenade aménagée au bord du lac',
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
    access:'Chiens autorisés en laisse dans les allées.',
    summary:'Remonte l’ancienne voie ferrée vers la Bastille. Les 4,5 km correspondent à la promenade complète en aller simple.',
    caution:'Consulter les horaires et accès ouverts sur la fiche municipale.',
    evidence:['Longueur de la promenade et accès aux chiens documentés par la Ville de Paris.'],
    source:paris('coulee-verte-rene-dumont-1772'),
    tags:['discover'],
  },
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
    (!cityId || cityId === outing.cityId) && (filter === 'all' || outing.tags.includes(filter))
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
