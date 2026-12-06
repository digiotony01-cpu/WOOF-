import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {GLTFLoader} from '../dist/vendor/three/GLTFLoader.js';
import {AnimationMixer,Vector3} from '../dist/vendor/three/three.module.min.js';

test('Moka uses a baked quadruped clip with alternating paws, body travel and a rigid skull', async () => {
  // Node has no image decoder. The geometry, skin and clip still pass through the browser's real loader.
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  const bytes=await readFile(new URL('../dist/models/moka-rig.glb',import.meta.url));
  const {scene:dog,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const mesh=dog.getObjectByProperty('isSkinnedMesh',true);
  const body=dog.getObjectByName('Body');
  const head=dog.getObjectByName('Head');
  assert.equal(mesh.skeleton.bones.length,24);
  assert.equal(animations.length,1);
  assert.equal(animations[0].duration,16);
  const mixer=new AnimationMixer(dog);
  mixer.clipAction(animations[0]).play();
  const feet=['Front_L','Front_R','Rear_L','Rear_R'].map(name=>dog.getObjectByName(name+'_paw'));
  const position=mesh.geometry.attributes.position;
  const joints=mesh.geometry.attributes.skinIndex;
  const headIndex=mesh.skeleton.bones.indexOf(head);
  const skull=[];
  for(let i=0;i<position.count;i++) {
    if(position.getY(i)>.52&&position.getX(i)<-.29) {
      assert.equal(joints.getX(i),headIndex);
      assert.equal(mesh.geometry.attributes.skinWeight.getX(i),1);
      skull.push(i);
    }
  }
  assert.ok(skull.length>100);
  const distance=()=>mesh.getVertexPosition(skull[1],new Vector3())
    .distanceTo(mesh.getVertexPosition(skull.at(-1),new Vector3()));
  mixer.setTime(0);
  dog.updateMatrixWorld(true);
  const before=distance();
  const rest=feet.map(foot=>foot.getWorldPosition(new Vector3()).y);
  const lifts=new Set();
  for(let t=2.2;t<3.4;t+=.04) {
    mixer.setTime(t);
    dog.updateMatrixWorld(true);
    feet.forEach((foot,index)=>{
      if(foot.getWorldPosition(new Vector3()).y>rest[index]+.007) lifts.add(index);
    });
  }
  assert.equal(lifts.size,4);
  mixer.setTime(6);
  dog.updateMatrixWorld(true);
  assert.ok(body.position.x<-.25);
  assert.ok(Math.abs(distance()-before)<1e-5);
  mixer.setTime(8.8);
  assert.ok(body.position.y<-.055);
  mixer.setTime(15);
  assert.ok(Math.abs(body.position.x)<1e-4);
  assert.ok(Math.abs(body.position.y)<1e-4);
});
