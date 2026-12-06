import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {GLTFLoader} from '../dist/vendor/three/GLTFLoader.js';
import {AnimationMixer,Vector3} from '../dist/vendor/three/three.module.min.js';

test('Moka bows, sits and curls up without travelling or deforming its skull', async () => {
  // Node has no image decoder. The geometry, skin and clip still pass through the browser's real loader.
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  const bytes=await readFile(new URL('../dist/models/moka-companion.glb',import.meta.url));
  const {scene:dog,animations}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const mesh=dog.getObjectByProperty('isSkinnedMesh',true);
  const body=dog.getObjectByName('Body');
  const head=dog.getObjectByName('Head');
  assert.equal(mesh.skeleton.bones.length,24);
  assert.equal(animations.length,2);
  const walking=animations.find(clip=>clip.name==='Marche');
  assert.equal(walking.duration,1);
  assert.equal(animations[0].duration,22);
  const mixer=new AnimationMixer(dog);
  mixer.clipAction(animations[0]).play();
  const chest=dog.getObjectByName('Chest');
  const hips=dog.getObjectByName('Hips');
  const tail=dog.getObjectByName('Tail_middle');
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
  const uprightChest=chest.getWorldPosition(new Vector3()).y;
  const uprightHips=hips.getWorldPosition(new Vector3()).y;
  mixer.setTime(4.5);
  dog.updateMatrixWorld(true);
  assert.ok(chest.getWorldPosition(new Vector3()).y<uprightChest-.12);
  assert.ok(hips.getWorldPosition(new Vector3()).y>uprightHips-.09);
  mixer.setTime(9);
  dog.updateMatrixWorld(true);
  assert.ok(hips.getWorldPosition(new Vector3()).y<uprightHips-.08);
  mixer.setTime(15);
  dog.updateMatrixWorld(true);
  assert.ok(chest.getWorldPosition(new Vector3()).y<uprightChest-.20);
  assert.ok(tail.rotation.y>.6);
  assert.ok(Math.abs(distance()-before)<1e-5);
  mixer.setTime(20);
  dog.updateMatrixWorld(true);
  assert.ok(Math.abs(chest.getWorldPosition(new Vector3()).y-uprightChest)<.005);
  for(let t=0;t<22;t+=.1) {
    mixer.setTime(t);
    assert.ok(Math.abs(body.position.x)+Math.abs(body.position.z)<1e-6);
  }
  mixer.stopAllAction();
  const walk=mixer.clipAction(walking);
  walk.play();
  const front=dog.getObjectByName('Front_L_paw');
  const rear=dog.getObjectByName('Rear_L_paw');
  const sample=(paw,t)=>{
    mixer.setTime(t);
    dog.updateMatrixWorld(true);
    return paw.getWorldPosition(new Vector3());
  };
  assert.ok(sample(front,.62).distanceTo(sample(front,.12))>.025);
  assert.ok(sample(rear,.81).y-sample(rear,.4).y>.012);
  for(const time of [0,.25,.5,.75]) {
    mixer.setTime(time);
    assert.ok(Math.abs(body.position.x)+Math.abs(body.position.z)<1e-6);
  }
});
