import {
  AnimationMixer, Box3, CircleGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  Scene, Vector3, WebGLRenderer,
} from './vendor/three/three.module.min.js';
import {GLTFLoader} from './vendor/three/GLTFLoader.js';

const defaultAngle = -.95;
const modelUrl = new URL('./models/moka-companion.glb', import.meta.url);

function makePark(scene) {
  const materials = {
    moss: new MeshStandardMaterial({color:0x84a35d, roughness:1}),
    grass: new MeshStandardMaterial({color:0xa8bc6f, roughness:1}),
    earth: new MeshStandardMaterial({color:0x8e6951, roughness:1}),
    leaf: new MeshStandardMaterial({color:0x587a4a, roughness:1, flatShading:true}),
    sage: new MeshStandardMaterial({color:0x799a58, roughness:1, flatShading:true}),
    stone: new MeshStandardMaterial({color:0xb5b29a, roughness:1, flatShading:true}),
    bloom: new MeshStandardMaterial({color:0xffe6a9, roughness:1, flatShading:true}),
  };
  const pebble = new IcosahedronGeometry(1, 0);
  const shrub = new IcosahedronGeometry(1, 1);
  function add(geometry,material,x,y,z,sx=1,sy=1,sz=1) {
    const mesh = new Mesh(geometry,material);
    mesh.position.set(x,y,z);
    mesh.scale.set(sx,sy,sz);
    scene.add(mesh);
    return mesh;
  }
  add(new CylinderGeometry(1.48,1.35,.17,64),materials.earth,0,-.157,0,1,1,.84);
  add(new CylinderGeometry(1.5,1.48,.105,64),materials.moss,0,-.027,0,1,1,.84);
  add(new CylinderGeometry(1.41,1.46,.06,64),materials.grass,0,.005,0,1,1,.82);

  const shrubs = [[1.14,-.3,.24],[-1.13,.37,.21],[.84,.77,.19],[-.66,-.83,.24]];
  for(const [x,z,r] of shrubs) {
    add(shrub,materials.leaf,x,r*.62,z,r,r*.75,r*.83);
    add(shrub,materials.sage,x+r*.57,r*.37,z+.07,r*.52,r*.44,r*.54);
  }
  for(const [x,z,s] of [[-.94,-.58,.13],[.93,.35,.1],[-.43,.95,.1],[.24,-1.06,.08],[1.27,.14,.08]]) {
    add(pebble,materials.stone,x,s*.42,z,s,s*.48,s*.78).rotation.y=x*3;
  }
  for(const [x,z] of [[.9,-.6],[-.99,.51],[.46,.91],[-.77,-.68],[1.12,.45],[-1.28,-.04]]) {
    for(let i=0;i<3;i++) {
      const fx=x+.055*i, fz=z+Math.sin(i*2)*.07, y=.075+i*.022;
      add(pebble,materials.leaf,fx,y/2+.03,fz,.011,y/2,.01);
      add(pebble,materials.bloom,fx,y+.03,fz,.033,.024,.031);
    }
  }
}

function freeScene(scene) {
  const assets=new Set();
  scene.traverse(node=>{
    if(node.geometry) assets.add(node.geometry);
    if(node.skeleton) assets.add(node.skeleton);
    if(node.material) for(const material of [node.material].flat()) {
      assets.add(material);
      for(const value of Object.values(material)) if(value?.isTexture) assets.add(value);
    }
  });
  const images=new Set();
  for(const asset of assets) {
    if(asset.isTexture&&asset.image?.close) images.add(asset.image);
    asset.dispose();
  }
  for(const image of images) image.close();
}

