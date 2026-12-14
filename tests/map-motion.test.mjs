import assert from 'node:assert/strict';
import test from 'node:test';
import {pointDistance} from '../dist/footprint.js';
import {accuracyArea,dogZoomScale,followCameraOffset,mapPose,shortestTurn} from '../dist/map-motion.js';
import {classifyFix} from '../dist/gps-session.js';

const start=1_800_000_000_000;
const fix={lat:46.2,lng:6.14,accuracy:6,t:start};

test('the dog shrinks a little at every zoom step and stays legible at the extremes',()=>{
  assert.equal(dogZoomScale(18),1);
  assert.ok(dogZoomScale(17.25)<1);
  assert.ok(dogZoomScale(18.25)>1);
  assert.ok(dogZoomScale(14)<dogZoomScale(16));
  assert.equal(dogZoomScale(1),.27);
  assert.equal(dogZoomScale(23),1.48);
});

test('the dog takes the short turn when a bearing crosses north',()=>{
  const radians=Math.PI/180;
  assert.ok(Math.abs(shortestTurn(350*radians,6*radians)-16*radians)<1e-10);
  assert.ok(Math.abs(shortestTurn(6*radians,350*radians)+16*radians)<1e-10);
});

test('the origin stays still through GPS jitter while the circle contains the latest fix uncertainty',()=>{
  const first=mapPose(undefined,fix);
  const jitter={...fix,lat:fix.lat+.000025,t:start+3_000};
  const pose=mapPose(first,jitter);
  assert.equal(pose.lat,fix.lat);
  assert.equal(pose.pace,0);
  assert.equal(pose.sensorAccuracy,6);
  assert.ok(pose.accuracy>=jitter.accuracy+pointDistance(pose,jitter));
  assert.strictEqual(mapPose(pose,fix),pose);
  const ring=accuracyArea(pose).geometry.coordinates[0];
  assert.equal(ring.length,33);
  assert.deepEqual(ring[0],ring.at(-1));
  assert.ok(Math.abs(pointDistance(pose,{lat:ring[0][1],lng:ring[0][0]})-pose.accuracy)<.01);
});

test('confirmed movement turns the dog, with no stride across interruptions',()=>{
  const first=mapPose(undefined,fix);
  const east={...fix,lng:fix.lng+.0002,t:start+10_000};
  const moving=mapPose(first,east);
  assert.equal(moving.lng,east.lng);
  assert.ok(Math.abs(moving.heading-90)<.01);
  assert.ok(moving.pace>1&&moving.pace<2);
  const gap=mapPose(moving,{...fix,lng:fix.lng+.08,t:start+14_000,gap:true});
  assert.equal(gap.pace,0);
  assert.equal(gap.heading,undefined);
  assert.equal(gap.gap,true);
});

test('a much sharper fix can correct the anchor without animating a false walk',()=>{
  const rough={...fix,accuracy:20};
  const old=mapPose(undefined,rough);
  const precise={...fix,lat:fix.lat+.00012,t:start+4_000};
  const pose=mapPose(old,precise);
  assert.equal(pose.lat,precise.lat);
  assert.equal(pose.accuracy,precise.accuracy);
  assert.equal(pose.pace,0);
});

test('the camera ignores small movement and centers in the visible area above controls',()=>{
  const size={x:390,y:780}, viewport={top:70,bottom:590};
  assert.equal(followCameraOffset(size,{x:205,y:331},viewport),null);
  assert.deepEqual(followCameraOffset(size,{x:205,y:331},viewport,true),[10,1]);
  assert.deepEqual(followCameraOffset(size,{x:195,y:555},viewport),[0,225]);
});

test('short turns enter the track when both fixes are precise',()=>{
  const wellMeasured={...fix,accuracy:3};
  const walk={started:start,points:[wellMeasured]};
  const turn={...wellMeasured,lat:fix.lat+.000049,t:start+4_000};
  assert.equal(classifyFix(walk,turn,wellMeasured).kind,'record');
  assert.equal(classifyFix(walk,{...turn,accuracy:18},wellMeasured).kind,'near');
  const noisy={...fix,accuracy:24};
  const apparentMove={...noisy,lat:noisy.lat+.00017,t:start+10_000};
  assert.equal(classifyFix({...walk,points:[noisy]},apparentMove,noisy).kind,'near');
});
