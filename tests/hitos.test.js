'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const H=require('../hitos.js');
const load=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'../data',name),'utf8'));
const relief=load('hitos-relieve.json'),osm=load('hitos-osm.json'),features=[...relief.features,...osm.features];
const shapes=id=>features.filter(f=>f.properties.hito===id);

test('cada hito tiene un contorno, una silueta y todos sus datos con fuente',()=>{
  const ids=H.SCENES.slice(1).map(s=>s.id).sort();
  assert.equal(H.SCENES[0].id,'valle');
  // Los canales no llevan contorno propio: su trazado está en data/agua.geojson.
  assert.deepEqual(features.map(f=>f.properties.hito).sort(),ids.filter(id=>!id.startsWith('agua-')));
  assert.deepEqual(Object.keys(relief.siluetas).sort(),ids);
  assert.equal(relief.license,'CC-BY-4.0');
  assert.equal(osm.license,'ODbL-1.0');
  for(const scene of H.SCENES.slice(1)){
    assert.equal(relief.siluetas[scene.id].alturas.length,56);
    for(const[,,source]of scene.facts)assert.match(H.SOURCES[source][1],/^https:\/\//,`${scene.id}: ${source}`);
  }
});

test('cada cima queda dentro de su perímetro y las curvas están cerradas',()=>{
  const inside=(ring,[x,y])=>ring.slice(1).reduce((odd,[x2,y2],i)=>{const[x1,y1]=ring[i];return(y1>y)!==(y2>y)&&x<(x2-x1)*(y-y1)/(y2-y1)+x1?!odd:odd},false);
  for(const id of['zalama','baljerri','kolitza','embalse']){
    const[{geometry,properties}]=shapes(id),ring=geometry.coordinates;
    assert.ok(properties.cerrado);
    assert.deepEqual(ring[0],ring.at(-1));
    assert.ok(inside(ring,H.SCENES.find(s=>s.id===id).at),id);
  }
});

test('las altitudes de las fichas concuerdan con el relieve del IGN',()=>{
  const highest=id=>Math.max(...relief.siluetas[id].alturas);
  const near=(a,b,margin)=>assert.ok(Math.abs(a-b)<=margin,`${a} frente a ${b}`);
  near(highest('zalama'),1340,5);near(highest('baljerri'),1105,10);near(highest('kolitza'),879,15);near(highest('pena'),1255,3);
  near(relief.siluetas.ordunte.alturas[0],835,2);
  assert.equal(relief.siluetas.ordunte.alturas[0]-relief.siluetas.ordunte.alturas.at(-1),387);
});

test('la máscara deja un hueco por cada contorno cerrado',()=>{
  const part=(data,name)=>data.features.filter(f=>f.properties.part===name);
  const zalama=H.sceneFeatures(features,'zalama'),river=H.sceneFeatures(features,'ordunte'),all=H.sceneFeatures(features,'valle');
  assert.equal(part(zalama,'mask')[0].geometry.coordinates.length,2);
  assert.equal(part(river,'mask')[0].geometry.coordinates.length,1);
  assert.equal(part(river,'fill').length,0);
  assert.equal(part(all,'line').length,8);
  assert.deepEqual(H.sceneLayers('#fff',true).map(l=>l.id),H.SCENE_LAYERS);
  assert.ok(!H.sceneLayers('#fff').some(l=>l.id==='hito-comet'));
});

test('el encuadre centra los puntos y los ajusta al hueco',()=>{
  const points=[[-3.4,43.1],[-3.3,43.1],[-3.3,43.2],[-3.4,43.2]];
  const flat=H.frameView(points,{width:800,height:800});
  assert.ok(Math.abs(flat.center[0]+3.35)<1e-9&&Math.abs(flat.center[1]-43.15)<1e-4);
  assert.ok(Math.abs(H.frameView(points,{width:1600,height:1600}).zoom-flat.zoom-1)<1e-9);
  const turned=H.frameView(points,{bearing:180,width:800,height:800});
  assert.ok(Math.abs(turned.zoom-flat.zoom)<1e-9&&Math.abs(turned.center[1]-flat.center[1])<1e-9);
  assert.ok(H.frameView(points,{pitch:60,width:8000,height:800}).zoom>H.frameView(points,{width:8000,height:800}).zoom);
});

test('rumbos, coordenadas, texto y barras',()=>{
  assert.deepEqual([0,44,181,-90,359].map(H.heading),['N','NE','S','O','N']);
  assert.equal(H.heading(H.bearingBetween([-3.27,43.15],[-3.42,43.15])),'O');
  assert.equal(H.position([-3.41572,43.13395]),'43,1340° N  3,4157° O');
  assert.deepEqual(H.narration('El *techo* de *ocho mil años*.').filter(w=>w.mark).map(w=>w.word),['techo','ocho','mil','años.']);
  assert.deepEqual(H.bars([100,200,300]),[12,56,100]);
});

test('las etiquetas no se pisan',()=>{
  const placed=H.stackTags(Array.from({length:6},(_,i)=>({x:100+i*20,y:200+i*3,width:90,height:24})),{right:400});
  for(const a of placed)for(const b of placed)if(a!==b)assert.ok(a.left+a.width<=b.left||b.left+b.width<=a.left||a.top+a.height<=b.top||b.top+b.height<=a.top);
});
