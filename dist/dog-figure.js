import {
  AmbientLight,DirectionalLight,ExtrudeGeometry,Group,HemisphereLight,MathUtils,Mesh,MeshBasicMaterial,
  MeshStandardMaterial,OrthographicCamera,Scene,Shape,SphereGeometry,Vector3,WebGLRenderer,
} from './vendor/three/three.module.min.js';
import {shortestTurn} from './map-motion.js?v=92';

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
  renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
  renderer.setSize(160,160,false);
  renderer.setClearColor(0,0);
  const scene=new Scene();
  const camera=new OrthographicCamera(-1.45,1.45,1.45,-1.45,.1,30);
  camera.position.set(0,3.45,7.7);
  camera.lookAt(0,.98,0);
  camera.updateMatrixWorld();
  const ground=50*(1+new Vector3().project(camera).y);
  container.style.setProperty('--dog-ground',ground+'%');
  scene.add(new HemisphereLight('#fff7e2','#857080',1.65),new AmbientLight('#f8ebdd',.15));
  const sun=new DirectionalLight('#fff3d4',2.35);
  sun.position.set(-4,7,5);
  scene.add(sun);
  const rim=new DirectionalLight('#c5f3ed',1.28);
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
  const collar=material('#1d6360',.7),tag=material('#efb04e',.4);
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
  part(head,cream,[0,-.14,.33],[.395,.272,.325]);
  part(head,cream,[0,.24,.374],[.114,.207,.057]);
  part(head,nose,[0,-.064,.617],[.136,.09,.093]);
  part(head,nose,[0,-.225,.592],[.087,.025,.039]);
  const scarf=new Shape();
  scarf.moveTo(-.25,.034);
  scarf.quadraticCurveTo(0,-.055,.25,.034);
  scarf.quadraticCurveTo(.185,-.19,.035,-.285);
  scarf.quadraticCurveTo(0,-.306,-.035,-.285);
  scarf.quadraticCurveTo(-.185,-.19,-.25,.034);
  scarf.closePath();
  const scarfGeometry=new ExtrudeGeometry(scarf,{depth:.02,bevelSize:.014,bevelThickness:.014,bevelSegments:2});
  const neckerchief=new Mesh(scarfGeometry,collar);
  neckerchief.position.set(0,-.315,.338);
  neckerchief.rotation.x=.24;
  neckerchief.scale.set(1.05,1,1);
  head.add(neckerchief);
  part(neckerchief,tag,[0,-.147,.026],[.06,.06,.02]);
  part(neckerchief,cream,[0,-.147,.045],[.017,.017,.007]);
  const floppy=[],eyeParts=[];
  for(const side of [-1,1]) {
    const eye=part(head,eyes,[side*.247,.095,.379],[.09,.106,.074]);
    const sparkle=part(head,glint,[side*.247-.02,.13,.443],[.025,.027,.014]);
    eyeParts.push({eye,sparkle});
    const ear=joint(head,side*.468,.185,-.005);
    part(ear,ears,[side*.093,-.208,.005],[.171,.339,.188]);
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

  let heading=-.62,target=heading,until=0,reactUntil=0,pace=0,strength=0,phase=0,frame,lastPaint,destroyed=false;
  const draw=()=>{
    root.rotation.y=heading;
    renderer.render(scene,camera);
  };
  function position(step,stride,energy,now) {
    legs.forEach((leg,index)=>{
      const direction=index===0||index===3?1:-1;
      leg.rotation.x=step*stride*direction*.57;
      leg.position.y=-.23+Math.max(0,step*direction)*stride*.037;
    });
    body.position.y=.92+Math.abs(step)*.049*stride;
    body.rotation.z=Math.sin(phase*.5)*.032*stride;
    head.rotation.x=-step*.053*stride-energy*.036;
    head.rotation.z=energy*Math.sin(now/290)*.1;
    tail.rotation.y=Math.sin(now/121)*Math.max(.39*stride,.22*energy);
    floppy.forEach((ear,index)=>{
      const direction=index?1:-1;
      ear.rotation.z=direction*(.18+.13*Math.abs(step)*stride+.032*energy);
      ear.rotation.x=Math.sin(phase-.9)*stride*.105;
    });
    const blink=energy&&Math.max(0,1-Math.abs(reactUntil-now-330)/74);
    for(const {eye,sparkle} of eyeParts) {
      eye.scale.y=.106*(1-.82*blink);
      sparkle.visible=blink<.5;
    }
  }
  function rest() {
    if(frame!==undefined) cancelAnimationFrame(frame);
    frame=undefined;
    lastPaint=undefined;
    until=reactUntil=strength=phase=0;
    heading=target;
    position(0,0,0,0);
    draw();
  }
  function schedule() {
    if(frame===undefined) frame=requestAnimationFrame(animate);
  }
  function animate(now) {
    frame=undefined;
    if(destroyed) return;
    if(reducedMotion?.()||document.hidden) {rest();return;}
    if(lastPaint!==undefined&&now-lastPaint<24) {schedule();return;}
    const dt=lastPaint===undefined?.028:Math.min(.064,(now-lastPaint)/1000);
    lastPaint=now;
    const turn=shortestTurn(heading,target);
    const moving=now<until;
    heading+=turn*(1-Math.exp(-11*dt));
    strength=MathUtils.damp(strength,moving?Math.min(1,.44+pace*.39):0,moving?13:15,dt);
    phase+=dt*(6.6+pace*3);
    const energy=Math.max(0,Math.min(1,(reactUntil-now)/390));
    if(moving||strength>.02||energy>0||Math.abs(turn)>.006) {
      position(Math.sin(phase),strength,energy,now);
      draw();
      schedule();
    } else {
      rest();
    }
  }
  function pose(bearing,speed,animateMotion=true) {
    if(destroyed) return;
    if(Number.isFinite(bearing)) target=Math.PI-bearing*tau/360;
    if(reducedMotion?.()||!animateMotion||document.hidden) {
      rest();
      return;
    }
    if(speed>.24) {
      const now=performance.now();
      pace=speed;
      until=now+MathUtils.clamp(430+pace*115,500,800);
      reactUntil=until+430;
    } else if(speed!==undefined) {
      until=0;
    }
    if(speed>.24||strength>0||Math.abs(shortestTurn(heading,target))>.006) schedule();
  }
  const life=new AbortController();
  function destroy(release=true) {
    if(destroyed) return;
    destroyed=true;
    life.abort();
    if(frame!==undefined) cancelAnimationFrame(frame);
    geometry.dispose();
    scarfGeometry.dispose();
    materials.forEach(surface=>surface.dispose());
    renderer.dispose();
    if(release) renderer.forceContextLoss();
    canvas.remove();
    delete container.dataset.ready;
  }
  const lost=()=>destroy(false);
  position(0,0,0,0);
  canvas.addEventListener('webglcontextlost',lost,{signal:life.signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden) rest();},{signal:life.signal});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',()=>{if(reducedMotion?.()) rest();},{signal:life.signal});
  draw();
  container.append(canvas);
  container.dataset.ready='';
  if(!reducedMotion?.()&&!document.hidden) {
    reactUntil=performance.now()+1_050;
    schedule();
  }
  return {pose,destroy};
}
