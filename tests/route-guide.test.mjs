import assert from 'node:assert/strict';
import test from 'node:test';
import {createLiveTrack,followRoute,plannedRouteWaypoints,prepareRoute,reusableRoutes,splitTrack} from '../dist/route-guide.js';
import {buildGpx} from '../dist/gpx.js';
import {averageWalkSpeed,walkReport,progressReport} from '../dist/share-walk.js';
import {findOutings} from '../dist/outings.js';

const coordinate=metres=>metres/111_195;
const at=(east,north=0,accuracy=10)=>({lat:coordinate(north),lng:coordinate(east),accuracy});
const pair=(east,north)=>[coordinate(north),coordinate(east)];

test('a planned trace marks its real endpoints and combines nearby endpoints on a loop',()=>{
  const start=pair(0,0), middle=pair(80,0), finish=pair(130,20);
  const center=pair(50,50);
  assert.deepEqual(plannedRouteWaypoints({center,path:[start,middle,finish]}),[
    {position:start,label:'Départ du tracé',kind:'start'},{position:finish,label:'Arrivée du tracé',kind:'finish'},
  ]);
  assert.deepEqual(plannedRouteWaypoints({center,path:[start,middle,pair(0,9)]}),[
    {position:start,label:'Départ et arrivée',kind:'start'},
  ]);
  assert.deepEqual(plannedRouteWaypoints({center,path:[]}),[{position:center,label:'Repère de départ',kind:'start'}]);
});

test('an out-and-back waits for a verified departure and does not jump to the overlapping return leg',()=>{
  const route=prepareRoute([pair(0,0),pair(300,0),pair(640,0),pair(300,0),pair(0,0)]);
  assert.equal(followRoute(route,at(120),0).phase,'start');
  const start=followRoute(route,at(0),0);
  assert.equal(start.phase,'route');
  assert.equal(followRoute(route,at(11),0,start.state).state.along,0);
  let current=start;
  for(const walked of [100,320,500,630,640,760,960,1100,1280]) {
    const east=walked<=640?walked:1280-walked;
    const next=followRoute(route,at(east),walked,current.state);
    assert.ok(next.state.along>=current.state.along);
    assert.ok(next.state.along<=walked+25);
    if(walked<1280) assert.notEqual(next.phase,'arrived');
    current=next;
  }
  assert.equal(current.phase,'arrived');
  assert.equal(current.remaining,0);
});

test('one imprecise or displaced fix cannot trigger an off-route alert',()=>{
  const route=prepareRoute([pair(0,0),pair(300,0),pair(640,0)]);
  const start=followRoute(route,at(0),0);
  const on=followRoute(route,at(150),160,start.state);
  const uncertain=followRoute(route,at(150,90,52),170,on.state);
  assert.equal(uncertain.phase,'weak');
  const one=followRoute(route,at(160,95),180,uncertain.state);
  assert.equal(one.phase,'checking');
  const two=followRoute(route,at(170,105),190,one.state);
  assert.equal(two.phase,'away');
  assert.equal(two.state.along,on.state.along);
  const rejoin=followRoute(route,at(210),230,two.state);
  assert.equal(rejoin.phase,'route');
  assert.equal(rejoin.state.away,0);
});

test('invalid routes fail and a GPX never joins across recording gaps',()=>{
  assert.equal(prepareRoute([[60,-2],[Number.NaN,3]]),null);
  assert.equal(prepareRoute([[10,10],[10,10]]),null);
  const xml=buildGpx('Balade & lac',[[[46,6],[46.001,6]],[[46.1,6.1]],[[46.2,6.2],[46.201,6.2]]],{source:'https://example.test/x?a=b&c=d'});
  assert.equal(xml.match(/<trkseg>/g).length,2);
  assert.equal(xml.match(/<trkpt /g).length,4);
  assert.match(xml,/Balade &amp; lac/);
  assert.match(xml,/a=b&amp;c=d/);
  assert.doesNotMatch(xml,/<time>|46\.10000/);
});

test('only documented suggestions enter the dog filter, with new short options around Genève and Paris',()=>{
  for(const [center,id] of [[[46.2056,6.1508],'parc-des-evaux'],[[48.859,2.341],'bercy-grandes-pelouses']]) {
    const verified=findOutings('dog',{center});
    assert.ok(verified.every(outing=>outing.dogAccessDocumented));
    assert.ok(verified.some(outing=>outing.id===id));
    assert.ok(findOutings('half',{center}).some(outing=>outing.id===id));
  }
});

test('a GPS pace appears only on a measured, sufficiently long walk',()=>{
  const walk={id:'gps-ride',elapsed:600_000,meters:700};
  assert.equal(averageWalkSpeed(walk),'4,2 km/h');
  assert.equal(averageWalkSpeed({...walk,elapsed:5000}),'');
  assert.equal(walkReport(walk,false).scope,'walk');
  assert.match(walkReport(walk,false).text,/4,2 km\/h/);
  assert.equal(walkReport(walk,true).metrics.length,3);
  assert.match(walkReport({...walk,territoryPoints:[{},{}]},false).text,/Territoires marqués · 2/);
  assert.equal(progressReport([walk],undefined,false).scope,'progress');
});


test('a saved walk with a GPS gap prepares only its independent usable routes',()=>{
  const routes=reusableRoutes(splitTrack([at(0),at(90),{...at(220),gap:true},
    {lat:NaN,lng:0},at(460),at(560)]));
  assert.deepEqual(routes.map(route=>route.number),[1,3]);
  assert.deepEqual(routes[1].center,pair(460,0));
  assert.deepEqual(routes[1].path,[pair(460,0),pair(560,0)]);
  assert.ok(routes.every(route=>route.meters<120));
});


test('the live map extends bounded lines without recreating previous sections or bridging a gap',()=>{
  const paths=[];
  let clears=0;
  const layer={clearLayers(){paths.length=0;clears++;}};
  const leaflet={polyline(path){
    return {addTo(){paths.push(path);return this;},addLatLng(point){path.push(point);}};
  }};
  const track=createLiveTrack(layer,leaflet);
  const points=[at(0),at(1)];
  track.update(points);
  const firstLine=paths[0];
  for(let i=2;i<500;i++) {
    points.push(at(i));
    track.update(points);
  }
  assert.equal(clears,1);
  assert.equal(paths[0],firstLine);
  assert.ok(paths.every(path=>path.length<=192));
  assert.deepEqual(paths[0].at(-1),paths[1][0]);
  const lastSection=paths.at(-1);
  points.push({...at(900),gap:true});
  track.update(points);
  assert.deepEqual(lastSection.at(-1),pair(499,0));
  assert.deepEqual(paths.at(-1),[pair(900,0)]);
  track.update(undefined);
  assert.equal(paths.length,0);
});
