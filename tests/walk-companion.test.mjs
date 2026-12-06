import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createDogMotion} from '../dist/walk-companion.js';
import {GLTFLoader} from '../dist/vendor/three/GLTFLoader.js';
import {Box3,Group,Vector3} from '../dist/vendor/three/three.module.min.js';

test('the Tripo dog bends its rig for the sit and returns to a standing pose', async () => {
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
  pose(6);
  assert.ok(root.position.y<restY-.1);
  pose(11.25);
  assert.equal(root.position.y,restY);
  assert.ok(stage.position.y>.18);
  dog.traverse(node=>assert.ok(node.getWorldPosition(new Vector3()).toArray().every(Number.isFinite)));
});
