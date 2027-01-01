'use strict';
// «El valle en escena»: fichas de los hitos y cálculos puros de la escena.
// Los contornos y las siluetas los genera tools/hitos.py; cada cifra enlaza aquí a su fuente.
const SCENE_DATA=['data/hitos-relieve.json','data/hitos-osm.json','data/agua.geojson'];
const SOURCES={
  mdt:['Relieve del IGN','https://www.scne.es/'],
  osm:['OpenStreetMap','https://www.openstreetmap.org/copyright'],
  cumbres:['Diputación de Bizkaia','https://www.bizkaia.eus/es/tema-detalle/-/edukia/dt/7622'],
  turbera:['Diputación de Bizkaia, turberas','https://www.bizkaia.eus/Home2/archivos/DPTO9/Temas/Life/SEMINARIO_FINAL/MONOGRAFICO%20TURBERA/Identificacion,valoracion_%20y_restaurecion_de_turberas_contribuciones_recientes.pdf?idiom=CA'],
  life:['LIFE+ Ordunte','https://www.bizkaia.eus/Home2/archivos/DPTO9/Temas/Life/SEMINARIO_FINAL/Ordunte_sostenible_quercus.pdf?idioma=EU'],
  vertice:['IGN, reseña geodésica','https://datos-geodesia.ign.es/Red_Geodesica/Hoja0085/008559.pdf'],
  cuadro:['Diputación de Bizkaia, Ordunte','https://www.bizkaia.eus/nekazaritza/espacios/pdf/texto/2239_1_ordunte_caracter%C3%ADsticas%20f%C3%ADsicas_4.pdf'],
  sustrai:['Gobierno Vasco, Sustrai','https://www.euskadi.eus/contenidos/boletin_revista/sustrai_103/es_agripes/adjuntos/103_56_58_c.pdf'],
  juntas:['Juntas Generales de Bizkaia','https://jjggbizkaia.eus/es/-/el-sonido-del-cuerno-rememora-en-la-cima-del-ganekogorta-la-tradicional-llamada-a-juntas-generales'],
  mena:['Valle de Mena','https://valledemena.burgos.es/rutas/montes-de-la-pena'],
  chc:['CHC','https://www.chcantabrico.es/documents/d/guest/anejo-v-designacion-de-masas-artificiales-de-agua-y-muy-modificadas'],
  ficha:['CHC, ficha del embalse','https://www.chcantabrico.es/documents/20143/87466/embalse_ordunte.pdf/7b03f26d-7569-f192-c27b-be1955e9f72d'],
  senderos:['MásCyL','https://mascastillayleon.com/2015/12/25/la-tierra-de-los-mil-senderos/'],
  cascadas:['MásCyL, cascadas','https://mascastillayleon.com/2018/04/19/un-recorrido-por-las-cascadas-del-valle-de-mena/'],
  miteco:['MITECO','https://www.miteco.gob.es/content/dam/miteco/es/agua/temas/delimitacion-y-restauracion-del-dominio-publico-hidraulico/Catalogo-Nacional-de-Reservas-Hidrologicas/informacion/cantabrico_oriental/manantial-rio-cadagua/es017rns003_cadagua_ficha_tcm30-550393.pdf'],
  centrales:['CHC, centrales en explotación','https://www.chcantabrico.es/documents/d/guest/centrales-hidroelectricas-en-explotacion'],
  plan:['CHC, sistemas de explotación','https://www.chcantabrico.es/documents/20143/69538/apendice0601.pdf/699f63a6-dcb8-51c5-df13-2996386e7d9c'],
  ferrerias:['A. Blanco Prieto, Universidad de Valladolid','https://uvadoc.uva.es/bitstream/handle/10324/8598/TFG_F_2014_139.pdf?sequence=1&isAllowed=y']
};
// `at`: punto señalado. `view`: cámara. `facts`: [concepto, valor, fuente]. En `text`, lo marcado con * se resalta.
const SCENES=[
  {id:'valle',name:'Valle de Mena',type:'Un anfiteatro natural',view:{bearing:-64,pitch:56},
    text:'Montes de *Ordunte* a un lado, *Peña de Mena* al otro. En medio, ocho lugares para aprender a mirarlo y un *camino de agua* que va de pueblo en pueblo.'},
  {id:'nava',name:'Nava de Ordunte',short:'Nava',type:'Pueblo',at:[-3.269525,43.1545417],flap:'234 M',view:{bearing:-32,pitch:62,zoom:15.2},profile:'Perfil norte–sur del valle',
    text:'Todo empieza en la *plaza*. Desde aquí, el valle se levanta a los dos lados.',
    facts:[['Altitud','234 m','mdt'],['Al Zalama','1.106 m más arriba','mdt']]},
  {id:'embalse',name:'Pantano de Ordunte',short:'Pantano de Ordunte',type:'Embalse',at:[-3.29256,43.15323],flap:'308 M',view:{bearing:-62,pitch:58},profile:'Perfil norte–sur del embalse',
    text:'El Ordunte se detiene y se vuelve *espejo*. Detrás de la presa esperan veintidós millones de metros cúbicos para *Bilbao*.',
    facts:[['Nivel máximo normal','308 m','ficha'],['Capacidad','22,2 hm³','chc'],['Lámina de agua','1,39 km²','chc'],['Altura de la presa','55,5 m','chc']]},
  {id:'kolitza',name:'Kolitza',also:'Coliza',short:'Kolitza',type:'Cima',at:[-3.25034,43.20084],flap:'879 M',view:{bearing:-16,pitch:64},profile:'Perfil oeste–este de la cima',
    text:'Cuenta la tradición que desde aquí se llamaba a Juntas con *cuernos y hogueras*. El relato lo fijó Antonio de Trueba en el siglo XIX.',
    facts:[['Altitud','879 m','sustrai'],['Monte bocinero','Uno de los cinco de Bizkaia','juntas'],['Ermita','San Sebastián y San Roque, s.\u00a0XIII–XIV','sustrai']]},
  {id:'baljerri',name:'Baljerri',also:'El Ordunte',short:'Baljerri',type:'Cima',at:[-3.33367,43.16553],flap:'1.105 M',view:{bearing:-24,pitch:64},profile:'Perfil oeste–este de la cima',
    text:'La cresta que *reparte el agua*. Al norte nace el río del Cuadro, que baja hacia Karrantza; al sur queda el Valle de Mena.',
    facts:[['Altitud','1.105 m','cumbres'],['Vértice geodésico','Señal construida en 1970','vertice'],['Vertiente norte','Río del Cuadro','cuadro']]},
  {id:'zalama',name:'Zalama',short:'Zalama',type:'Cima · techo de Ordunte',at:[-3.41572,43.13395],flap:'1.340 M',view:{bearing:-28,pitch:64},profile:'Perfil oeste–este de la cima',
    text:'El *techo* de los Montes de Ordunte. En su cumbre crece una turbera que empezó a formarse hace unos *ocho mil años*.',
    facts:[['Altitud','1.340 m','cumbres'],['Turbera','Unos 8.000 años','turbera'],['Extensión','Algo más de 6 ha','life'],['Límite','Tres comunidades autónomas','cascadas']]},
  {id:'ordunte',name:'Nacimiento del Ordunte',short:'Nace el Ordunte',type:'Río',at:[-3.409904,43.112803],flap:'835 M',view:{bearing:-72,pitch:60},profile:'Descenso de sus primeros 4 km',
    text:'Nace al pie del Zalama, en una fuente que *calla en las sequías*. Muy cerca ya se deja caer en la cascada de *Aguasal*.',
    facts:[['Altitud del cauce','Unos 835 m','mdt'],['Primeros 4 km','Baja 387 m','mdt'],['Fuente','Se seca en las sequías','senderos'],['Salto','Aguasal','cascadas']]},
  {id:'pena',name:'Peña de Mena',also:'La Peña',short:'La Peña',type:'Sierra caliza',at:[-3.34519,43.05533],flap:'1.255 M',view:{bearing:196,pitch:62},profile:'Perfil de la cresta, de oeste a este',
    text:'La *muralla* del sur. Caliza en anfiteatro y, en el aire, el *buitre leonado*, el alimoche y el águila real.',
    facts:[['Peña Mayor','Unos 1.255 m','mdt'],['Cresta dibujada','12,3 km','mdt'],['Roca','Caliza del Cretácico','mena'],['Rapaces','Buitre, alimoche, águila real','mena']]},
  {id:'cadagua',name:'Nacimiento del Cadagua',short:'Nace el Cadagua',type:'Río',at:[-3.3566616,43.0740268],flap:'407 M',view:{bearing:212,pitch:60,zoom:14.9},profile:'Descenso de su primer kilómetro y medio',
    text:'La lluvia que se cuela en la Peña *vuelve aquí convertida en río*.',
    facts:[['Altitud','Unos 407 m','mdt'],['Origen','Surgencia kárstica','miteco'],['Conocido como','La Cencerrona','miteco'],['Protección','Reserva Natural Subterránea','miteco']]},
  // «Seguir el agua»: vuelos sobre los canales. `beats`: [metros desde el inicio, texto, señal sonora]; `marks`: lugares que se ven pasar.
  {id:'agua-entrambasaguas',canal:'entrambasaguas',name:'Hacia Maltrana',type:'Canal de Entrambasaguas',at:[-3.2645842,43.1272198],flap:'510 KW',profile:'Terreno a lo largo del canal',
    beats:[[0,'En *Cerezo*, el agua movía una *ferrería*, quizá ya en el siglo XV. Sus ruinas siguen junto al canal.','anvil'],
      [820,'Una senda camina a su lado, casi en llano. En kilómetro y medio, el canal *apenas baja*.']],
    text:'*Central de Maltrana*. El agua cae de golpe. Su salto conserva en los papeles el nombre de la ferrería: *del mazo a la turbina*.',
    marks:[['Ferrería de Cerezo',-3.2686,43.11022],['Entrambasaguas',-3.2635363,43.1164388],['Maltrana',-3.2624774,43.1284886]],
    facts:[['Central','Maltrana · 510 kW','centrales'],['Salto','29 m','centrales'],['Ferrería de Cerezo','Hacia el siglo XV','ferrerias'],['Nombre oficial','Ferrería del Cerezo','plan'],['A pie','Senda o pista junto a casi todo','osm']]},
  {id:'agua-maltrana',canal:'maltrana',name:'Hacia Nava',type:'Canal de Maltrana',at:[-3.2697992,43.1474314],flap:'510 KW',profile:'Terreno a lo largo del canal',
    beats:[[0,'En *Maltrana* el agua vuelve a entrar en canal y sigue valle abajo, pegada a la ladera.'],
      [1050,'*Ungo*, y a un paso del agua las ruinas de su iglesia de *San Salvador*.']],
    text:'*Central de Nava*. Otra caída, y la *plaza* queda a menos de un kilómetro. El camino nos ha traído a casa.',
    marks:[['La Presilla',-3.2625826,43.1318711],['San Salvador, en Ungo',-3.2647,43.14043],['Nava de Ordunte',-3.269525,43.1545417]],
    facts:[['Central','Nava · 510 kW','centrales'],['Salto','26 m','plan'],['Caudal máximo','1.500 l/s','centrales'],['Plaza de Nava','A 790 m','osm'],['A pie','Senda o pista junto a casi todo','osm']]},
  {id:'agua-nava',canal:'nava',name:'Hacia Ahedillo',type:'La Acequia de Ordunte',at:[-3.2369853,43.1767252],flap:'760 KW',profile:'Terreno a lo largo del canal',
    beats:[[0,'La *Acequia de Ordunte* sale de un azud junto a Nava y busca la ladera.'],
      [1500,'*Gijano* mira desde su loma. El agua guarda su altura: la necesitará al final.'],
      [2860,'Las ruinas de la ferrería de *Sanchico*. Y entonces el agua *entra en la montaña*.','anvil']],
    text:'*Central de Ahedillo*. Sale de la oscuridad, cae de golpe y se hace *luz*.',
    marks:[['Nava de Ordunte',-3.269525,43.1545417],['Gijano',-3.2464794,43.1621118],['Ferrería de Sanchico',-3.24686,43.1726]],
    facts:[['Central','Ahedillo · 760 kW','centrales'],['Salto','36 m','centrales'],['Caudal máximo','2.000 l/s','centrales'],['Túnel y tubería','Unos 950 m','osm'],['A pie','Senda o pista junto a buena parte','osm']]}
];
const PLACES=SCENES.filter(s=>!s.canal).length-1;
const FLIGHTS=SCENES.filter(s=>s.canal);
const SCENE_LAYERS=['hito-mask','hito-fill','hito-scan','hito-glow','hito-case','hito-line','hito-comet'];
const WATER_TYPES=['embalse','ordunte','cadagua'];
const sceneColor=id=>WATER_TYPES.includes(id)||id.startsWith('agua-')?'#4fe6ff':id==='nava'?'#fff3d6':'#ff7a3d';

