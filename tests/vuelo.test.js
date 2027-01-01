'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const V=require('../vuelo.js'),H=require('../hitos.js'),{distanceBetween}=require('../profile.js');
const {features}=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/agua.geojson'),'utf8'));
const plans=H.FLIGHTS.map(scene=>{const channel=V.joinChannel(features,scene.canal);return{scene,channel,plan:V.planFlight(channel,scene.at)}});
const finite=value=>Array.isArray(value)?value.every(finite):typeof value!=='number'||Number.isFinite(value);
// Las paradas de un degradado tienen que crecer y quedar entre 0 y 1, o MapLibre lo rechaza.
const increasing=(list,label)=>list.forEach((v,i)=>assert.ok(v>=0&&v<=1&&(!i||v>list[i-1]),`${label}: ${list}`));

test('cada vuelo recorre su canal entero, sin saltos, y acaba junto a la central',()=>{
  assert.equal(plans.length,3);
  for(const{scene,channel}of plans){
    const{line,spans,length}=channel;
    for(let i=1;i<line.length;i++)assert.ok(distanceBetween(line[i-1],line[i])<400,scene.id);
    assert.equal(spans[0].from,0);assert.ok(Math.abs(spans.at(-1).to-length)<1e-6);
    spans.slice(1).forEach((s,i)=>{assert.equal(s.from,spans[i].to);assert.notEqual(s.covered,spans[i].covered)});
    assert.ok(distanceBetween(line.at(-1),scene.at)<120,`${scene.id}: ${distanceBetween(line.at(-1),scene.at)}`);
  }
  assert.ok(Math.abs(plans.reduce((sum,p)=>sum+p.channel.length,0)-8441)<15);
});

test('la cámara avanza con suavidad de principio a fin',()=>{
  for(const{scene,plan}of plans){
    let last=V.flightAt(plan,0);
    for(let ms=50;ms<plan.fly+V.FLIGHT.dive+9000;ms+=50){
      const state=V.flightAt(plan,ms),{camera}=state;
      assert.ok(finite([camera.center,camera.zoom,camera.pitch,camera.bearing,state.head]),scene.id);
      assert.ok(state.distance>=last.distance);
      assert.ok(distanceBetween(camera.center,last.camera.center)<12,`${scene.id} ${ms}`);
      assert.ok(Math.abs(camera.bearing-last.camera.bearing)<2.5,`${scene.id} ${ms}`);
      last=state;
    }
    assert.equal(last.progress,1);assert.ok(last.landed);
    assert.ok(distanceBetween(last.camera.center,scene.at)<1);
  }
});

test('los textos del vuelo caben entre una parada y la siguiente',()=>{
  for(const{scene,plan}of plans)scene.beats.forEach(([from,text],i)=>{
    const start=V.flightTime(plan,from),next=scene.beats[i+1],end=next?V.flightTime(plan,next[0]):plan.fly+V.FLIGHT.dive*.8;
    assert.ok(from<plan.length);
    assert.ok(end-start>=V.WORD_DELAY+H.narration(text).length*V.WORD_MS+1500,`${scene.id}, parada ${i}`);
  });
});

test('los degradados son válidos en todo el avance',()=>{
  for(let p=0;p<=1.0001;p+=.01){
    increasing(V.scanReveal([255,255,255],p).slice(3).filter((_,i)=>i%2===0),'escáner');
    increasing(V.cometReveal(Math.min(p,1)).slice(3).filter((_,i)=>i%2===0),'estela');
    for(const{plan}of plans)increasing(V.flightReveal(plan.spans,plan.length,Math.min(p,1),'#fff').slice(3).filter((_,i)=>i%2===0),'canal');
  }
});

test('el escáner avanza palabra a palabra y nunca retrocede',()=>{
  assert.equal(V.beatProgress(0,10),0);
  assert.equal(V.beatProgress(V.WORD_DELAY+V.WORD_MS*5,10),.5);
  assert.equal(V.beatProgress(V.WORD_DELAY+V.WORD_MS*10,10),1);
  for(let ms=0,last=0;ms<3000;ms+=16){const p=V.beatProgress(ms,10);assert.ok(p>=last);last=p}
});

test('al reanudar, la cámara gira por el camino corto',()=>{
  const from={center:[0,0],zoom:10,pitch:0,bearing:350},to={center:[1,1],zoom:12,pitch:60,bearing:10};
  assert.equal(V.blendCamera(from,to,.5).bearing,360);
  assert.deepEqual(V.blendCamera(from,to,1).center,[1,1]);
});

test('las líneas del escáner cubren la zona observada',()=>{
  const scan=V.scanLines([[-3.27,43.15],[-3.26,43.16]],35);
  assert.equal(scan.features.length,46);
  const all=scan.features.flatMap(f=>f.geometry.coordinates);
  assert.ok(finite(all));
  for(const[lon,lat]of[[-3.27,43.15],[-3.26,43.16]])assert.ok(Math.min(...all.map(p=>distanceBetween(p,[lon,lat])))<150);
});
