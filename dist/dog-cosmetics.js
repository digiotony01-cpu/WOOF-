export const dogCosmetics = {
  title:{label:'Titre',items:[
    {id:'trail',label:'Truffe des sentiers',points:30},
    {id:'explorer',label:'Patte d’exploration',points:125},
    {id:'legend',label:'Légende à quatre pattes',points:500},
    {id:'pisseur',label:'Le Pisseur officiel',points:40},
    {id:'conqueror',label:'La Patte conquérante',points:160},
    {id:'fountain',label:'Fontaine sur pattes',points:90},
    {id:'sniffer',label:'Inspecteur Truffe',points:55},
    {id:'squirrel',label:'Agent anti-écureuil',points:110},
    {id:'patrol',label:'Chef de patrouille',points:200},
    {id:'mud',label:'Comte des flaques',points:145},
    {id:'nap',label:'Maître de la sieste',points:60},
    {id:'hydrant',label:'Seigneur du poteau',points:240},
    {id:'moon-paw',label:'La Truffe de minuit',points:320},
    {id:'golden-woof',label:'Le Woof d’or',points:420},
    {id:'kibble-king',label:'Le Roi des croquettes',points:185},
  ]},
  frame:{label:'Cadre',items:[
    {id:'copper',label:'Patounes tout autour',points:75},
    {id:'silver',label:'Pluie d’étoiles',points:250},
    {id:'gold',label:'Arc-en-ciel',points:750},
    {id:'ivy',label:'Lierre enchanté',points:100},
    {id:'frosted',label:'Cristaux de givre',points:180},
    {id:'lagoon',label:'Perles du lagon',points:250},
    {id:'royal',label:'Pattes royales',points:400},
  ]},
  background:{label:'Fond',items:[
    {id:'forest',label:'Sous-bois',points:100},
    {id:'dawn',label:'Ciel d’aurore',points:350},
    {id:'night',label:'Nuit étoilée',points:1000},
    {id:'blossom',label:'Jardin en fleurs',points:60},
    {id:'alpine',label:'Lac des sommets',points:100},
    {id:'dunes',label:'Dunes dorées',points:130},
    {id:'storm',label:'Côte sous l’orage',points:140},
    {id:'redwoods',label:'Forêt des géants',points:85},
    {id:'frost',label:'Sentier givré',points:90},
    {id:'lavender',label:'Soir de lavande',points:120},
    {id:'highlands',label:'Landes brumeuses',points:115},
    {id:'autumn',label:'Parc d’automne',points:75},
    {id:'cascade',label:'Cascade tropicale',points:170},
    {id:'skyline',label:'Ville à l’heure bleue',points:160},
    {id:'moon-meadow',label:'Prairie au clair de lune',points:150},
  ]},
};

export function cleanDogCosmetics(input) {
  const selected=Object.entries(dogCosmetics).flatMap(([key,{items}])=>
    items.some(item=>item.id===input?.[key])?[[key,input[key]]]:[]);
  return selected.length?Object.fromEntries(selected):undefined;
}

export const dogShopItems = Object.entries(dogCosmetics).flatMap(([kind,{items}])=>
  items.map(item=>({...item,kind})));

export const panoramaShopItems=[
  {id:'panorama-fireflies',label:'Nuit des lucioles',points:125,scene:'fireflies',image:'panoramas/fireflies.webp'},
  {id:'panorama-lanterns',label:'Parc des lanternes',points:175,scene:'lanterns',image:'panoramas/lanterns.webp'},
  {id:'panorama-aurora',label:'Nuit des aurores',points:225,scene:'aurora',image:'panoramas/aurora.webp'},
];
export const shopItems=[...dogShopItems,...panoramaShopItems];

export function shopIds(value) {
  return [...new Set((Array.isArray(value)?value:[]).filter(id=>shopItems.some(item=>item.id===id)))];
}
