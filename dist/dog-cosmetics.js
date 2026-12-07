export const dogCosmetics = {
  title:{label:'Titre',items:[
    {id:'trail',label:'Truffe des sentiers',points:30},
    {id:'explorer',label:'Patte d’exploration',points:125},
    {id:'legend',label:'Légende à quatre pattes',points:500},
  ]},
  frame:{label:'Cadre',items:[
    {id:'copper',label:'Cuivre des chemins',points:75},
    {id:'silver',label:'Argent lunaire',points:250},
    {id:'gold',label:'Or des sommets',points:750},
  ]},
  background:{label:'Fond',items:[
    {id:'forest',label:'Sous-bois',points:100},
    {id:'dawn',label:'Ciel d’aurore',points:350},
    {id:'night',label:'Nuit étoilée',points:1000},
  ]},
};

export function cleanDogCosmetics(input) {
  const selected=Object.entries(dogCosmetics).flatMap(([key,{items}])=>
    items.some(item=>item.id===input?.[key])?[[key,input[key]]]:[]);
  return selected.length?Object.fromEntries(selected):undefined;
}

export const dogShopItems = Object.entries(dogCosmetics).flatMap(([kind,{items}])=>
  items.map(item=>({...item,kind})));

export function shopIds(value) {
  return [...new Set((Array.isArray(value)?value:[]).filter(id=>dogShopItems.some(item=>item.id===id)))];
}
