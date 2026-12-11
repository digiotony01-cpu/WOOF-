import {cleanDogCosmetics} from './dog-cosmetics.js?v=74';
import {publicWoofBase} from './native-location.js?v=48';
export const traits = {
  sex:{label:'Sexe',options:{female:'Femelle',male:'Mâle'}},
  temperament:{label:'Tempérament',options:{calm:'Calme',curious:'Curieux',playful:'Joueur',active:'Très actif',shy:'Craintif',sensitive:'Sensible'}},
  dogGreeting:{label:'Avec les chiens',options:{friendly:'À l’aise',slow:'Approche progressive',selective:'Selon le chien',space:'A besoin d’espace'}},
  peopleGreeting:{label:'Avec les humains',options:{friendly:'À l’aise',slow:'Approche progressive',space:'A besoin d’espace'}},
};

const breeds = [
  ['Golden Retriever','GOLDEN-RETRIEVER-111',['golden'],'Retriever anglais sélectionné pour le rapport de gibier.','Sorties, jeux de rapport et occasions de flairer.','Son pelage comporte un sous-poil. Prévois un brossage régulier.'],
  ['Labrador Retriever','RETRIEVER-DU-LABRADOR-122',['labrador'],'Chien rapporteur à poil court, à l’origine utilisé pour rapporter à terre et à l’eau.','Balades, jeux de recherche et dépenses adaptées à sa forme.','Le sous-poil est dense. Adapte les portions et les friandises à son activité.'],
  ['Berger australien','BERGER-AUSTRALIEN-342',['aussie','australian shepherd'],'Chien de troupeau développé aux États-Unis.','Apprentissage, exploration et temps de repos après l’activité.','Sa vigilance et son instinct de conduite peuvent apparaître en présence de mouvements rapides.'],
  ['Border Collie','BORDER-COLLIE-297',['border'],'Chien de conduite de troupeaux issu des régions frontalières britanniques.','Activité variée, recherche au flair et entraînement en courtes séances.','Certains chiens fixent du regard ou cherchent à rassembler ce qui bouge.'],
  ['Berger allemand','BERGER-ALLEMAND-166',['berger allemand à poil court','berger allemand à poil long'],'Chien de travail développé pour la conduite et la garde de troupeaux.','Exercice régulier, apprentissage progressif et temps calme.','L’aisance lors des rencontres dépend beaucoup de l’individu et de ses expériences.'],
  ['Berger belge malinois','CHIEN-DE-BERGER-BELGE-15',['malinois','berger belge'],'Le malinois est la variété à poil court du berger belge.','Activités encadrées, apprentissage et récupération.','Adapte les rencontres et les jeux à son niveau d’excitation.'],
  ['Beagle','BEAGLE-161',[],'Chien courant britannique sélectionné pour suivre la piste au flair.','Temps pour renifler, jeux olfactifs et rappel travaillé dans un espace adapté.','Une piste intéressante peut accaparer son attention.'],
  ['Jack Russell Terrier','TERRIER-JACK-RUSSELL-345',['jack russell'],'Petit terrier de chasse au renard développé à partir de chiens anglais.','Petites explorations, jeux de recherche et exercice adapté.','Son intérêt pour les petits animaux peut justifier une présentation très progressive.'],
  ['Cavalier King Charles Spaniel','CAVALIER-KING-CHARLES-SPANIEL-136',['cavalier king charles','cavalier'],'Épagneul de compagnie britannique, reconnaissable à ses longues oreilles frangées.','Balades adaptées, contact social et brossage des franges.','Demande au vétérinaire quel niveau d’effort convient à ton chien.'],
  ['Spitz allemand','SPITZ-ALLEMAND-97',['spitz nain','loulou de poméranie','pomeranian','spitz'],'Famille de spitz incluant le spitz nain, à double pelage.','Promenades régulières, rencontres progressives et entretien du pelage.','Des aboiements d’alerte peuvent apparaître chez certains chiens.'],
  ['Bouledogue français','BOULEDOGUE-FRANCAIS-101',['bouledogue','french bulldog'],'Chien de compagnie à museau court.','Sorties adaptées à la respiration et à la température, avec des pauses.','Sa morphologie peut rendre l’effort par temps chaud difficile.'],
  ['Teckel','TECKEL-148',['dachshund'],'Chien de chasse à pattes courtes, avec plusieurs tailles et types de poil.','Exploration au flair et exercice adapté à sa condition.','Sa silhouette longue mérite une attention particulière au dos.'],
];

