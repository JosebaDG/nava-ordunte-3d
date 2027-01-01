'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const W=require('../water.js');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/agua.geojson'),'utf8'));
const lines=id=>data.features.filter(f=>f.geometry.type==='LineString'&&f.properties.canal===id);

test('cada canal tiene trazado y ficha, y cada trazado su procedencia',()=>{
  assert.deepEqual([...new Set(data.features.map(f=>f.properties.canal))].sort(),Object.keys(W.CHANNELS).sort());
  assert.equal(data.license,'ODbL-1.0');
  for(const{properties}of data.features){
    assert.match(properties.osm,/^way\/\d+$/);
    assert.ok(['abierto','cubierto','central','azud','captacion'].includes(properties.tipo));
  }
  for(const channel of Object.values(W.CHANNELS))assert.match(channel.source[1],/^https:\/\//);
});

test('los tramos de cada canal van seguidos y dentro del entorno del valle',()=>{
  for(const id of Object.keys(W.CHANNELS)){
    const parts=lines(id).map(f=>f.geometry.coordinates);
    for(const[lon,lat]of parts.flat())assert.ok(lon>-3.5&&lon<-3.2&&lat>43.05&&lat<43.2,`${id}: ${lon},${lat}`);
    // El canal de Villasuso está interrumpido en OpenStreetMap antes de su último tramo.
    for(let i=1;i<parts.length-(id==='villasuso'?1:0);i++){
      const gap=distanceBetween(parts[i-1].at(-1),parts[i][0]);
      assert.ok(gap<5,`${id}: ${Math.round(gap)} m entre los tramos ${i} y ${i+1}`);
    }
  }
});

test('longitudes de los tramos abiertos y cubiertos',()=>{
  const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<expected*.01,`${actual} frente a ${expected}`);
  const nava=W.channelLength(data,'nava'),transfer=W.channelLength(data,'trasvase');
  near(nava.open,3152);near(nava.covered,949);near(transfer.open,2838);near(transfer.covered,2150);
});

test('encuadre y resaltado',()=>{
  const[[west,south],[east,north]]=W.channelBounds(data,W.WATER_HOME);
  assert.ok(west<-3.27&&east>-3.24&&south<43.112&&north>43.176);
  assert.deepEqual(W.waterLayers(null).map(l=>l.id),W.WATER_LAYERS);
  assert.equal(W.waterPaint(null)['water-open'],1);
  assert.ok(JSON.stringify(W.waterPaint('nava')['water-open']).includes('nava'));
});
