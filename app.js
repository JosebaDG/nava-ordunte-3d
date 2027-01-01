'use strict';
const CONFIG={version:'0.5.0',exaggeration:1.22,origin:[-3.269525,43.1545417],overview:{center:[-3.272,43.145],zoom:12.35,pitch:74,bearing:-28},mapLibre:['https://cdn.jsdelivr.net/npm/maplibre-gl@5.24.0/dist/maplibre-gl.js','https://unpkg.com/maplibre-gl@5.24.0/dist/maplibre-gl.js'],orthophoto:'https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg',fallback:'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:4326&BBOX=43.11,-3.33,43.19,-3.21&WIDTH=1200&HEIGHT=1000&FORMAT=image/jpeg'};
const SECTIONS={discover:{kicker:'Descubre',title:'Un valle que se revela a cada paso',lead:'Entre los Montes de Ordunte y la Peña de Mena, el paisaje forma un gran anfiteatro natural. Esta experiencia nace para recorrerlo desde el aire y volver después a sus caminos.',cards:[['Sobrevuela','Inclina, gira y acércate al relieve para comprender el territorio.'],['Sigue una ruta','Abre un archivo GPX y contémplalo directamente sobre las montañas.'],['Detente','Los futuros hitos unirán cada lugar con fotografía, vídeo e historia.'],['Comparte','El código y el proceso están abiertos para que la comunidad participe.']],html:'<h3>Sobre el relieve</h3><p>Las alturas se muestran exageradas ×1,22 para que las formas del valle se lean mejor. No es una representación a escala real.</p>'},routes:{kicker:'Rutas',title:'Los caminos cuentan el paisaje',lead:'Senderos familiares, grandes travesías y recorridos históricos se convertirán en relatos geográficos: trazado, desnivel, vistas y memoria del camino.',html:'<h3>Ahora mismo</h3><p>Pulsa <strong>Ruta</strong> en la barra del mapa, en cualquier momento, y selecciona un GPX. Se procesa dentro de tu dispositivo y aparece sobre el relieve sin enviarse a ningún servidor.</p><p>Verás también su distancia, su desnivel y su perfil: desliza el dedo por la gráfica para seguir el camino en el mapa.</p><h3>En construcción</h3><ul><li>Catálogo comunitario de recorridos.</li><li>Puntos de interés a lo largo del camino.</li><li>Vuelos de cámara diseñados para cada ruta.</li><li>Fotografías y vídeos ligados al lugar.</li></ul>'},territory:{kicker:'Territorio',title:'Paisaje, historia y memoria viva',lead:'Calzadas, caminos, canales hidroeléctricos, montes y agua forman una sola historia. El mapa será la puerta de entrada, no el destino final.',cards:[['Paisaje','Relieve, bosque, embalse y vistas que explican el efecto de anfiteatro.'],['Caminos históricos','Calzadas, Camino de Santiago y conexiones antiguas del valle.'],['Ingeniería del agua','Canales y elementos hidroeléctricos integrados en el territorio.'],['Memoria local','Relatos, imágenes y conocimiento aportado con contexto y permiso.']]},project:{kicker:'El proyecto',title:'De la comunidad para la comunidad',lead:'Una plataforma abierta y no comercial para conocer, recorrer y preservar el Valle de Mena con rigor geográfico y una narrativa visual a su altura.',html:'<h3>Principios</h3><ul><li>Datos públicos y atribución visible.</li><li>Verdad geográfica antes que espectáculo.</li><li>Privacidad, seguridad y protección del patrimonio.</li><li>Accesibilidad y funcionamiento progresivo.</li></ul><h3>Participa</h3><p>Sigue el desarrollo y propone mejoras en <a href="https://github.com/JosebaDG/nava-ordunte-3d" target="_blank" rel="noreferrer">GitHub ↗</a>.</p>'},development:{kicker:'Desarrollo abierto',title:'Cada avance quedará documentado',lead:'El repositorio muestra decisiones, experimentos, errores y resultados para que el método pueda aprenderse y reproducirse en otros territorios.',html:'<div class="timeline"><article><b>v0.3 · Experiencia y terreno</b><small>Motor 3D corregido, portada inmersiva, navegación responsiva y GPX local.</small></article><article><b>Siguiente · MDT del CNIG</b><small>Recorte propio, validación altimétrica y niveles de detalle.</small></article><article><b>Después · Maqueta narrativa</b><small>Borde físico, agua, atmósfera y vuelos de cámara.</small></article><article><b>Horizonte · Patrimonio inmersivo</b><small>Rutas editoriales, multimedia y enclaves reconstruidos en 3D.</small></article></div><h3>Documentación</h3><p>Consulta la <a href="https://github.com/JosebaDG/nava-ordunte-3d/blob/main/docs/ROADMAP.md" target="_blank" rel="noreferrer">hoja de ruta completa ↗</a>.</p>'}};
const $=s=>document.querySelector(s),ui={experience:$('#experience'),status:$('#status'),text:$('#status-text'),log:$('#diagnostic-log'),diagnostics:$('#diagnostics'),map:$('#map'),fallback:$('#fallback'),fallbackImage:$('#fallback-image'),welcome:$('#welcome'),fly:$('#fly'),home:$('#home'),layer:$('#layer'),gpx:$('#gpx'),menu:$('#site-menu'),menuToggle:$('#menu-toggle'),menuClose:$('#menu-close'),menuScrim:$('#menu-scrim'),content:$('#content-panel'),contentBody:$('#content-body'),contentClose:$('#content-close'),contentScrim:$('#content-scrim'),profile:$('#profile'),profileToggle:$('#profile-toggle'),profileChart:$('#profile-chart'),profileCursor:$('#profile-cursor'),profileReadout:$('#profile-readout')};
let map=null,routeMarker=null,cursorDistance=null,mapReady=false,plainRelief=false,route=null,attempt=0,loadTimer=0,terrainTimer=0,statusTimer=0;const logs=[],scrimTimers=new Map(),openers=new Map();
function log(message,data){const line=`${new Date().toLocaleTimeString('es-ES')} · ${message}${data?` · ${String(data)}`:''}`;logs.push(line);ui.log.textContent=logs.join('\n');console.info('[Nava 3D]',message,data||'')}
function status(message,type='loading'){
  clearTimeout(statusTimer);
  ui.text.textContent=message;
  ui.status.className=`status ${type}`;
  // Los avisos se leen y se retiran; un error sin mapa permanece hasta que se resuelva.
  if(type==='ready'||(type==='error'&&mapReady))statusTimer=setTimeout(()=>ui.status.classList.add('quiet'),type==='error'?9000:5000);
  log(message);
}
function controls(on){[ui.fly,ui.home,ui.layer].forEach(b=>b.disabled=!on)}
function webGL(){try{const c=document.createElement('canvas'),gl=c.getContext('webgl2')||c.getContext('webgl');log(gl?`WebGL disponible: ${gl.getParameter(gl.VERSION)}`:'WebGL no disponible');return Boolean(gl)}catch(error){log('Comprobación gráfica fallida',error.message);return false}}
function loadScript(url,timeout=9000){return new Promise((resolve,reject)=>{const s=document.createElement('script'),timer=setTimeout(()=>{s.remove();reject(Error(`Tiempo agotado: ${url}`))},timeout);s.src=url;s.async=true;s.crossOrigin='anonymous';s.onload=()=>{clearTimeout(timer);resolve(url)};s.onerror=()=>{clearTimeout(timer);s.remove();reject(Error(`No responde: ${url}`))};document.head.appendChild(s)})}
async function ensureMapLibre(){if(window.maplibregl?.Map)return;for(const source of CONFIG.mapLibre){try{status('Preparando la vista tridimensional…');await loadScript(source);if(window.maplibregl?.Map){log('Motor cargado',source);return}}catch(error){log('Fuente alternativa necesaria',error.message)}}throw Error('No ha sido posible cargar el motor cartográfico.')}
function destroyMap(){clearTimeout(loadTimer);clearTimeout(terrainTimer);mapReady=false;routeMarker=null;ui.profile.hidden=true;if(map){try{map.remove()}catch(error){log('Cierre del mapa incompleto',error.message)}map=null}}
function fallback(reason){
  log('Vista alternativa activada',reason);
  destroyMap();
  ui.fallbackImage.onerror=()=>status('No responden ni el mapa ni la ortofoto. Revisa la conexión y reintenta en Menú → Diagnóstico técnico.','error');
  ui.fallbackImage.src=CONFIG.fallback;
  ui.fallback.hidden=false;
  ui.map.hidden=true;
  controls(false);
  status(`Vista 3D no disponible.${route?' Tu ruta se abrirá al recuperarla.':' Se muestra la ortofoto.'} Reinténtalo en Menú → Diagnóstico técnico.`,'error');
}
const IGN_CREDIT='Ortofotos PNOA y Sentinel-2 © <a href="https://www.ign.es/">IGN/CNIG</a> · CC BY 4.0';
// El WMTS del IGN sirve satélite Sentinel-2 hasta el nivel 13 y fotografía aérea PNOA desde el 14.
// Este ajuste acerca el color del satélite al de la foto aérea: medido en 25 teselas del valle y suavizado a ojo.
const SATELLITE_MATCH={'raster-hue-rotate':12,'raster-saturation':-.8,'raster-contrast':.4,'raster-brightness-min':.07};
const TERRAIN='https://tiles.mapterhorn.com/tilejson.json';
// El sombreado usa su propia fuente, con teselas de un nivel menos: descarga menos de la mitad sin el desenfoque
// que aparece a media distancia al compartir la del terreno. El crédito de Mapterhorn llega con terrainSource.
const SHADE_SOURCE={type:'raster-dem',tiles:['https://tiles.mapterhorn.com/{z}/{x}/{y}.webp'],encoding:'terrarium',tileSize:1024,maxzoom:17};
// Elevación de reserva: servicio oficial del IGN, con menos detalle que Mapterhorn.
// Desde el nivel 16 y fuera de España responde 200 con teselas inválidas; por eso se fijan maxzoom y bounds.
const RESERVE_TILES='https://xyz-mdt.idee.es/1.0.0/raster-dem/{z}/{x}/{y}.png';
const RESERVE_PROBE='https://xyz-mdt.idee.es/1.0.0/raster-dem/12/2010/1502.png';
const RESERVE={type:'raster-dem',tiles:[RESERVE_TILES],tileSize:512,encoding:'mapbox',minzoom:5,maxzoom:15,bounds:[-5.4,41.7,-2,43.6],attribution:'Relieve MDT05-cob1 2008-2015 CC-BY 4.0 <a href="https://www.scne.es/">scne.es</a>'};
const SHADE={photo:.4,relief:.88};
const SKY={'sky-color':'#6fa3cc','horizon-color':'#ebe6d8','fog-color':'#d2dbd7','sky-horizon-blend':.8,'horizon-fog-blend':.75,'fog-ground-blend':.3,'atmosphere-blend':0};
// La luz se ancla al terreno: así las sombras no giran con la cámara.
function hillshade(source){return{id:'hillshade',type:'hillshade',source,paint:{'hillshade-illumination-anchor':'map','hillshade-illumination-direction':235,'hillshade-exaggeration':plainRelief?SHADE.relief:SHADE.photo,'hillshade-shadow-color':'#102927','hillshade-highlight-color':'#f1d9ae'}}}
function style(){return{version:8,sources:{satellite:{type:'raster',tiles:[CONFIG.orthophoto],tileSize:256,minzoom:6,maxzoom:13,attribution:IGN_CREDIT},pnoa:{type:'raster',tiles:[CONFIG.orthophoto],tileSize:256,minzoom:14,maxzoom:19,attribution:IGN_CREDIT},terrainSource:{type:'raster-dem',url:TERRAIN},hillshadeSource:SHADE_SOURCE},layers:[{id:'background',type:'background',paint:{'background-color':'#173633'}},{id:'satellite',type:'raster',source:'satellite',paint:SATELLITE_MATCH},{id:'orthophoto',type:'raster',source:'pnoa',paint:{'raster-saturation':-.08,'raster-contrast':.08}},hillshade('hillshadeSource')],terrain:{source:'terrainSource',exaggeration:CONFIG.exaggeration},sky:SKY}}
async function start(){
  const run=++attempt;
  destroyMap();
  plainRelief=false;
  ui.layer.querySelector('small').textContent='Relieve';
  ui.map.hidden=false;
  ui.fallback.hidden=true;
  controls(false);
  status('Dibujando el territorio…');
  log(`Versión ${CONFIG.version}`);
  try{
    if(!webGL())throw Error('La aceleración gráfica no está disponible.');
    await ensureMapLibre();
    if(run!==attempt)return;
    map=new maplibregl.Map({container:'map',style:style(),center:CONFIG.origin,zoom:13.45,pitch:66,bearing:-22,minZoom:9,maxZoom:18,maxPitch:85,renderWorldCopies:false,attributionControl:false,fadeDuration:0,canvasContextAttributes:{antialias:true}});
    map.addControl(new maplibregl.NavigationControl({visualizePitch:true}),'top-right');
    map.addControl(new maplibregl.AttributionControl({compact:false,customAttribution:`Relieve ×${CONFIG.exaggeration.toLocaleString('es-ES')}`}),'bottom-right');
    const marker=document.createElement('div');
    marker.className='nava-marker';
    new maplibregl.Marker({element:marker}).setLngLat(CONFIG.origin).setPopup(new maplibregl.Popup({offset:20}).setHTML('<strong>Origen</strong><br>Comienza aquí.')).addTo(map);
    watchLayers(map);
  }catch(error){if(run===attempt)fallback(error.message)}
}
function useReserveTerrain(current){
  current.addSource('reserveTerrain',RESERVE);
  current.addSource('reserveHillshade',RESERVE);
  current.setTerrain({source:'reserveTerrain',exaggeration:CONFIG.exaggeration});
  current.removeLayer('hillshade');
  current.addLayer(hillshade('reserveHillshade'),current.getLayer('route-shadow')?'route-shadow':undefined);
  current.removeSource('terrainSource');
  current.removeSource('hillshadeSource');
}
function watchLayers(current){
  const PRIMARY=['terrainSource','hillshadeSource'];
  const loaded=new Set(),failed=new Set();
  let misses=0,reserve='idle',drawn=false;
  const name=id=>id==='pnoa'||id==='satellite'?'la ortofoto':'el relieve';
  const warn=()=>status(`Faltan partes ${[...failed].map(layer=>`de ${layer}`.replace('de el ','del ')).join(' y ')}. Puedes seguir explorando o reintentar en Menú → Diagnóstico técnico.`,'error');
  const ready=()=>{
    clearTimeout(loadTimer);
    if(!loaded.size&&failed.size)return fallback('Ninguna capa ha respondido');
    mapReady=true;
    controls(true);
    log('Mapa cargado');
    if(route)drawRoute(route.lines,route.name);
    else if(!failed.size)status(reserve==='active'?'El valle está listo con el relieve de reserva del IGN, algo menos detallado.':'El valle está listo. Explora el relieve o carga una ruta.','ready');
    if(failed.size)warn();
  };
  // Antes de retirar Mapterhorn se comprueba que la reserva responde: sin conexión se conserva el relieve ya cargado.
  const switchTerrain=async reason=>{
    if(reserve!=='idle')return;
    reserve='checking';
    log('Relieve principal sin respuesta',reason);
    try{
      const response=await fetch(RESERVE_PROBE,{signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error(`HTTP ${response.status}`);
      if(map!==current)return;
      useReserveTerrain(current);
      reserve='active';
      loaded.add('reserveTerrain');
      failed.delete('el relieve');
      log('Relieve de reserva activado','IGN/CNIG');
    }catch(error){
      if(map!==current)return;
      reserve='failed';
      failed.add('el relieve');
      log('Relieve de reserva no disponible',error.message);
    }
    if(!mapReady){if(drawn)ready()}
    else if(failed.size)warn();
    else status('El relieve ha pasado a la reserva del IGN, algo menos detallada.','ready');
  };
  current.on('sourcedata',event=>{
    if(event.tile?.state!=='loaded')return;
    loaded.add(event.sourceId);
    if(PRIMARY.includes(event.sourceId))misses=0;
  });
  current.on('error',event=>{
    log('Incidencia de capa',event?.error?.message||'Error cartográfico');
    // MapLibre solo avisa de la carga al dibujar; si lo último que llega es un fallo, hay que pedirle otro fotograma.
    if(!mapReady)current.triggerRepaint();
    if(!event.sourceId)return;
    if(PRIMARY.includes(event.sourceId)&&reserve!=='failed'){
      // Un fallo del índice deja el relieve sin teselas; los fallos sueltos solo cuentan si se encadenan.
      if(!event.tile||++misses>=4)switchTerrain(event.error?.message||'Error de elevación');
      if(reserve!=='idle')return;
    }
    if(failed.has(name(event.sourceId)))return;
    failed.add(name(event.sourceId));
    if(mapReady)warn();
  });
  current.on('load',()=>{
    drawn=true;
    if(reserve!=='checking')ready();
  });
  terrainTimer=setTimeout(()=>{
    if(loaded.size&&!loaded.has('terrainSource'))switchTerrain('Sin teselas tras 10 segundos');
  },10000);
  loadTimer=setTimeout(()=>{
    if(!loaded.size&&failed.size)fallback('Ninguna capa ha respondido a tiempo');
    else status('El territorio está tardando más de lo esperado. Puedes esperar o reintentar en Menú → Diagnóstico técnico.','error');
  },20000);
}
function explore(on){
  const focused=ui.welcome.contains(document.activeElement);
  ui.welcome.classList.toggle('exploring',on);
  ui.welcome.inert=on;
  document.body.classList.toggle('is-exploring',on);
  if(on&&focused)map?.getCanvas().focus({preventScroll:true});
}
function move(target,hide=true){if(!mapReady)return;if(hide)explore(true);const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;map[reduced?'jumpTo':'flyTo']({...target,duration:reduced?0:(target.duration||2600),essential:true})}
function origin(){explore(false);move({center:CONFIG.origin,zoom:13.45,pitch:66,bearing:-22,duration:2600},false)}
function parseGPX(text){const xml=new DOMParser().parseFromString(text,'application/xml');if(xml.querySelector('parsererror'))throw Error('El archivo no contiene XML válido.');let groups=[...xml.getElementsByTagName('trkseg')].map(s=>[...s.getElementsByTagName('trkpt')]);if(!groups.length)groups=[[...xml.getElementsByTagName('rtept')]];const lines=groups.map(g=>g.map(p=>[parseFloat(p.getAttribute('lon')),parseFloat(p.getAttribute('lat')),parseFloat(p.getElementsByTagName('ele')[0]?.textContent)]).filter(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=180&&Math.abs(y)<=90)).filter(line=>line.length>1);if(!lines.length)throw Error('No se han encontrado puntos de ruta.');return lines}
function drawRoute(lines,name){const data={type:'FeatureCollection',features:lines.map(coordinates=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:coordinates.map(([lon,lat])=>[lon,lat])}}))};if(map.getSource('route'))map.getSource('route').setData(data);else{map.addSource('route',{type:'geojson',data});map.addLayer({id:'route-shadow',type:'line',source:'route',paint:{'line-color':'#071c1b','line-width':10,'line-opacity':.72},layout:{'line-cap':'round','line-join':'round'}});map.addLayer({id:'route',type:'line',source:'route',paint:{'line-color':'#ffd08d','line-width':5},layout:{'line-cap':'round','line-join':'round'}})}const bounds=new maplibregl.LngLatBounds();lines.flat().forEach(([lon,lat])=>bounds.extend([lon,lat]));explore(true);showProfile();map.fitBounds(bounds,{padding:routePadding(),pitch:58,maxZoom:15,duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:2400});status(`Ruta “${name}” abierta en el mapa.`,'ready')}
const HEIGHT_SOURCES=[
  {name:'Mapterhorn',url:(z,t)=>`https://tiles.mapterhorn.com/${z}/${t}.webp`,height:(r,g,b)=>r*256+g+b/256-32768},
  {name:'IGN (MDT05)',url:(z,t)=>`https://xyz-mdt.idee.es/1.0.0/raster-dem/${z}/${t}.png`,height:(r,g,b)=>(r*65536+g*256+b)*.1-10000}
];
// Algunos navegadores alteran los píxeles leídos para evitar el rastreo; con ellos las alturas serían falsas.
function readsExactPixels(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=16;
  const context=canvas.getContext('2d',{willReadFrequently:true}),sample=context.createImageData(16,16);
  for(let i=0;i<sample.data.length;i++)sample.data[i]=i%4===3?255:i*37%256;
  context.putImageData(sample,0,0);
  return context.getImageData(0,0,16,16).data.every((value,i)=>value===sample.data[i]);
}
async function loadTile(source,zoom,tile){
  const response=await fetch(source.url(zoom,tile),{signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error(`HTTP ${response.status}`);
  const bitmap=await createImageBitmap(await response.blob(),{colorSpaceConversion:'none',premultiplyAlpha:'none'});
  if(bitmap.width!==512||bitmap.height!==512)throw Error('Tesela de elevación no válida');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const context=canvas.getContext('2d',{willReadFrequently:true});
  context.drawImage(bitmap,0,0);
  bitmap.close();
  return context.getImageData(0,0,512,512).data;
}
// Para rutas sin altitud: la lee de las mismas teselas del relieve, sin la exageración vertical del mapa.
async function heightsFromTerrain(lines){
  if(!readsExactPixels())throw Error('El navegador altera la lectura de imágenes');
  const dense=densify(lines),best=profileZoom(dense);
  let failure;
  for(const source of HEIGHT_SOURCES)for(const zoom of new Set([best,Math.min(best,12)])){
    try{
      const tiles=new Map(await Promise.all([...tilesFor(dense,zoom)].map(async tile=>[tile,await loadTile(source,zoom,tile)])));
      return{name:source.name,lines:applyHeights(dense,zoom,(tile,x,y)=>{const data=tiles.get(tile),i=(y*512+x)*4;return source.height(data[i],data[i+1],data[i+2])})};
    }catch(error){failure=error;log(`Altitud de la ruta: ${source.name} no disponible`,error.message)}
  }
  throw failure;
}
const meters=value=>`${Math.round(value).toLocaleString('es-ES')} m`;
const kilometers=value=>`${(value/1000).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})} km`;
function routePadding(){
  const{clientWidth:width,clientHeight:height}=ui.map,side=Math.min(70,width*.15);
  const bottom=height-ui.profile.getBoundingClientRect().top+20;
  return{top:Math.min(100,height*.2),bottom:Math.min(bottom,height*.5),left:side,right:side};
}
async function showProfile(){
  const current=route;
  hideCursor();
  ui.profile.hidden=false;
  ui.profile.classList.toggle('closed',innerHeight<480);
  ui.profileToggle.setAttribute('aria-expanded',String(innerHeight>=480));
  $('#profile-name').textContent=current.name.replace(/\.gpx$/i,'');
  if(!current.profile){
    current.profile=buildProfile(current.lines);
    current.source='Altitud del GPX';
    if(!current.profile.known){
      renderProfile(current.profile,'Calculando la altitud…');
      try{
        const result=await heightsFromTerrain(current.lines);
        current.profile=buildProfile(result.lines);
        current.source=`Altitud estimada · ${result.name}`;
      }catch(error){
        log('Altitud de la ruta no disponible',error.message);
        current.source='Altitud no disponible: el GPX no la incluye';
      }
      if(route!==current)return;
    }
  }
  renderProfile(current.profile,current.source);
}
function profileShape(profile){
  const span=Math.max(60,profile.max-profile.min),base=(profile.max+profile.min-span)/2;
  return e=>94-(e-base)/span*86;
}
function renderProfile(profile,source){
  const height=profile.known?meters:()=>'—';
  $('#profile-distance').textContent=kilometers(profile.distance);
  $('#profile-ascent').textContent=height(profile.ascent);
  $('#profile-descent').textContent=height(profile.descent);
  $('#profile-range').textContent=profile.known?`${Math.round(profile.min).toLocaleString('es-ES')}–${meters(profile.max)}`:'—';
  $('#profile-summary').textContent=`${kilometers(profile.distance)}${profile.known?` · ↑ ${meters(profile.ascent)}`:''}`;
  $('#profile-source').textContent=source;
  ui.profileChart.hidden=!profile.known||!profile.distance;
  ui.profileReadout.textContent='';
  if(ui.profileChart.hidden)return;
  ui.profileReadout.textContent='Desliza para seguir la ruta';
  const y=profileShape(profile),x=d=>d/profile.distance*1000;
  const parts=profile.segments.map(points=>{
    const from=points[0].d,to=points[points.length-1].d,n=Math.max(1,Math.ceil((to-from)/profile.distance*400));
    const own={...profile,segments:[points]};
    return{from,to,line:Array.from({length:n+1},(_,i)=>{const d=from+(to-from)*i/n;return`${x(d).toFixed(1)},${y(pointAt(own,d).e).toFixed(1)}`}).join('L')};
  });
  $('#profile-line').setAttribute('d',parts.map(p=>`M${p.line}`).join(''));
  $('#profile-area').setAttribute('d',parts.map(p=>`M${x(p.from).toFixed(1)},100L${p.line}L${x(p.to).toFixed(1)},100Z`).join(''));
  ui.profileChart.setAttribute('aria-valuemax',Math.round(profile.distance));
  ui.profileChart.setAttribute('aria-valuenow',0);
  ui.profileChart.setAttribute('aria-valuetext',`Inicio, ${meters(pointAt(profile,0).e)} de altitud`);
}
function hideCursor(){cursorDistance=null;ui.profileCursor.hidden=true;routeMarker?.remove();routeMarker=null}
function moveCursor(distance){
  const profile=route?.profile;
  if(!mapReady||!profile?.known)return;
  const point=pointAt(profile,distance),text=`Km ${(point.d/1000).toLocaleString('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1})} · ${meters(point.e)}`;
  cursorDistance=point.d;
  ui.profileCursor.hidden=false;
  ui.profileCursor.style.left=`${point.d/profile.distance*100}%`;
  ui.profileCursor.style.setProperty('--y',`${profileShape(profile)(point.e)}%`);
  ui.profileReadout.textContent=text;
  ui.profileChart.setAttribute('aria-valuenow',Math.round(point.d));
  ui.profileChart.setAttribute('aria-valuetext',text);
  if(!routeMarker){
    const element=document.createElement('div');
    element.className='route-marker';
    element.setAttribute('aria-hidden','true');
    routeMarker=new maplibregl.Marker({element}).setLngLat([point.lon,point.lat]).addTo(map);
    element.removeAttribute('tabindex');
  }else routeMarker.setLngLat([point.lon,point.lat]);
}
ui.profileToggle.onclick=()=>ui.profileToggle.setAttribute('aria-expanded',String(!ui.profile.classList.toggle('closed')));
const followPointer=event=>{const box=ui.profileChart.getBoundingClientRect();moveCursor((event.clientX-box.left)/box.width*(route?.profile?.distance||0))};
ui.profileChart.onpointerdown=event=>{ui.profileChart.setPointerCapture(event.pointerId);followPointer(event)};
ui.profileChart.onpointermove=followPointer;
ui.profileChart.onkeydown=event=>{
  const total=route?.profile?.distance||0,now=cursorDistance||0;
  const next={ArrowRight:now+total/100,ArrowUp:now+total/100,ArrowLeft:now-total/100,ArrowDown:now-total/100,PageUp:now+total/10,PageDown:now-total/10,Home:0,End:total}[event.key];
  if(next===undefined)return;
  event.preventDefault();
  moveCursor(next);
};
async function openRoute(file){
  try{
    route={lines:parseGPX(await file.text()),name:file.name};
    if(mapReady)drawRoute(route.lines,route.name);
    else if(!ui.fallback.hidden)status(`Ruta “${route.name}” preparada. Se abrirá al recuperar la vista 3D desde Menú → Diagnóstico técnico.`,'error');
    else status(`Ruta “${route.name}” preparada. Se abrirá en cuanto cargue el mapa.`);
  }catch(error){status(`No se pudo abrir la ruta: ${error.message}`,'error')}
}
function togglePanel(panel,scrim,open,opener){
  if(panel.classList.contains('open')===open)return;
  clearTimeout(scrimTimers.get(scrim));
  panel.classList.toggle('open',open);
  panel.inert=!open;
  panel.setAttribute('aria-hidden',String(!open));
  ui.experience.inert=Boolean(document.querySelector('.site-menu.open,.content-panel.open'));
  if(open){
    openers.set(panel,opener);
    scrim.hidden=false;
    requestAnimationFrame(()=>scrim.classList.toggle('visible',panel.classList.contains('open')));
    panel.querySelector('button').focus({preventScroll:true});
  }else{
    scrim.classList.remove('visible');
    scrimTimers.set(scrim,setTimeout(()=>scrim.hidden=true,350));
    openers.get(panel)?.focus({preventScroll:true});
  }
}
function menu(open){togglePanel(ui.menu,ui.menuScrim,open,ui.menuToggle);ui.menuToggle.setAttribute('aria-expanded',String(open))}
function section(key,opener){const s=SECTIONS[key];if(!s)return;if(ui.menu.contains(opener))opener=ui.menuToggle;menu(false);const cards=s.cards?`<div class="cards">${s.cards.map(([a,b])=>`<article class="info-card"><b>${a}</b><span>${b}</span></article>`).join('')}</div>`:'';ui.contentBody.innerHTML=`<p class="kicker">${s.kicker}</p><h2>${s.title}</h2><p class="lead">${s.lead}</p>${cards}${s.html||''}`;ui.content.scrollTop=0;togglePanel(ui.content,ui.contentScrim,true,opener)}
function closeSection(){togglePanel(ui.content,ui.contentScrim,false)}
ui.fly.onclick=()=>move({...CONFIG.overview,duration:7200});ui.home.onclick=origin;$('#brand-home').onclick=origin;ui.layer.onclick=()=>{if(!mapReady)return;plainRelief=!plainRelief;['satellite','orthophoto'].forEach(id=>map.setLayoutProperty(id,'visibility',plainRelief?'none':'visible'));map.setPaintProperty('hillshade','hillshade-exaggeration',plainRelief?SHADE.relief:SHADE.photo);ui.layer.querySelector('small').textContent=plainRelief?'Ortofoto':'Relieve'};document.querySelectorAll('[data-gpx]').forEach(b=>b.onclick=()=>ui.gpx.click());ui.gpx.onchange=async event=>{const file=event.target.files?.[0];if(file)await openRoute(file);event.target.value=''};ui.menuToggle.onclick=()=>menu(true);ui.diagnostics.addEventListener('close',()=>ui.menuToggle.focus());ui.menuClose.onclick=()=>menu(false);ui.menuScrim.onclick=()=>menu(false);document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>section(b.dataset.section,b));ui.contentClose.onclick=closeSection;ui.contentScrim.onclick=closeSection;$('#info-toggle').onclick=event=>section('discover',event.currentTarget);$('#diagnostic-toggle').onclick=()=>{menu(false);ui.diagnostics.showModal()};$('#retry').onclick=()=>{ui.diagnostics.close();start()};$('#copy-log').onclick=async()=>{try{await navigator.clipboard.writeText(logs.join('\n'));$('#copy-log').textContent='Copiado';setTimeout(()=>$('#copy-log').textContent='Copiar informe',1400)}catch(_){status('No se pudo copiar el informe.','error')}};window.addEventListener('error',e=>log('Error de aplicación',e.message));window.addEventListener('unhandledrejection',e=>log('Operación rechazada',e.reason?.message||e.reason));window.addEventListener('orientationchange',()=>setTimeout(()=>map?.resize(),250));document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!ui.diagnostics.open){menu(false);closeSection()}});start();