// Oscurece todo salvo el interior del contorno, y dibuja el contorno con el color del tipo de hito.
function sceneFeatures(features,id){
  const chosen=features.filter(f=>id==='valle'||f.properties.hito===id);
  const closed=chosen.filter(f=>f.properties.cerrado);
  const paint=f=>({color:sceneColor(f.properties.hito)});
  const frame=[[-5,42],[-1.5,42],[-1.5,44.2],[-5,44.2],[-5,42]];
  return{type:'FeatureCollection',features:[
    {type:'Feature',properties:{part:'mask'},geometry:{type:'Polygon',coordinates:[frame,...closed.map(f=>f.geometry.coordinates)]}},
    ...closed.map(f=>({type:'Feature',properties:{part:'fill',...paint(f)},geometry:{type:'Polygon',coordinates:[f.geometry.coordinates]}})),
    ...chosen.map(f=>({type:'Feature',properties:{part:'line',...paint(f)},geometry:f.geometry}))
  ]};
}

function sceneLayers(color,flight=false){
  const width=(far,near)=>['interpolate',['linear'],['zoom'],11,far,16,near],part=name=>['==',['get','part'],name];
  const line={type:'line',source:'hitos',filter:part('line'),layout:{'line-cap':'round','line-join':'round'}};
  const stroke=color?{'line-gradient':lineReveal(color,0)}:{'line-color':['get','color']};
  const scan={id:'hito-scan',type:'line',source:'hitos-scan',layout:{'line-cap':'butt'},paint:{'line-gradient':['interpolate',['linear'],['line-progress'],0,'rgba(0,0,0,0)',1,'rgba(0,0,0,0)'],'line-width':width(1.2,2.2),'line-opacity':.9,'line-opacity-transition':{duration:1600}}};
  return[
    {id:'hito-mask',type:'fill',source:'hitos',filter:part('mask'),paint:{'fill-color':'#020d0e','fill-opacity':0,'fill-opacity-transition':{duration:900},'fill-antialias':false}},
    {id:'hito-fill',type:'fill',source:'hitos',filter:part('fill'),paint:{'fill-color':['get','color'],'fill-opacity':0,'fill-opacity-transition':{duration:1400},'fill-antialias':false}},
    ...(color?[scan]:[]),
    {...line,id:'hito-glow',paint:{...stroke,'line-width':width(10,26),'line-blur':width(8,20),'line-opacity':.55}},
    {...line,id:'hito-case',paint:{...(color?{'line-gradient':lineReveal('#04110f',0)}:{'line-color':'#04110f'}),'line-width':width(4.5,8),'line-opacity':.6}},
    {...line,id:'hito-line',paint:{...stroke,'line-width':width(2.4,4.5)}},
    // Estela de luz que avanza con el agua en los vuelos.
    ...(flight?[{...line,id:'hito-comet',paint:{'line-gradient':lineReveal('#fff',0),'line-width':width(5,11),'line-blur':width(2,4)}}]:[])
  ];
}