const normalize = text => String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[-’']/g,' ').replace(/\s+/g,' ').trim();
const text = (value,max) => typeof value==='string'?value.trim().slice(0,max):'';
const identity = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const breedNames = breeds.map(([name])=>name);

export function breedInfo(value) {
  const name=normalize(value);
  if(!name) return undefined;
  const entry=breeds.find(([label,,aliases])=>[label,...aliases].some(item=>normalize(item)===name));
  if(!entry) return undefined;
  const [label,slug,,origin,needs,notes]=entry;
  const source='https://www.fci.be/fr/nomenclature/'+slug+'.html';
  return {label,origin,needs,notes,source};
}

export function dogTraits(input) {
  const fields={};
  for(const [key,{options}] of Object.entries(traits)) {
    if(Object.hasOwn(options,input?.[key])) fields[key]=input[key];
    else fields[key]='';
  }
  return {...fields,meeting:text(input?.meeting,240)};
}

export function dogProfile(input) {
  const name=text(input.name,40), breed=text(input.breed,60), bio=text(input.bio,180);
  const birth=typeof input.birth==='string'?input.birth.trim()||null:null;
  const avatar=input.avatar, color=input.color || null;
  if (!name || !['sun','moss','lilac'].includes(avatar) ||
    (color && !['coral','moss','lilac','blue','sun'].includes(color)) ||
    (input.birth != null && typeof input.birth!=='string') || (birth && (
      !/^\d{4}-\d{2}-\d{2}$/.test(birth) || !Number.isFinite(Date.parse(birth)) ||
      new Date(birth).toISOString().slice(0,10)!==birth || Date.parse(birth)>Date.now()))) {
    throw new Error('Vérifiez le prénom, la date, l’avatar et la couleur.');
  }
  let weight=null;
  if (input.weight != null && input.weight!=='') {
    if (typeof input.weight!=='number' && (typeof input.weight!=='string' || !/^\d+(?:[.,]\d)?$/.test(input.weight.trim()))) {
      throw new Error('Indiquez un poids entre 0,1 et 200 kg.');
    }
    weight=typeof input.weight==='number'?input.weight:Number(input.weight.trim().replace(',','.'));
    if (!Number.isFinite(weight) || weight<0.1 || weight>200 || Math.abs(Math.round(weight*10)-weight*10)>1e-7) {
      throw new Error('Indiquez un poids entre 0,1 et 200 kg, avec une décimale au maximum.');
    }
  }
  const cosmetics=cleanDogCosmetics(input.cosmetics);
  return {name,breed,birth,avatar,color,weight,bio,...dogTraits(input),...(cosmetics?{cosmetics}:{})};
}

function portraitMime(value) {
  if(typeof value!=='string'||!/^[-_A-Za-z0-9]{44,1300}$/.test(value)) return '';
  if(value.startsWith('_9j_')) return 'image/jpeg';
  if(value.startsWith('UklGR')) {
    const prefix=atob(value.slice(0,16).replaceAll('-','+').replaceAll('_','/'));
    if(prefix.slice(0,4)==='RIFF'&&prefix.slice(8,12)==='WEBP') return 'image/webp';
  }
  return '';
}

export function friendPortraitSrc(dog) {
  const mime=portraitMime(dog?.portrait);
  return mime?'data:'+mime+';base64,'+dog.portrait.replaceAll('-','+').replaceAll('_','/'):'';
}

export async function makeFriendPortrait(blob) {
  const url=URL.createObjectURL(blob);
  try {
    const image=new Image();
    image.src=url;
    await image.decode();
    const canvas=document.createElement('canvas');
    const ctx=canvas.getContext('2d');
    const edge=Math.min(image.naturalWidth,image.naturalHeight);
    for(const [size,quality] of [[64,.58],[54,.54],[44,.48],[36,.42],[28,.34],[24,.28]]) {
      canvas.width=canvas.height=size;
      ctx.fillStyle='#fffcf4';
      ctx.fillRect(0,0,size,size);
      ctx.drawImage(image,(image.naturalWidth-edge)/2,(image.naturalHeight-edge)/2,edge,edge,0,0,size,size);
      for(const type of ['image/webp','image/jpeg']) {
        const encoded=canvas.toDataURL(type,quality).split(',')[1]?.replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
        if(portraitMime(encoded)) return encoded;
      }
    }
  } finally {URL.revokeObjectURL(url);}
  return undefined;
}

export function cleanFriend(input) {
  const name=text(input?.name,40);
  if(!name || typeof input.id!=='string' || !identity.test(input.id)) return undefined;
  const age=text(input.age,26);
  const weight=typeof input.weight==='number' && input.weight>=.1 && input.weight<=200 ? input.weight:null;
  const cosmetics=cleanDogCosmetics(input.cosmetics);
  return {id:input.id.toLowerCase(),name,breed:text(input.breed,60),age,weight,...dogTraits(input),
    ...(friendPortraitSrc(input)?{portrait:input.portrait}:{}),...(cosmetics?{cosmetics}:{})};
}

export function friendFromHash(hash) {
  if(typeof hash!=='string' || !hash.startsWith('#ami=') || hash.length>6500) return undefined;
  try {return cleanFriend(JSON.parse(decodeURIComponent(hash.slice(5))));}
  catch {return undefined;}
}

export function friendLink(friend,origin=publicWoofBase()) {
  const url=new URL(origin);
  url.search='';
  const fields=Object.fromEntries(Object.entries(friend).filter(([,value])=>value!==''&&value!=null));
  url.hash='ami='+encodeURIComponent(JSON.stringify(fields));
  return url.href;
}

export function friendFromLink(value,base=publicWoofBase()) {
  try {
    const url=new URL(value.trim(),base);
    if(url.origin!==new URL(base).origin || url.pathname!==new URL(base).pathname) return undefined;
    return friendFromHash(url.hash);
  } catch {
    return undefined;
  }
}
