import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createDogMotion} from '../dist/walk-companion.js';
import {GLTFLoader} from '../dist/vendor/three/GLTFLoader.js';
import {Box3,Group,Vector3} from '../dist/vendor/three/three.module.min.js';

test('the Tripo dog walks with alternating paw lifts, sniffs, sits and returns to its starting pose', async () => {
  // Node has no image decoder. The geometry and rig still pass through the browser's real loader.
  globalThis.self=globalThis;
  globalThis.createImageBitmap=async()=>({width:1,height:1});
  const bytes=await readFile(new URL('../dist/models/moka.glb',import.meta.url));
  const {scene:dog}=await new GLTFLoader().parseAsync(Uint8Array.from(bytes).buffer,'');
  const stage=new Group();
  stage.add(dog);
  const bounds=new Box3().setFromObject(dog,true);
  assert.ok(bounds.max.y-bounds.min.y>.5);
  const pose=createDogMotion(dog,stage);
  const tail=dog.getObjectByName('tripoTail_0');
  const root=dog.getObjectByName('tripoRoot');
  const restY=root.position.y;
  const tailRest=tail.quaternion.clone();
  pose(.2);
  assert.ok(tail.quaternion.angleTo(tailRest)>.1);
  const paws=['tripo0_Left_Limb_5','tripo0_Right_Limb_5','tripo1_Left_Limb_3','tripo1_Right_Limb_2']
    .map(name=>dog.getObjectByName(name));
  const baseline=paws.map(paw=>paw.getWorldPosition(new Vector3()).y);
  const lifts=new Set();
  for(let time=4;time<5.2;time+=.035) {
    pose(time);
    assert.ok(Math.hypot(stage.position.x,stage.position.z)>.15);
    paws.forEach((paw,index)=>{
      if(paw.getWorldPosition(new Vector3()).y-baseline[index]>.07) lifts.add(index);
    });
  }
  assert.equal(lifts.size,4);
  pose(12.8);
  assert.ok(root.position.y<restY-.025);
  pose(16);
  assert.ok(root.position.y<restY-.1);
  pose(20);
  assert.equal(root.position.y,restY);
  assert.ok(Math.abs(stage.position.x)+Math.abs(stage.position.z)<1e-6);
  dog.traverse(node=>assert.ok(node.getWorldPosition(new Vector3()).toArray().every(Number.isFinite)));
});
