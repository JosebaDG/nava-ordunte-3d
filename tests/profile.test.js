'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const P=require('../profile.js');

const M=1/111194.93; // grados de latitud por metro
const north=(meters,height)=>[-3.27,43.15+meters*M,height];
const near=(actual,expected,margin)=>assert.ok(Math.abs(actual-expected)<=margin,`${actual} no está a ±${margin} de ${expected}`);
// Ruido reproducible, parecido al de un GPS.
function noise(seed,sigma){let s=seed;const r=()=>(s=(s*16807)%2147483647)/2147483647;return()=>sigma*Math.sqrt(-2*Math.log(r()))*Math.cos(2*Math.PI*r())}

test('distancia conocida',()=>{
  near(P.distanceBetween([0,0],[0,1]),111195,1);
  near(P.buildProfile([[north(0,100),north(400,100),north(1000,100)]]).distance,1000,.1);
});

test('subida y bajada de una loma',()=>{
  const line=Array.from({length:401},(_,i)=>north(i*10,300+200*Math.sin(Math.PI*i/400)));
  const p=P.buildProfile([line]);
  // El suavizado de 30 m recorta algo los extremos.
  near(p.ascent,200,2);near(p.descent,200,2);near(p.max,500,1);near(p.min,300,2);
});

test('los vaivenes menores que el umbral no suman',()=>{
  assert.deepEqual(P.climb([100,103,100,104,101,103]),{ascent:0,descent:0});
  assert.deepEqual(P.climb([100,110,107,120,100]),{ascent:20,descent:20});
  assert.deepEqual(P.climb([120,100,110]),{ascent:10,descent:20});
});

test('el ruido del GPS no infla el desnivel',()=>{
  const n=noise(7,2),flat=Array.from({length:2000},(_,i)=>north(i*5,300+n()));
  const raw=flat.slice(1).reduce((s,p,i)=>s+Math.max(0,p[2]-flat[i][2]),0);
  assert.ok(raw>1500);
  assert.ok(P.buildProfile([flat]).ascent<20);
});

test('altitud ausente, a cero o con huecos',()=>{
  assert.equal(P.buildProfile([[north(0,NaN),north(100,NaN)]]).known,false);
  assert.equal(P.buildProfile([[north(0,0),north(100,0)]]).known,false);
  assert.deepEqual(P.fillGaps([north(0,NaN),north(10,10),north(20,NaN),north(30,30),north(40,NaN)]).map(p=>p[2]),[10,10,20,30,30]);
  assert.equal(P.hasUsableElevation([[north(0,10),north(1,10)],[north(2,NaN),north(3,NaN)]]),false);
});

test('los tramos separados no suman el salto',()=>{
  const p=P.buildProfile([[north(0,100),north(1000,200)],[north(9000,600),north(10000,700)]]);
  near(p.distance,2000,.1);near(p.ascent,200,1);
  near(P.pointAt(p,500).lat,43.15+500*M,1e-6);
  near(P.pointAt(p,1500).lat,43.15+9500*M,1e-6);
  near(P.pointAt(p,99999).lat,43.15+10000*M,1e-6);
});

test('los puntos repetidos no rompen el cálculo',()=>{
  const p=P.buildProfile([[north(0,100),north(0,100),north(0,100)]]);
  assert.equal(p.distance,0);
  assert.ok(Number.isFinite(P.pointAt(p,0).e));
});

test('densificar conserva extremos y distancia',()=>{
  const line=[north(0,1),north(990,1)],dense=P.densify([line])[0];
  assert.equal(dense.length,41);
  near(dense.at(-1)[1],line[1][1],1e-12);
  near(P.buildProfile([dense]).distance,990,.1);
});

test('teselas y alturas en los bordes',()=>{
  const[x,y]=P.tilePixel(-3.269525,43.1545417,12);
  assert.deepEqual([Math.floor(x/512),Math.floor(y/512)],[2010,1502]);
  const size=512*2**12,lon=(1029120/size)*360-180; // borde exacto entre dos teselas
  const lines=[[[lon,43.15,NaN]]],tiles=P.tilesFor(lines,12),asked=new Set();
  const out=P.applyHeights(lines,12,(tile,i)=>{asked.add(tile);return Number(tile.split('/')[0])*512+i});
  near(out[0][0][2],1029119.5,.001);
  for(const tile of asked)assert.ok(tiles.has(tile),tile);
  assert.ok(P.profileZoom([[[-9,43,NaN]],[[3,42,NaN]],...Array.from({length:60},(_,i)=>[[-9+i/5,43,NaN]])])<13);
});
