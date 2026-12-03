import {PHOTO_ACCEPT,addPhoto,listPhotos,deletePhoto,sharePhoto,createPhotoUrls} from './photo-store.js?v=35';

import {playCue,reveal} from './feedback.js?v=35';

const pageSize=24;
const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium'});
const make=(tag,text,classes) => {
  const node=document.createElement(tag);
  if(text) node.textContent=text;
  if(classes) node.className=classes;
  return node;
};

export function mountPhotos(root,{scope,dogId,walkId,portrait=false,album=false}) {
  const urls=createPhotoUrls();
  const life=new AbortController();
  const {signal}=life;
  const status=make('p','','muted');
  status.setAttribute('role','status');
  const grid=make('div','','photo-grid');
  const filters=portrait?{dogId,walkId:null}:album?{}:{walkId};
  const picker=make('input');
  picker.type='file';
  picker.accept=PHOTO_ACCEPT;
  picker.multiple=!portrait;
  picker.hidden=true;
  const dialog=make('dialog');
  dialog.setAttribute('aria-label','Aperçu de la photo');
  document.body.append(dialog);
  let renderId=0, visible=pageSize, items=[];
  function button(label,fn,kind='outline') {
    const item=make('button',label,'button '+kind);
    item.type='button';
    item.addEventListener('click',fn,{signal});
    return item;
  }
  const add=button(portrait?'Choisir un portrait':'Ajouter des photos',()=>picker.click(),'primary');
  const more=button('Afficher plus de photos',()=>{
    const first=grid.children.length;
    visible+=pageSize;
    appendPhotos(first);
    grid.children[first]?.focus();
  },'outline photo-more');
  more.hidden=true;
  picker.addEventListener('change',async()=>{
    const files=Array.from(picker.files);
    picker.value='';
    if(!files.length) return;
    add.disabled=true;
    status.textContent=files.length===1?'Préparation de la photo…':'Préparation des photos…';
    const errors=[];
    let saved=0;
    for(const file of files) {
      if(signal.aborted) break;
      try {
        await addPhoto(scope,file,{dogId,walkId:portrait?null:walkId,replace:portrait});
        saved++;
      }
      catch(error) {errors.push(error.message);}
    }
    if(signal.aborted) return;
    add.disabled=false;
    await refresh();
    if(signal.aborted) return;
    if(saved) {
      reveal(grid,{distance:4});
      playCue('saved');
    }
    status.textContent=errors.join(' ')||(saved===1?'Photo enregistrée sur cet appareil.':'Photos enregistrées sur cet appareil.');
  },{signal});
  function show(photo) {
    const head=make('div','','dialog-head');
    head.append(make('h2','Souvenir'),button('Fermer',()=>dialog.close()));
    const image=make('img','','photo-full');
    image.alt=photo.walkId?'Photo de promenade':'Portrait du chien';
    image.decoding='async';
    image.src=urls.url(photo);
    const actions=make('div','','actions');
    const message=make('p','','muted');
    message.setAttribute('role','status');
    actions.append(button('Partager ou télécharger',async()=>{
      try {await sharePhoto(photo);} catch(error) {message.textContent=error.message;}
    },'primary'),button('Supprimer',()=>{
      message.textContent='Retirer cette photo de cet appareil ?';
      actions.replaceChildren(button('Annuler',()=>show(photo)),button('Confirmer la suppression',async()=>{
        try {await deletePhoto(scope,photo.id);dialog.close();await refresh();}
        catch(error) {message.textContent=error.message;}
      },'outline danger'));
    }));
    dialog.replaceChildren(head,image,make('p','Tu choisis le destinataire. La photo est partagée sans les métadonnées du fichier d’origine.','muted'),actions,message);
    if(!dialog.open) {
      dialog.showModal();
      playCue('photo');
    }
  }
  function appendPhotos(from=0) {
    for(const photo of items.slice(from,visible)) {
      const shownDate=date.format(photo.createdAt);
      const card=button('',()=>show(photo),'photo-tile');
      card.setAttribute('aria-label',(portrait?'Voir le portrait du ':'Voir la photo du ')+shownDate);
      const img=make('img');
      img.alt='';
      img.loading='lazy';
      img.decoding='async';
      img.src=urls.url(photo);
      card.append(img,make('span',shownDate));
      grid.append(card);
    }
    more.hidden=items.length<=visible;
  }
  async function refresh() {
    const version=++renderId;
    try {
      const stored=await listPhotos(scope,filters);
      if(signal.aborted||version!==renderId) return;
      items=album?stored.filter(item=>item.walkId!==null):stored;
      urls.clear();
      grid.replaceChildren();
      appendPhotos();
      if(!items.length) grid.append(make('p',portrait?'Ajoute le portrait de ton compagnon.':'Les photos ajoutées à tes sorties apparaîtront ici.','muted'));
    } catch(error) {if(!signal.aborted)status.textContent=error.message;}
  }
  const header=make('div','','photo-heading');
  header.append(make('h2',portrait?'Portrait':album?'Souvenirs de balade':'Photos de la sortie'));
  if(!album) header.append(add,picker);
  root.replaceChildren(header,make('p','Photos conservées dans ce navigateur.','muted'),status,grid,more);
  refresh();
  return ()=>{life.abort();urls.clear();dialog.remove();};
}
