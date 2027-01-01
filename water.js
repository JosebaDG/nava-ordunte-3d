'use strict';
// «Caminos del agua»: canales hidroeléctricos del valle y trasvase Cerneja-Ordunte.
// Los trazados están en data/agua.geojson (OpenStreetMap, ODbL); las cifras enlazan aquí a su fuente oficial.
const WATER_DATA='data/agua.geojson';
const CHC='https://www.chcantabrico.es/documents/d/guest/centrales-hidroelectricas-en-explotacion';
const CHANNELS={
  entrambasaguas:{name:'Entrambasaguas – Maltrana',bearing:-12,
    text:'Lleva agua del Cadagua, casi en llano, hasta la central de Maltrana. Hay senda o pista junto a casi todo el canal.',
    plant:'Central de Maltrana',figures:'510 kW · 1.500 l/s · 29 m de salto',source:['CHC',CHC]},
  maltrana:{name:'Maltrana – Nava',bearing:-20,
    text:'Arranca en Maltrana, pasa junto a Ungo y termina en la central de Nava. Hay senda o pista junto a la mayor parte del canal.',
    plant:'Central de Nava',figures:'510 kW · 1.500 l/s',source:['CHC',CHC]},
  nava:{name:'Nava – Gijano',bearing:38,
    text:'La Acequia de Ordunte sale de un azud junto a Nava, sigue la ladera hasta Gijano y entra en túnel hacia la central de Ahedillo. Hay senda o pista junto a buena parte del tramo abierto.',
    plant:'Central de Ahedillo',figures:'760 kW · 2.000 l/s · 36 m de salto',source:['CHC',CHC]},
  trasvase:{name:'Trasvase Cerneja – Ordunte',bearing:62,
    text:'Cruza la divisoria: pasa agua de la cuenca del Ebro a la cantábrica para abastecer al Gran Bilbao. Se construyó entre 1960 y 1961. El túnel se dibuja en línea recta y su longitud no coincide con la oficial.',
    plant:'Captación en el Cerneja',figures:'Capacidad estimada: 600 l/s',source:['CEDEX','https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/planificacion-hidrologica/CEH-CEDEX_Trasvases_en_Espa%C3%B1a.pdf']},
  villasuso:{name:'Villasuso',bearing:0,
    text:'Canal corto hasta la central de Polo, de 1927 según OpenStreetMap. Su concesión figura como extinguida.',
    plant:'Central de Polo, en Villasuso',figures:'45 kW',source:['Gobierno de España, 2022','https://www.congreso.es/entradap/l14p/e20/e_0205302_n_000.pdf']}
};
// Al encender la capa se encuadran los canales que se recorren a pie desde Nava; el trasvase queda a 15 km.
const WATER_HOME=['entrambasaguas','maltrana','nava'];
const WATER_LAYERS=['water-halo','water-case','water-open','water-covered'];

function channelLength(data,id){
  const total={open:0,covered:0};
  for(const{geometry,properties}of data.features){
    if(geometry.type!=='LineString'||properties.canal!==id)continue;
    const points=geometry.coordinates,key=properties.tipo==='abierto'?'open':'covered';
    for(let i=1;i<points.length;i++)total[key]+=distanceBetween(points[i-1],points[i]);
  }
  return total;
}

function channelBounds(data,ids){
  const points=data.features.filter(f=>ids.includes(f.properties.canal)).flatMap(f=>f.geometry.type==='Point'?[f.geometry.coordinates]:f.geometry.coordinates);
  const lon=points.map(p=>p[0]),lat=points.map(p=>p[1]);
  return[[Math.min(...lon),Math.min(...lat)],[Math.max(...lon),Math.max(...lat)]];
}

// Resalta el canal elegido y atenúa los demás.
function waterPaint(selected){
  const fade=(on,off)=>selected?['case',['==',['get','canal'],selected],on,off]:on;
  return{'water-halo':fade(.5,.12),'water-case':fade(.7,.35),'water-open':fade(1,.5),'water-covered':fade(.95,.45)};
}

function waterLayers(selected){
  const width=(near,far)=>['interpolate',['linear'],['zoom'],11,far,16,near],opacity=waterPaint(selected);
  const open=['==',['get','tipo'],'abierto'],covered=['==',['get','tipo'],'cubierto'],line=['==',['geometry-type'],'LineString'];
  const round={'line-cap':'round','line-join':'round'};
  return[
    {id:'water-halo',type:'line',source:'water',filter:open,layout:round,paint:{'line-color':'#35e0ff','line-width':width(24,12),'line-blur':width(16,8),'line-opacity':opacity['water-halo']}},
    {id:'water-case',type:'line',source:'water',filter:line,layout:round,paint:{'line-color':'#04222b','line-width':width(10,6),'line-opacity':opacity['water-case']}},
    {id:'water-open',type:'line',source:'water',filter:open,layout:round,paint:{'line-color':'#4fe6ff','line-width':width(6,3.6),'line-opacity':opacity['water-open']}},
    {id:'water-covered',type:'line',source:'water',filter:covered,paint:{'line-color':'#a9cdd6','line-width':width(4.5,2.6),'line-dasharray':[2,1.6],'line-opacity':opacity['water-covered']}}
  ];
}

if(typeof module!=='undefined'){
  globalThis.distanceBetween=require('./profile.js').distanceBetween;
  module.exports={CHANNELS,WATER_HOME,WATER_LAYERS,channelLength,channelBounds,waterPaint,waterLayers};
}