export async function mountWalkCompanion(host,signal) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context||signal.aborted) return;
  const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(1.65,devicePixelRatio||1));
  renderer.setClearColor(0,0);
  const scene=new Scene();
  const camera=new OrthographicCamera(-2,2,1.6,-1.6,.1,30);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let angle=defaultAngle,elevation=.34, frame=0, mixer, updateShadow, active=true, freed=false, pointer, before;
  const light=new DirectionalLight(0xfff0d7,2.1);
  light.position.set(-5,7,3);
  const rim=new DirectionalLight(0xffecd0,1);
  rim.position.set(4,4,-3);
  scene.add(new HemisphereLight(0xfffcf4,0x899aa0,1.65),light,rim);
  makePark(scene);

  function render() {
    const radius=7;
    camera.position.set(Math.sin(angle)*radius,Math.sin(elevation)*radius+1,Math.cos(angle)*radius);
    camera.lookAt(0,.72,0);
    renderer.render(scene,camera);
  }
  function resize() {
    const {clientWidth:width,clientHeight:height}=host;
    if(!width||!height) return;
    renderer.setSize(width,height,false);
    const half=Math.max(1.48,1.58*height/width);
    camera.top=half;
    camera.bottom=-half;
    camera.left=-half*width/height;
    camera.right=half*width/height;
    camera.updateProjectionMatrix();
    render();
  }

  function tick(now) {
    frame=0;
    if(!active||document.hidden||reduced.matches) {before=undefined;return;}
    const delta=before===undefined?0:Math.min(.05,(now-before)/1000);
    before=now;
    mixer?.update(delta);
    updateShadow?.();
    render();
    frame=requestAnimationFrame(tick);
  }
  function syncMotion() {
    if(!frame&&active&&!document.hidden&&!reduced.matches) frame=requestAnimationFrame(tick);
  }

  const resizeObserver=new ResizeObserver(resize);
  function cleanup() {
    if(freed) return;
    freed=true;
    active=false;
    cancelAnimationFrame(frame);
    resizeObserver.disconnect();
    mixer?.stopAllAction();
    freeScene(scene);
    renderer.dispose();
    renderer.forceContextLoss();
  }
  signal.addEventListener('abort',cleanup,{once:true});
  let gltf;
  try {gltf=await new GLTFLoader().loadAsync(modelUrl.href);}
  catch {cleanup();return;}
  if(!active) {freeScene(gltf.scene);return;}
  const dog=gltf.scene;
  const bounds=new Box3().setFromObject(dog,true);
  const center=bounds.getCenter(new Vector3());
  const scale=1.36/(bounds.max.y-bounds.min.y);
  dog.scale.multiplyScalar(scale);
  dog.position.set(-center.x*scale,-bounds.min.y*scale,-center.z*scale);
  const dogStage=new Group();
  dogStage.add(dog);
  scene.add(dogStage);
  if(gltf.animations.length) {
    mixer=new AnimationMixer(dog);
    mixer.clipAction(gltf.animations[0]).play();
    mixer.update(0);
  }
  dogStage.position.y=.019;

  const shadow=new Mesh(new CircleGeometry(.83,32),new MeshBasicMaterial({color:0x526447,transparent:true,opacity:.2,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.scale.y=.35;
  shadow.position.y=.037;
  scene.add(shadow);
  const body=dog.getObjectByName('Body');
  if(body) {
    const current=new Vector3();
    const base=body.getWorldPosition(new Vector3());
    updateShadow=()=>{
      body.getWorldPosition(current);
      shadow.position.x=current.x-base.x;
      shadow.position.z=current.z-base.z;
    };
  }
  host.prepend(canvas);
  host.dataset.ready='';
  host.tabIndex=0;
  host.setAttribute('aria-label','Moka en 3D. Utilise les flèches pour tourner autour du chien.');
  resizeObserver.observe(host);
  resize();
  syncMotion();
  reduced.addEventListener('change',syncMotion,{signal});
  document.addEventListener('visibilitychange',syncMotion,{signal});
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    delete host.dataset.ready;
    canvas.remove();
    host.removeAttribute('tabindex');
    host.removeAttribute('aria-label');
    cleanup();
  },{signal});
  host.addEventListener('pointerdown',event=>{
    if(event.button!==0||pointer) return;
    pointer={id:event.pointerId,x:event.clientX,y:event.clientY};
    host.setPointerCapture(event.pointerId);
  },{signal});
  host.addEventListener('pointermove',event=>{
    if(pointer?.id!==event.pointerId) return;
    angle-=(event.clientX-pointer.x)*.012;
    elevation=MathUtils.clamp(elevation+(event.clientY-pointer.y)*.005,.12,1.03);
    pointer.x=event.clientX;
    pointer.y=event.clientY;
    render();
  },{signal});
  host.addEventListener('lostpointercapture',()=>{pointer=undefined;},{signal});
  host.addEventListener('keydown',event=>{
    const rotations={ArrowLeft:[-.2,0],ArrowRight:[.2,0],ArrowUp:[0,.1],ArrowDown:[0,-.1],Home:[0,0]};
    const rotation=rotations[event.key];
    if(!rotation) return;
    event.preventDefault();
    angle=event.key==='Home'?defaultAngle:angle+rotation[0];
    elevation=event.key==='Home'?.34:MathUtils.clamp(elevation+rotation[1],.12,1.03);
    render();
  },{signal});
}

