import {PHOTO_ACCEPT,addPhoto,listPhotos,deletePhoto,sharePhoto,createPhotoUrls} from './photo-store.js?v=48';
import {mountPhotoCamera} from './photo-camera.js?v=48';

import {playCue,reveal} from './feedback.js?v=48';

const pageSize=24;
const date=new Intl.DateTimeFormat('fr-FR',{dateStyle:'medium'});
const make=(tag,text,classes) => {
  const node=document.createElement(tag);
  if(text) node.textContent=text;
  if(classes) node.className=classes;
  return node;
};

export function mountPhotos(root,{scope,dogId,walkId,portrait=false,album=false,selectPhotos,beforeWalk=false,storyForPhoto,onSaveMessage}) {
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
  let renderId=0, visible=beforeWalk?2:pageSize, items=[];
  function button(label,fn,kind='outline') {
    const item=make('button',label,'button '+kind);
    item.type='button';
    item.addEventListener('click',fn,{signal});
    return item;
  }
  const add=button(portrait?'Choisir un portrait':beforeWalk?'Galerie':'Choisir des photos',()=>picker.click(),portrait?'primary':'outline');
  const controls=make('div','','photo-actions');
  const camera=walkId&&!portrait&&!album?button('Prendre une photo',mountPhotoCamera({attach:controls,signal,save,openGallery:()=>picker.click()}),beforeWalk?'bright':'primary'):null;
  if(camera) {
    camera.setAttribute('data-photo-camera','');
    const icon=make('img','','photo-capture-icon');
    icon.src='icons/camera.svg';
    icon.alt='';
    camera.prepend(icon);
    controls.append(camera);
  }
  controls.append(add,picker);
  const more=button('Afficher plus de photos',()=>{
    const first=grid.children.length;
    visible+=pageSize;
    appendPhotos(first);
    grid.children[first]?.focus();
  },'outline photo-more');
  more.hidden=true;
  picker.addEventListener('change',()=>{
    const files=Array.from(picker.files);
    picker.value='';
    save(files);
  },{signal});
  async function save(files) {
    if(!files.length||add.disabled||signal.aborted) return;
    root.toggleAttribute('data-photo-saving',true);
    add.disabled=true;
    if(camera) camera.disabled=true;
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
    await refresh();
    if(signal.aborted) return;
    root.removeAttribute('data-photo-saving');
    add.disabled=false;
    if(camera) camera.disabled=false;
    if(saved) {
      reveal(grid,{distance:4});
      playCue('saved');
    }
    status.textContent=errors.join(' ')||(saved===1?'Photo enregistrée sur cet appareil.':'Photos enregistrées sur cet appareil.');
    onSaveMessage?.(status.textContent);
  }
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
    const createStory=storyForPhoto?.(photo);
    if(createStory) actions.append(button('Créer une story avec cette photo',()=>{
      dialog.close();
      createStory();
    },'primary'));
    actions.append(button('Partager ou télécharger',async()=>{
      try {await sharePhoto(photo);} catch(error) {message.textContent=error.message;}
    },createStory?'outline':'primary'),button('Supprimer',()=>{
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
      items=selectPhotos?stored.filter(selectPhotos):album?stored.filter(item=>item.walkId!==null):stored;
      urls.clear();
      grid.replaceChildren();
      appendPhotos();
      if(!items.length&&!beforeWalk) grid.append(make('p',portrait?'Ajoute le portrait de ton compagnon.':'Les photos ajoutées à tes sorties apparaîtront ici.','muted'));
    } catch(error) {if(!signal.aborted)status.textContent=error.message;}
  }
  const header=make('div','','photo-heading');
  header.append(make('h2',portrait?'Portrait':album?'Souvenirs de balade':beforeWalk?'Appareil photo':'Photos de la sortie'));
  if(!album) header.append(controls);
  const caption=beforeWalk?'Les photos vont dans ton album et rejoignent ta prochaine balade GPS.':'Photos conservées dans ce navigateur.';
  root.replaceChildren(header,make('p',caption,'muted'),status,grid,more);
  refresh();
  return ()=>{life.abort();urls.clear();dialog.remove();};
}