// Línea visible hasta `progress` (0–1): al aumentarlo, el perímetro se va dibujando.
function lineReveal(color,progress){
  if(progress>=1)return['interpolate',['linear'],['line-progress'],0,color,1,color];
  return['step',['line-progress'],progress<=0?'rgba(0,0,0,0)':color,Math.max(progress,.0001),'rgba(0,0,0,0)'];
}

// Encuadre de unos puntos con la cámara girada e inclinada, en un hueco de width × height píxeles.
function frameView(points,{bearing=0,pitch=0,width,height,relief=0}){
  const angle=bearing*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle),tilt=pitch*Math.PI/180;
  const turned=points.map(([lon,lat])=>{
    const x=(lon+180)/360,y=(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2;
    return[x*cos+y*sin,y*cos-x*sin];
  });
  const [xs,ys]=[0,1].map(i=>turned.map(p=>p[i])),range=v=>[Math.min(...v),Math.max(...v)];
  const [[west,east],[top,bottom]]=[range(xs),range(ys)];
  const metre=1/(40075016.7*Math.cos(points[0][1]*Math.PI/180));
  const across=Math.max(east-west,1e-7),deep=Math.max((bottom-top)*Math.cos(tilt)+relief*metre*Math.sin(tilt),1e-7);
  const u=(west+east)/2,v=(top+bottom)/2,x=u*cos-v*sin,y=u*sin+v*cos;
  return{center:[x*360-180,Math.atan(Math.sinh(Math.PI*(1-2*y)))*180/Math.PI],zoom:Math.log2(Math.min(width/across,height/deep)/512)};
}

