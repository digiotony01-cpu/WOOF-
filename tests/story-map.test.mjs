import {test} from 'node:test';
import assert from 'node:assert/strict';
import {pointDistance} from '../dist/footprint.js';
import {storyMapViewport,trimStoryTrace} from '../dist/story-map.js';

const route=[
  [[46.2020,6.1450],[46.2040,6.1460],[46.2060,6.1470]],
  [[46.2080,6.1500],[46.2100,6.1510],[46.2120,6.1520]],
];
const distance=([lat,lng],[nextLat,nextLng])=>pointDistance({lat,lng},{lat:nextLat,lng:nextLng});

test('the story masks both ends without connecting separated GPS segments',()=>{
  const {segments,hidden}=trimStoryTrace(route);
  assert.equal(hidden,120);
  assert.equal(segments.length,2);
  assert.ok(Math.abs(distance(route[0][0],segments[0][0])-hidden)<.01);
  assert.ok(Math.abs(distance(route[1].at(-1),segments[1].at(-1))-hidden)<.01);
  assert.equal(distance(segments[0].at(-1),route[0].at(-1))<.001,true);
  assert.equal(distance(segments[1][0],route[1][0])<.001,true);
});

test('the story map fits a real two-part track within its export panel',()=>{
  const frame=storyMapViewport(route,940,610);
  assert.equal(frame.paths.length,2);
  assert.ok(frame.tiles.length>0&&frame.tiles.length<=20);
  assert.ok(frame.zoom>12);
  for(const [x,y] of frame.paths.flat()) {
    assert.ok(x>=65&&x<=875);
    assert.ok(y>=66&&y<=544);
  }
  assert.ok(frame.paths[0][0][0]<frame.paths[1][0][0]);
  assert.ok(frame.paths[0][0][1]>frame.paths[1][0][1]);
});

test('a short route across the antimeridian stays local and uses valid tiles',()=>{
  const path=[[[0,179.9995],[0,-179.9995]]];
  const {segments,hidden}=trimStoryTrace(path);
  assert.ok(hidden>0&&hidden<120);
  assert.ok(Math.abs(distance(path[0][0],segments[0][0])-hidden)<.01);
  const frame=storyMapViewport(segments,940,610);
  assert.ok(frame.zoom>15&&frame.tiles.length>1);
  const width=2**frame.zoom;
  for(const {url} of frame.tiles) {
    const [,x,y]=new URL(url).pathname.slice(1,-4).split('/').map(Number);
    assert.ok(x>=0&&x<width&&y>=0&&y<width);
  }
});
