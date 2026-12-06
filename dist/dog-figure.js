import {
  AmbientLight,DirectionalLight,Group,HemisphereLight,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,OrthographicCamera,Scene,SphereGeometry,WebGLRenderer,
} from './vendor/three/three.module.min.js';

const coats={
  sun:['#c6834c','#8f5134','#fff0d6'],
  moss:['#ceaa74','#8e633c','#fff0d0'],
  lilac:['#a29098','#665b70','#f8e5e5'],
  coral:['#ce764d','#a34431','#ffe7cc'],
  blue:['#8499aa','#42596c','#edf0e3'],
};
const tau=2*Math.PI;

export function mountDogFigure(container,{color='sun',reducedMotion}={}) {
  const canvas=document.createElement('canvas');
  canvas.setAttribute('aria-hidden','true');
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  if(!context) return;
  const renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:true});
  renderer.setPixelRatio(Math.min(1.75,window.devicePixelRatio||1));
  renderer.setSize(112,112,false);
  renderer.setClearColor(0,0);
  const scene=new Scene();
  const camera=new OrthographicCamera(-1.72,1.72,1.72,-1.72,.1,30);
  camera.position.set(0,3.8,7.4);
  camera.lookAt(0,1,0);
  scene.add(new HemisphereLight('#fff8e4','#726b88',2.2),new AmbientLight('#f8ebdd',.22));
  const sun=new DirectionalLight('#fff3d4',2.5);
  sun.position.set(-4,7,5);
  scene.add(sun);
  const rim=new DirectionalLight('#c2edff',1.25);
  rim.position.set(3,3,-4);
  scene.add(rim);

  const geometry=new SphereGeometry(1,18,14);
  const materials=[];
  function material(color,roughness=.85) {
    const surface=new MeshStandardMaterial({color,roughness});
    materials.push(surface);
    return surface;
  }
  const [main,trim,muzzle]=coats[color]??coats.sun;
  const coat=material(main),ears=material(trim),cream=material(muzzle);
  const nose=material('#332329',.48),eyes=material('#251f2b',.36),glint=material('#fff3df',.25);
  const collar=material('#388574',.7),tag=material('#f9b951',.42);
  function part(parent,surface,position,scale) {
    const mesh=new Mesh(geometry,surface);
    mesh.position.set(...position);
    mesh.scale.set(...scale);
    parent.add(mesh);
    return mesh;
  }
  function joint(parent,x,y,z) {
    const group=new Group();
    group.position.set(x,y,z);
    parent.add(group);
    return group;
  }
  const root=joint(scene,0,0,0);
  const body=joint(root,0,.92,0);
  part(body,coat,[0,0,-.15],[.52,.47,.74]);
  part(body,cream,[0,.02,.37],[.395,.40,.34]);
  const head=joint(body,0,.47,.62);
  part(head,coat,[0,.04,0],[.57,.51,.47]);
  part(head,collar,[0,-.315,-.095],[.41,.10,.335]);
  part(head,tag,[0,-.375,.235],[.095,.10,.038]);
  part(head,cream,[0,-.14,.33],[.395,.272,.325]);
  part(head,cream,[0,.24,.374],[.114,.207,.057]);
  part(head,nose,[0,-.064,.617],[.136,.09,.093]);
  part(head,nose,[0,-.219,.59],[.079,.024,.033]);
  const floppy=[];
  for(const side of [-1,1]) {
    part(head,eyes,[side*.237,.09,.367],[.079,.093,.071]);
    part(head,glint,[side*.237-.017,.12,.424],[.021,.025,.014]);
    const ear=joint(head,side*.463,.185,.002);
    part(ear,ears,[side*.075,-.217,.01],[.153,.325,.172]);
    floppy.push(ear);
  }

  const legs=[];
  for(const z of [.32,-.61]) for(const side of [-1,1]) {
    const leg=joint(body,side*.31,-.23,z);
    part(leg,coat,[0,-.295,0],[.152,.333,.158]);
    part(leg,cream,[0,-.537,.066],[.171,.119,.205]);
    legs.push(leg);
  }
  const tail=joint(body,0,.196,-.746);
  part(tail,coat,[0,.126,-.237],[.135,.13,.32]).rotation.x=.45;
  part(tail,cream,[0,.249,-.433],[.138,.118,.181]).rotation.x=.52;
  for(const [scale,opacity] of [[.64,.10],[.51,.13]]) {
    const shadow=new MeshBasicMaterial({color:'#162631',transparent:true,opacity,depthWrite:false});
    materials.push(shadow);
    part(root,shadow,[0,.015,-.03],[scale,.016,scale*1.48]);
  }

  let heading=-.47,target=heading,started=0,until=0,pace=0,frame,lastPaint=0,destroyed=false;
  const draw=()=>{
    root.rotation.y=heading;
    renderer.render(scene,camera);
  };
  function animate(now) {
    frame=undefined;
    if(destroyed) return;
    const delta=target-heading;
    if(now-lastPaint>=24) {
      lastPaint=now;
      heading+=Math.atan2(Math.sin(delta),Math.cos(delta))*.25;
      const step=Math.sin((now-started)*(7+pace*3.2)/1000);
      const strength=Math.min(1,Math.max(0,(until-now)/190))*Math.min(1,.4+pace*.46);
      legs.forEach((leg,index)=>{leg.rotation.x=step*strength*(index===0||index===3 ? .62 : -.62);});
      body.position.y=.92+Math.abs(step)*.047*strength;
      head.rotation.x=-step*.053*strength;
      tail.rotation.y=Math.sin(now/111)*.36*strength;
      floppy.forEach((ear,index)=>{ear.rotation.z=(index?1:-1)*(.18+.11*Math.abs(step)*strength);});
      draw();
    }
    if(now<until||Math.abs(Math.atan2(Math.sin(delta),Math.cos(delta)))>.035) {
      frame=requestAnimationFrame(animate);
    } else {
      heading=target;
      draw();
    }
  }
  function pose(bearing,speed=0,animateMotion=true) {
    if(destroyed) return;
    if(Number.isFinite(bearing)) target=Math.PI-bearing*tau/360;
    if(reducedMotion?.()||!animateMotion||document.hidden) {
      if(frame!==undefined) cancelAnimationFrame(frame);
      frame=undefined;
      started=until=0;
      heading=target;
      body.position.y=.92;
      head.rotation.x=tail.rotation.y=0;
      legs.forEach(leg=>{leg.rotation.x=0;});
      draw();
      return;
    }
    if(speed>0) {
      const now=performance.now();
      if(now>=until) started=now;
      pace=speed;
      until=now+1200;
    }
    if(frame===undefined&&(speed>0||Math.abs(Math.atan2(Math.sin(target-heading),Math.cos(target-heading)))>.035)) {
      frame=requestAnimationFrame(animate);
    }
  }
  function destroy(release=true) {
    if(destroyed) return;
    destroyed=true;
    if(frame!==undefined) cancelAnimationFrame(frame);
    canvas.removeEventListener('webglcontextlost',lost);
    geometry.dispose();
    materials.forEach(surface=>surface.dispose());
    renderer.dispose();
    if(release) renderer.forceContextLoss();
    canvas.remove();
    delete container.dataset.ready;
  }
  const lost=()=>destroy(false);
  floppy.forEach((ear,index)=>{ear.rotation.z=(index?1:-1)*.18;});
  canvas.addEventListener('webglcontextlost',lost,{once:true});
  draw();
  container.append(canvas);
  container.dataset.ready='';
  return {pose,destroy};
}
