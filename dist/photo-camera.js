export function mountPhotoCamera({attach,signal,save,openGallery}) {
  const nativeAndroid=window.Capacitor?.getPlatform?.()==='android';
  const picker=document.createElement('input');
  picker.type='file';
  picker.accept='image/*';
  picker.setAttribute('capture','environment');
  picker.hidden=true;
  attach.append(picker);
  picker.addEventListener('change',()=>{
    const file=picker.files[0];
    picker.value='';
    if(file) save([file]);
  },{signal});

  const dialog=document.createElement('dialog');
  dialog.className='photo-camera';
  dialog.setAttribute('aria-label','Appareil photo');
  dialog.innerHTML=`<div class="dialog-head"><h2>Appareil photo</h2><button class="button outline" type="button" data-camera-close>Fermer</button></div>
    <video autoplay muted playsinline aria-label="Aperçu de la caméra" hidden></video>
    <p class="muted" role="status"></p>
    <div class="actions">
      <button class="button primary" type="button" data-camera-shot disabled>Capturer</button>
      <button class="button outline" type="button" data-camera-system hidden>Ouvrir la caméra du téléphone</button>
      <button class="button outline" type="button" data-camera-gallery>Choisir une photo</button>
    </div>`;
  document.body.append(dialog);
  const video=dialog.querySelector('video');
  const shot=dialog.querySelector('[data-camera-shot]');
  const system=dialog.querySelector('[data-camera-system]');
  const status=dialog.querySelector('[role="status"]');
  let stream, request=0, snapping=false;

  function release() {
    request++;
    stream?.getTracks().forEach(track=>track.stop());
    stream=undefined;
    video.srcObject=null;
    video.hidden=true;
    shot.disabled=true;
    snapping=false;
  }

  function close() {
    release();
    if(dialog.open) dialog.close();
  }

  async function open() {
    if(dialog.open||signal.aborted) return;
    if(nativeAndroid||!navigator.mediaDevices?.getUserMedia) {
      picker.click();
      return;
    }
    release();
    const current=++request;
    status.textContent='Ouverture de la caméra…';
    shot.hidden=false;
    system.hidden=true;
    dialog.showModal();
    try {
      const source=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
      if(current!==request||!dialog.open||signal.aborted||document.hidden) {
        source.getTracks().forEach(track=>track.stop());
        if(current===request) close();
        return;
      }
      stream=source;
      video.hidden=false;
      video.srcObject=source;
      await video.play();
      if(current===request) status.textContent='';
    } catch(error) {
      if(current!==request||!dialog.open) return;
      release();
      shot.hidden=true;
      system.hidden=false;
      status.textContent=error.name==='NotAllowedError'?'Autorise l’appareil photo dans ton navigateur, ou utilise la caméra du téléphone.':'La caméra intégrée est indisponible. Tu peux utiliser la caméra du téléphone.';
    }
  }

  video.addEventListener('loadeddata',()=>{shot.disabled=!stream||!video.videoWidth||!video.videoHeight;},{signal});
  dialog.querySelector('[data-camera-close]').addEventListener('click',close,{signal});
  dialog.addEventListener('cancel',release,{signal});
  dialog.addEventListener('close',()=>{if(!dialog.open) release();},{signal});
  dialog.querySelector('[data-camera-gallery]').addEventListener('click',()=>{close();openGallery();},{signal});
  system.addEventListener('click',()=>{close();picker.click();},{signal});
  document.addEventListener('visibilitychange',()=>{if(stream&&document.hidden) close();},{signal});
  shot.addEventListener('click',async()=>{
    if(snapping||!stream||!video.videoWidth||!video.videoHeight) return;
    snapping=true;
    shot.disabled=true;
    const current=request;
    try {
      const canvas=document.createElement('canvas');
      const scale=Math.min(1,1600/Math.max(video.videoWidth,video.videoHeight));
      canvas.width=Math.max(1,Math.round(video.videoWidth*scale));
      canvas.height=Math.max(1,Math.round(video.videoHeight*scale));
      const context=canvas.getContext('2d');
      if(!context) throw new Error('Impossible de prendre cette photo.');
      context.drawImage(video,0,0,canvas.width,canvas.height);
      const file=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
      if(current!==request||!dialog.open||signal.aborted) return;
      if(!file?.size) throw new Error('Impossible de prendre cette photo.');
      close();
      save([file]);
    } catch(error) {
      if(current===request&&dialog.open) {status.textContent=error.message;shot.disabled=false;}
    } finally {snapping=false;}
  },{signal});
  signal.addEventListener('abort',()=>{close();dialog.remove();},{once:true});
  return open;
}