export function mountMokaMarker(host,reducedMotion) {
  const life=new AbortController();
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context) return;
  const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setSize(160,160,false);
  renderer.setClearColor(0,0);
  const scene=new Scene();
  const camera=new OrthographicCamera(-.63,.63,.63,-.63,.1,15);
  camera.position.set(0,3.8,4.2);
  camera.lookAt(0,.27,0);
  camera.updateMatrixWorld();
  const ground=50*(1+new Vector3().project(camera).y);
  const light=new DirectionalLight(0xffeed2,2.4);
  light.position.set(-4,6,3);
  scene.add(new HemisphereLight(0xfff8ec,0x829790,1.8),light);
  const body=new Group();
  scene.add(body);
  let frame=0, mixer, walk, heading, pace=0, until=0, before;
  function paint() {
    renderer.render(scene,camera);
  }
  function tick(now) {
    frame=0;
    if(document.hidden||life.signal.aborted) {before=undefined;return;}
    if(now>=until||reducedMotion()) {
      if(walk?.isRunning()) {walk.stop();mixer.update(0);}
      before=undefined;
      paint();
      return;
    }
    const dt=before===undefined?0:Math.min(.045,(now-before)/1000);
    before=now;
    mixer.update(dt);
    paint();
    frame=requestAnimationFrame(tick);
  }
  function pose(bearing,speed,animate=true) {
    if(Number.isFinite(bearing)) heading=bearing;
    pace=animate&&Number.isFinite(speed)?speed:0;
    if(!walk) return;
    body.rotation.y=heading===undefined?-.49:-MathUtils.degToRad(heading+90);
    if(pace>.24&&!reducedMotion()&&!document.hidden) {
      until=performance.now()+MathUtils.clamp(460+pace*145,500,850);
      walk.timeScale=MathUtils.clamp(pace,.7,1.85);
      if(!walk.isRunning()) walk.reset().play();
      if(!frame) frame=requestAnimationFrame(tick);
    } else {
      until=0;
      walk.stop();
      mixer.update(0);
    }
    paint();
  }
  function destroy() {
    if(life.signal.aborted) return;
    life.abort();
    cancelAnimationFrame(frame);
    mixer?.stopAllAction();
    freeScene(scene);
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
    delete host.dataset.ready;
  }
  void new GLTFLoader().loadAsync(modelUrl.href).then(gltf=>{
    if(life.signal.aborted||!host.isConnected) {freeScene(gltf.scene);destroy();return;}
    const dog=gltf.scene;
    const bounds=new Box3().setFromObject(dog,true);
    const center=bounds.getCenter(new Vector3());
    dog.position.set(-center.x,-bounds.min.y,-center.z);
    const clip=gltf.animations.find(item=>item.name==='Marche');
    if(!clip) {freeScene(dog);destroy();return;}
    body.add(dog);
    mixer=new AnimationMixer(dog);
    walk=mixer.clipAction(clip);
    host.style.setProperty('--dog-ground',ground+'%');
    host.append(canvas);
    host.dataset.ready='';
    pose(heading,pace);
  }).catch(destroy);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();destroy();},{signal:life.signal});
  return {pose,destroy};
}
