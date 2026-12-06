import {
  Box3, CircleGeometry, CylinderGeometry, DirectionalLight, Group, HemisphereLight,
  IcosahedronGeometry, MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, OrthographicCamera,
  Quaternion, Scene, Vector3, WebGLRenderer,
} from './vendor/three/three.module.min.js';
import {GLTFLoader} from './vendor/three/GLTFLoader.js';

const up = new Vector3(0, 1, 0);
const sideways = new Vector3(0, 0, 1);
const defaultAngle = -1.02;
const modelUrl = new URL('./models/moka.glb', import.meta.url);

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

export function createDogMotion(dog,parked) {
  const joints=new Map();
  dog.traverse(node=>{if(node.isBone) joints.set(node.userData.name??node.name,node);});
  const getBone=name=>joints.get('tripo::'+name);
  const root=getBone('Root');
  if(!root) return ()=>{};
  dog.updateMatrixWorld(true);
  const start=root.position.clone();
  function joint(name,axis) {
    const bone=getBone(name);
    if(!bone) return ()=>{};
    const rest=bone.quaternion.clone();
    const local=axis.clone().applyQuaternion(bone.getWorldQuaternion(new Quaternion()).invert());
    const rotation=new Quaternion();
    return angle=>bone.quaternion.copy(rest).multiply(rotation.setFromAxisAngle(local,angle));
  }
  const pitch=joint('Root',sideways);
  const head=joint('Head_0',up);
  const tilt=joint('Head_1',sideways);
  const tail=joint('Tail_0',up);
  const tip=joint('Tail_1',up);

  const legs=[
    ['0_Right_Limb_5',['0_Right_Limb_3','0_Right_Limb_2','0_Right_Limb_1']],
    ['0_Left_Limb_5',['0_Left_Limb_3','0_Left_Limb_2','0_Left_Limb_1']],
    ['1_Right_Limb_2',['1_Right_Limb_1','1_Right_Limb_0']],
    ['1_Left_Limb_3',['1_Left_Limb_2','1_Left_Limb_1','1_Left_Limb_0']],
  ].map(([end,names])=>{
    const foot=getBone(end);
    const bones=names.map(name=>getBone(name)).filter(Boolean);
    return foot&&{foot,target:foot.getWorldPosition(new Vector3()),bones:bones.map(bone=>({bone,rest:bone.quaternion.clone()}))};
  }).filter(Boolean);
  const a=new Vector3(), b=new Vector3(), pivot=new Vector3(), target=new Vector3(), turn=new Quaternion();
  function place(leg,amount) {
    target.copy(leg.target);
    for(let pass=0;pass<3;pass++) {
      for(const {bone} of leg.bones) {
        bone.getWorldPosition(pivot);
        leg.foot.getWorldPosition(a).sub(pivot).normalize();
        b.copy(target).sub(pivot).normalize();
        pivot.copy(a).cross(b);
        if(pivot.lengthSq()<1e-8) continue;
        pivot.normalize().applyQuaternion(bone.getWorldQuaternion(turn).invert());
        const angle=Math.min(.29,Math.acos(MathUtils.clamp(a.dot(b),-1,1)))*amount;
        bone.quaternion.multiply(turn.setFromAxisAngle(pivot,angle));
      }
    }
  }

  return time=>{
    const beat=time%15;
    const sit=MathUtils.smoothstep(beat,3.8,5.15)*(1-MathUtils.smoothstep(beat,7.15,8.35));
    const jump=beat>10.9&&beat<11.63?Math.sin((beat-10.9)/.73*Math.PI):0;
    for(const leg of legs) for(const {bone,rest} of leg.bones) bone.quaternion.copy(rest);
    root.position.copy(start);
    root.position.y-=sit*.12;
    pitch(-.32*sit);
    if(sit>.002) for(const leg of legs) place(leg,Math.min(1,sit*2));
    head(Math.sin(time*1.35)*.12);
    tilt(Math.sin(time*1.7)*.055+.12*sit);
    tail(Math.sin(time*8)*(.23+.1*sit));
    tip(Math.sin(time*8-.7)*.13);
    parked.position.y=.019+.19*jump;
  };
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
  let angle=defaultAngle,elevation=.43, frame=0, motion, active=true, freed=false, pointer, elapsed=0, before;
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
    elapsed+=before===undefined?0:Math.min(.05,(now-before)/1000);
    before=now;
    motion?.(elapsed);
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
  motion=createDogMotion(dog,dogStage);
  dogStage.position.y=.019;

  const shadow=new Mesh(new CircleGeometry(.83,32),new MeshBasicMaterial({color:0x526447,transparent:true,opacity:.2,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;
  shadow.scale.y=.35;
  shadow.position.y=.037;
  scene.add(shadow);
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
    elevation=event.key==='Home'?.43:MathUtils.clamp(elevation+rotation[1],.12,1.03);
    render();
  },{signal});
}