const COMPASS=['N','NE','E','SE','S','SO','O','NO'];
const heading=degrees=>COMPASS[Math.round(((degrees%360)+360)%360/45)%8];
function bearingBetween([lonA,latA],[lonB,latB]){
  const r=Math.PI/180,d=(lonB-lonA)*r,y=Math.sin(d)*Math.cos(latB*r),x=Math.cos(latA*r)*Math.sin(latB*r)-Math.sin(latA*r)*Math.cos(latB*r)*Math.cos(d);
  return(Math.atan2(y,x)/r+360)%360;
}
const degrees=(value,positive,negative)=>`${Math.abs(value).toLocaleString('es-ES',{minimumFractionDigits:4,maximumFractionDigits:4})}° ${value<0?negative:positive}`;
const position=([lon,lat])=>`${degrees(lat,'N','S')}  ${degrees(lon,'E','O')}`;

// Palabras del texto; `mark` señala las resaltadas.
function narration(text){
  let mark=false;
  return text.split(' ').map(word=>{
    if(word.startsWith('*'))mark=true;
    const item={word:word.replaceAll('*',''),mark};
    if(/\*[.,;:]?$/.test(word))mark=false;
    return item;
  });
}

// Alturas de las barras, en tanto por ciento. La más baja conserva un resto visible.
function bars(heights){
  const low=Math.min(...heights),span=Math.max(1,Math.max(...heights)-low);
  return heights.map(h=>Math.round(12+(h-low)/span*88));
}

// Coloca etiquetas sin que se pisen: cada una sube lo necesario sobre su punto.
function stackTags(tags,{gap=6,lift=34,left=0,right=Infinity,top=0}={}){
  const placed=[];
  for(const tag of[...tags].sort((a,b)=>b.y-a.y)){
    const x=Math.min(Math.max(tag.x-tag.width/2,left),Math.max(left,right-tag.width));
    let y=tag.y-lift-tag.height;
    for(let moved=true;moved;){
      moved=false;
      for(const other of placed)if(x<other.left+other.width+gap&&x+tag.width+gap>other.left&&y<other.top+other.height+gap&&y+tag.height+gap>other.top){y=other.top-gap-tag.height;moved=true}
    }
    placed.push({...tag,left:x,top:Math.max(top,y)});
  }
  return placed;
}

if(typeof module!=='undefined')module.exports={SOURCES,SCENES,PLACES,FLIGHTS,SCENE_LAYERS,sceneFeatures,sceneLayers,lineReveal,frameView,heading,bearingBetween,position,narration,bars,stackTags};
