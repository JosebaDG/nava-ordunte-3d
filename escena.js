'use strict';
// Controlador de «El valle en escena»: cámara, contorno y capa gráfica sobre el mapa.
// Usa las globales de app.js (map, ui, mapReady…), que ya existen cuando se abre la escena.
const scene={open:false,data:null,index:0,playing:false,arrived:false,token:0,elapsed:0,duration:0,drawn:0,clock:0,frame:0,outline:[],box:null,opener:null,flapTimer:0,plan:null,words:0,revealed:0,beat:0,landed:false,covered:false,blend:null};
const hud=Object.fromEntries(['root','count','type','title','also','flaps','card','facts','more','bars','profile','sources','say','live','play','ticks','tags','lines','frame','aim','guide','place','heading','tape','region','sound','marks'].map(key=>[key,document.querySelector(`#scene-${key}`)]));
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const now=()=>SCENES[scene.index];
// Los canales se recorren volando; con movimiento reducido se ven enteros y quietos.
const flying=()=>Boolean(now().canal)&&!calm();
const GESTURES=['dragstart','wheel','rotatestart','pitchstart','zoomstart'];
// En la vista general cada hito lleva su etiqueta y los tres vuelos comparten una.
const TAGS=[...SCENES.map((item,index)=>({...item,index})).filter(({index})=>index>0&&index<=PLACES),{id:FLIGHTS[0].id,short:'Camino del agua',flap:'8,4 km',at:[-3.26585,43.1398],index:PLACES+1}];
// Mismas condiciones que escena.css: ficha debajo del hito o pantalla apaisada de poca altura.
const low=()=>innerHeight<=480;
const tall=()=>!low()&&matchMedia('(max-width:800px),(max-width:1100px) and (orientation:portrait)').matches;
const escapeText=text=>text.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);

async function openScene(opener,id){
  if(!mapReady)return status('Los hitos se podrán recorrer cuando esté listo el mapa 3D.','error');
  const current=map;
  if(!scene.open)wakeSound();
  if(!scene.data)try{
    scene.data=await Promise.all(SCENE_DATA.map(async url=>{
      const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error(`HTTP ${response.status}`);
      return response.json();
    }));
    const channels=scene.data[2].features;
    scene.data[2]={features:FLIGHTS.map(({id,canal})=>({type:'Feature',properties:{hito:id,cerrado:false},geometry:{type:'LineString',coordinates:joinChannel(channels,canal).line}}))};
    scene.plans=Object.fromEntries(FLIGHTS.map(({id,canal,at})=>[id,planFlight(joinChannel(channels,canal),at)]));
  }catch(error){
    scene.data=null;
    restSound();
    log('Hitos no disponibles',error.message);
    return status('No se han podido abrir los hitos. Revisa la conexión y vuelve a pulsar Hitos.','error');
  }
  // El encuadre se calcula con el ancho del título: la letra tiene que estar cargada.
  await Promise.race([document.fonts.load('600 80px "Barlow Condensed"').catch(()=>{}),new Promise(done=>setTimeout(done,1500))]);
  if(!mapReady||map!==current){if(!scene.open)restSound();return}
  if(scene.open)return;
  // Si los canales aún se estaban descargando, no deben aparecer a mitad de la escena.
  if(water.on&&ui.water.hidden)pressWater(false);
  scene.open=true;
  // La portada desaparece al empezar: al salir, el foco va al botón Hitos de la barra.
  scene.opener=!opener||opener.closest('.welcome')?document.querySelector('#scene-button'):opener;
  scene.playing=!calm();
  explore(true);
  document.body.classList.add('in-scene');
  hud.root.hidden=false;
  GESTURES.forEach(name=>map.on(name,takeControl));
  ['mousedown','touchstart'].forEach(name=>map.on(name,takeFlight));
  map.transformCameraUpdate=followGround;
  hud.play.focus({preventScroll:true});
  scene.clock=performance.now();
  scene.frame=requestAnimationFrame(tick);
  showScene(Math.max(0,SCENES.findIndex(s=>s.id===id)));
}

function closeScene(){
  if(!scene.open)return;
  scene.open=false;
  scene.token++;
  cancelAnimationFrame(scene.frame);
  clearInterval(scene.flapTimer);
  hud.root.hidden=true;
  restSound();
  hud.say.textContent=hud.live.textContent='';
  document.body.classList.remove('in-scene');
  if(!map)return;
  GESTURES.forEach(name=>map.off(name,takeControl));
  ['mousedown','touchstart'].forEach(name=>map.off(name,takeFlight));
  map.stop();
  map.transformCameraUpdate=null;
  clearOutline();
  if(mapReady){
    const padding={top:0,right:0,bottom:0,left:0};
    if(calm())map.jumpTo({padding});else map.easeTo({padding,duration:700});
  }
  scene.opener?.focus({preventScroll:true});
}

function clearOutline(){
  SCENE_LAYERS.forEach(id=>map.getLayer(id)&&map.removeLayer(id));
  ['hitos','hitos-scan'].forEach(id=>map.getSource(id)&&map.removeSource(id));
}

// En cuanto la persona mueve el mapa, la cámara pasa a ser suya.
function takeControl(event){if(!event.originalEvent)return;scene.taken=true;play(false)}
// El vuelo coloca la cámara en cada fotograma: hay que soltarla ya al tocar el mapa, o el gesto no llegaría a empezar.
function takeFlight(event){if(flying()&&scene.arrived)takeControl(event)}

function play(on){
  scene.playing=on;
  hud.root.classList.toggle('playing',on);
  hud.play.setAttribute('aria-label',on?'Pausar el recorrido':'Reanudar el recorrido');
  hear('bed',on?1:.4);
  if(!scene.arrived)return;
  if(on&&flying()){
    if(scene.taken)scene.blend={from:{center:map.getCenter().toArray(),zoom:map.getZoom(),pitch:map.getPitch(),bearing:map.getBearing()},time:0};
    scene.ground=map.getCenterElevation();
    scene.taken=false;
  }else if(on){scene.taken=false;orbit()}else if(!scene.taken)map.stop();
}

function showScene(index){
  const token=++scene.token,item=SCENES[index],overview=item.id==='valle';
  scene.index=index;
  scene.arrived=scene.taken=false;
  scene.elapsed=scene.drawn=scene.revealed=scene.words=scene.beat=0;
  scene.landed=scene.covered=scene.scanned=false;
  scene.box=scene.blend=null;
  scene.plan=item.canal?scene.plans[item.id]:null;
  const flight=flying();
  map.stop();
  clearOutline();
  hud.root.classList.remove('arrived','landed');
  hud.root.classList.toggle('overview',overview);
  hud.root.classList.toggle('flying',flight);
  hear('cut');hear('tunnel',false);hear('mood',item.id);
  hud.root.style.setProperty('--scene',sceneColor(item.id));
  writeScene(item,index);
  play(scene.playing);
  const features=scene.data.flatMap(part=>part.features);
  const shapes=features.filter(f=>overview||f.properties.hito===item.id);
  scene.outline=shapes.flatMap(f=>{const line=f.geometry.coordinates,step=Math.ceil(line.length/90);return line.filter((_,i)=>i%step===0)});
  scene.shapes=sceneFeatures(features,item.id);
  map.addSource('hitos',{type:'geojson',lineMetrics:true,data:scene.shapes,attribution:'Contornos: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> y obra derivada de datos CC-BY 4.0 <a href="https://www.scne.es/">scne.es</a>'});
  // En los vuelos se escanea la central, no el canal entero.
  if(flight)scene.outline=ringAround(item.at,75);
  const look=item.view||{bearing:scene.plan.bearing[Math.round(scene.plan.bearing.length/2)],pitch:60};
  if(!overview)map.addSource('hitos-scan',{type:'geojson',lineMetrics:true,data:scanLines(flight?ringAround(item.at,150):scene.outline,look.bearing)});
  sceneLayers(overview?null:sceneColor(item.id),flight).forEach(layer=>map.addLayer(layer));
  const padding=scene.padding=scenePadding();
  if(flight){
    hud.marks.innerHTML=item.marks.map(([name])=>`<span>${name}</span>`).join('');
    scene.marks=item.marks.map(([,lon,lat])=>({at:[lon,lat],along:nearestAlong(scene.plan,[lon,lat])}));
    drawOutline(0);
    return travel({...flightAt(scene.plan,0,innerHeight).camera,padding},token,4200);
  }
  // En vertical, la vista general se mira más desde arriba para separar los hitos.
  const pitch=overview&&tall()?40:look.pitch;
  // Ríos y cresta: el desnivel que recorre la línea también ocupa alto en pantalla.
  const heights=scene.data[0].siluetas[item.id]?.alturas,relief=overview?900:shapes[0].properties.cerrado?150:Math.max(150,(Math.max(...heights)-Math.min(...heights))*CONFIG.exaggeration*1.6);
  const view=frameView(scene.outline,{bearing:look.bearing,pitch,relief,width:Math.max(80,innerWidth-padding.left-padding.right),height:Math.max(60,innerHeight-padding.top-padding.bottom)});
  const camera={center:view.center,zoom:Math.min(view.zoom-.12,look.zoom||15.4),bearing:look.bearing-(calm()?0:5),pitch,padding};
  travel(camera,token,overview?4200:3600);
}

const ringAround=([lon,lat],meters)=>Array.from({length:12},(_,i)=>[lon+Math.cos(i*Math.PI/6)*meters/(111195*Math.cos(lat*Math.PI/180)),lat+Math.sin(i*Math.PI/6)*meters/111195]);
// Metro del canal más cercano a un lugar: indica cuándo enseñar su nombre.
const nearestAlong=(plan,place)=>plan.raw.reduce((best,point,i)=>{const d=distanceBetween(point,place);return d<best[0]?[d,i/(plan.raw.length-1)*plan.length]:best},[Infinity,0])[1];

function travel(camera,token,duration){
  scene.camera=camera;
  scene.ground=map.getCenterElevation();
  scene.groundTime=performance.now();
  map.once('moveend',()=>setTimeout(()=>settle(camera,token),60));
  if(!calm())hear('travel',duration/1000);
  move({...camera,duration,curve:1.25});
}

// Durante una animación, MapLibre 5.24 conserva la altura del suelo de la que partió y una cima quedaría cientos de
// metros fuera de cuadro. Aquí la cámara se acerca poco a poco a la altura real del destino, según llega el relieve.
function followGround(){
  if(!scene.open||scene.taken||!scene.camera)return{};
  const time=performance.now(),step=Math.min(100,time-scene.groundTime),ground=map.queryTerrainElevation(scene.camera.center);
  scene.groundTime=time;
  // En vuelo se sigue el terreno con más calma, para que los baches no sacudan la imagen.
  if(ground!==null)scene.ground+=(ground-scene.ground)*(calm()?1:1-Math.exp(-step/(scene.arrived&&flying()?1100:320)));
  return{elevation:scene.ground};
}

// La escena empieza cuando el relieve del destino ha llegado y la cámara está a su altura.
function settle(camera,token,since=performance.now()){
  if(!scene.open||token!==scene.token)return;
  const waited=performance.now()-since,ground=map.queryTerrainElevation(camera.center);
  const ready=map.areTilesLoaded()&&(ground===null||Math.abs(ground-map.getCenterElevation())<3);
  if(scene.taken||ready||waited>4000)return arrive();
  map.once('moveend',()=>setTimeout(()=>settle(camera,token,since),calm()?120:0));
  map.easeTo({...camera,duration:calm()?0:250,essential:true});
}

function arrive(){
  const overview=now().id==='valle';
  scene.arrived=true;
  hud.root.classList.add('arrived');
  // Sin zona cerrada que iluminar, como en los ríos y la Peña, se oscurece menos.
  const closed=scene.data.some(part=>part.features.some(f=>f.properties.hito===now().id&&f.properties.cerrado));
  map.setPaintProperty('hito-mask','fill-opacity',closed?.44:flying()?.16:.28);
  map.setPaintProperty('hito-fill','fill-opacity',overview?.2:.1);
  if(flying())return;
  if(!overview)hear('land');
  say(now().text,MOODS[now().id]?.cue);
  // Con la cámara quieta, MapLibre puede reutilizar teselas dibujadas antes de llegar la línea: se recarga el trazado.
  if(calm()){drawOutline(1);map.getSource('hitos').setData(scene.shapes)}
  if(scene.playing)orbit();
}

// Llegada a la central: se abre la ficha y comienza el escaneo.
function land(){
  scene.landed=true;
  hud.root.classList.add('landed');
  map.setPaintProperty('hito-mask','fill-opacity',.4);
  hear('tunnel',false);hear('plant',1);hear('land');
  say(now().text);
}

function orbit(){
  if(calm())return;
  const rest=Math.max(0,scene.duration-scene.elapsed);
  if(rest>200)map.easeTo({bearing:map.getBearing()+12*rest/scene.duration,duration:rest,easing:t=>t,essential:true});
}

function drawOutline(progress){
  scene.drawn=progress;
  if(now().id==='valle'||!map.getLayer('hito-line'))return;
  const color=sceneColor(now().id),fast={validate:false};
  if(flying()){
    const{spans,length}=scene.plan;
    map.setPaintProperty('hito-line','line-gradient',flightReveal(spans,length,progress,color),fast);
    map.setPaintProperty('hito-glow','line-gradient',lineReveal(color,progress),fast);
    map.setPaintProperty('hito-comet','line-gradient',cometReveal(progress),fast);
    if(!progress)map.setPaintProperty('hito-case','line-gradient',lineReveal('#04110f',1),fast);
    return;
  }
  map.setPaintProperty('hito-glow','line-gradient',lineReveal(color,progress));
  map.setPaintProperty('hito-case','line-gradient',lineReveal('#04110f',progress));
  map.setPaintProperty('hito-line','line-gradient',lineReveal(color,progress));
}

function writeScene(item,index){
  const overview=item.id==='valle';
  hud.count.textContent=overview?'El valle en escena':item.canal?`Seguir el agua ${index-PLACES} / ${FLIGHTS.length}`:`Hito ${String(index).padStart(2,'0')} / ${String(PLACES).padStart(2,'0')}`;
  hud.type.textContent=item.type;
  hud.title.textContent=item.name;
  hud.title.classList.toggle('long',item.name.length>11);hud.title.classList.toggle('tall',/[ñáéíóú]/i.test(item.name));
  hud.also.textContent=item.also||'';
  hud.say.textContent=hud.live.textContent='';
  flap(item.flap||`${PLACES} HITOS`);
  hud.card.hidden=overview;
  showMore(false);
  hud.tags.hidden=!overview;
  hud.ticks.querySelectorAll('button').forEach((button,i)=>{
    button.setAttribute('aria-current',String(i===index));
    button.style.setProperty('--done',i<index?1:0);
  });
  scene.duration=6500+narration(item.text).length*260+(flying()?scene.plan.fly+FLIGHT.dive:0);
  hud.place.textContent=item.at?position(item.at):'';
  if(overview)return;
  const used=[];
  const note=key=>{if(!used.includes(key))used.push(key);return used.indexOf(key)+1};
  const facts=[...item.facts];
  if(item.id!=='nava'&&!item.canal)facts.push(['Desde Nava, en línea recta',`${kilometers(distanceBetween(SCENES[1].at,item.at))} al ${heading(bearingBetween(SCENES[1].at,item.at))}`]);
  hud.facts.innerHTML=facts.map(([name,value,source])=>`<div><dt>${escapeText(name)}</dt><dd>${escapeText(value)}${source?`<sup>${note(source)}</sup>`:''}</dd></div>`).join('');
  const shape=scene.data[0].siluetas[item.id];
  hud.bars.innerHTML=bars(shape.alturas).map(height=>`<i style="height:${height}%"></i>`).join('');
  hud.profile.textContent=`${item.profile} · ${kilometers(shape.km*1000)}`;
  if(WATER_TYPES.includes(item.id)||item.canal)note('osm');
  note('mdt');
  hud.sources.innerHTML=`Fuentes: ${used.map((key,i)=>`<a href="${SOURCES[key][1]}" target="_blank" rel="noreferrer"><b>${i+1}</b> ${SOURCES[key][0]}</a>`).join(' ')}`;
}

// En pantallas pequeñas la ficha muestra dos datos; al abrirla entera, el recorrido espera.
function showMore(on){
  hud.card.classList.toggle('full',on);
  hud.card.scrollTop=0;
  hud.more.textContent=on?'Menos':'Más';
  hud.more.setAttribute('aria-expanded',on);
}

// Panel de aeropuerto: cada letra gira hasta encontrar la suya.
function flap(text){
  clearInterval(scene.flapTimer);
  hud.flaps.setAttribute('aria-label',text.toLowerCase());
  hud.flaps.innerHTML=[...text].map(letter=>`<span class="${letter===' '?'space':letter==='.'?'dot':''}">${letter}</span>`).join('');
  if(calm())return;
  hear('flap',12+text.length*5,.055);
  const cells=[...hud.flaps.children],pool='0123456789';
  let turn=0;
  scene.flapTimer=setInterval(()=>{
    turn++;
    cells.forEach((cell,i)=>{
      if(cell.className||!/\d/.test(text[i]))return;
      const settled=turn>12+i*5;
      cell.textContent=settled?text[i]:pool[(turn*7+i*3)%10];
      cell.classList.toggle('turning',false);
      cell.style.transform=settled?'':`scaleY(${turn%2?.72:1})`;
    });
    if(turn>12+cells.length*5)clearInterval(scene.flapTimer);
  },55);
}

// Las palabras, las notas, el escáner y las filas de la ficha avanzan con el mismo compás.
function say(text,cue){
  const words=narration(text),final=!flying()||scene.landed;
  scene.revealed=0;
  scene.words=words.length;
  hear('words',words);
  if(cue)sound.on&&sound.engine?.cues[cue](sound.engine.context.currentTime+.1);
  if(final&&now().id!=='valle'){
    const rows=[...hud.facts.children,hud.bars,hud.profile,hud.sources];
    rows.forEach((row,i)=>{
      const delay=(WORD_DELAY+Math.floor((i+.5)*words.length/rows.length)*WORD_MS)/1000;
      row.style.setProperty('--at',`${delay}s`);
      if(row.offsetParent&&!calm())hear('row',delay);
    });
    if(!calm())hear('scan',(WORD_DELAY+words.length*WORD_MS)/1000);
  }
  hud.live.textContent=words.map(w=>w.word).join(' ');
  hud.say.innerHTML=words.map(({word,mark},i)=>`<span style="--i:${i}"${mark?' class="mark"':''}>${escapeText(word)}</span>`).join(' ');
}

// Hueco libre entre el título, la ficha y los mandos.
function scenePadding(){
  const title=hud.root.querySelector('.scene-head').getBoundingClientRect(),foot=hud.root.querySelector('.scene-foot').getBoundingClientRect();
  const card=hud.card.hidden?null:hud.card.getBoundingClientRect();
  if(!card&&low())return{top:130,bottom:innerHeight-foot.top+4,left:title.right+30,right:70};
  if(!tall())return{top:card?Math.min(70,innerHeight*.16):title.bottom-10,bottom:innerHeight-foot.top+(low()?18:30),left:!card?40:low()?Math.min(title.right+26,innerWidth*.42):Math.min(title.right*.72,innerWidth*.3),right:card?innerWidth-card.left+50:40};
  return{top:title.bottom+(!card?innerHeight<700?126:80:hud.region.offsetWidth?36:20),bottom:innerHeight-(card||foot).top+18,left:34,right:34};
}

function tick(time){
  if(!scene.open)return;
  const step=Math.min(100,time-scene.clock);
  scene.clock=time;
  if(scene.arrived){
    if(flying())fly(step);
    if(scene.words&&!scene.scanned&&(scene.landed||!flying()))reveal(step);
    if(scene.playing){
      scene.elapsed+=step;
      if(scene.elapsed>=scene.duration){
        // Al terminar el último hito vuelve la vista general y el recorrido queda en pausa.
        const end=scene.index===SCENES.length-1;
        if(end)scene.playing=false;
        scene.frame=requestAnimationFrame(tick);
        return showScene(end?0:scene.index+1);
      }
    }
    hud.ticks.children[scene.index].style.setProperty('--done',Math.min(1,scene.elapsed/scene.duration));
  }
  drawHud();
  scene.frame=requestAnimationFrame(tick);
}

// El escáner barre el terreno y el perímetro se dibuja, a golpe de palabra.
function reveal(step){
  if(now().id==='valle'||calm())return;
  scene.revealed+=step;
  const progress=beatProgress(scene.revealed,scene.words);
  if(!scene.landed)drawOutline(progress);
  map.setPaintProperty('hito-scan','line-gradient',scanReveal(now().canal||WATER_TYPES.includes(now().id)?[79,230,255]:now().id==='nava'?[255,243,214]:[255,150,90],progress),{validate:false});
  hud.place.textContent=`Escaneando ${String(Math.round(progress*100)).padStart(3,'\u2007')} %`;
  if(progress<1)return;
  scene.scanned=true;
  hud.place.textContent=position(now().at);
  map.setPaintProperty('hito-scan','line-opacity',0);
  hear('done');
}

function fly(step){
  const item=now(),{plan}=scene;
  const state=scene.state=flightAt(plan,scene.elapsed,innerHeight);
  if(!scene.playing&&scene.beat)return;
  if(!scene.taken&&scene.playing){
    let{camera}=state;
    if(scene.blend){
      scene.blend.time+=step;
      camera=blendCamera(scene.blend.from,camera,scene.blend.time/1400);
      if(scene.blend.time>=1400)scene.blend=null;
    }
    scene.camera=camera;
    map.jumpTo({...camera,padding:scene.padding});
  }
  drawOutline(state.progress);
  const beat=item.beats[scene.beat];
  if(beat&&!scene.landed&&state.distance>=beat[0]){scene.beat++;say(beat[1],beat[2])}
  if(state.covered!==scene.covered&&!scene.landed){scene.covered=state.covered;hear('tunnel',state.covered)}
  if(state.landed&&!scene.landed)land();
}

function drawHud(){
  const bearing=(map.getBearing()+360)%360,width=innerWidth,height=innerHeight;
  hud.heading.textContent=`Rumbo ${String(Math.round(bearing)%360).padStart(3,'0')}° ${heading(bearing)}`;
  hud.tape.style.transform=`translateX(${-(bearing+360)*4}px)`;
  if(now().id==='valle')return drawTags(width);
  const flight=flying()&&!scene.landed;
  if(flying())drawMarks(width);
  const points=scene.outline.map(p=>map.project(p)).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!points.length)return;
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),aim=map.project(flight&&scene.state?scene.state.head:now().at),pad=16;
  const clamp=(value,low,high)=>Math.min(Math.max(value,low),high);
  hud.aim.setAttribute('transform',`translate(${aim.x},${aim.y})`);
  if(flight)return followHead(aim,width);
  const target=[clamp(Math.min(...xs,aim.x)-pad,10,width-60),clamp(Math.min(...ys,aim.y)-pad,10,height-60),clamp(Math.max(...xs,aim.x)+pad,60,width-10),clamp(Math.max(...ys,aim.y)+pad,60,height-10)];
  scene.box=scene.box&&!calm()?scene.box.map((value,i)=>value+(target[i]-value)*.22):target;
  const[left,top,right,bottom]=scene.box,arm=Math.min(26,(right-left)/3,(bottom-top)/3);
  hud.frame.setAttribute('d',`M${left},${top+arm}V${top}H${left+arm}M${right-arm},${top}H${right}V${top+arm}M${right},${bottom-arm}V${bottom}H${right-arm}M${left+arm},${bottom}H${left}V${bottom-arm}`);
  const head=hud.root.querySelector('.scene-head').getBoundingClientRect();
  hud.region.style.transform=`translate(${clamp(top-20<head.bottom?Math.max(left,head.right+12):left,10,width-200)}px,${top-20}px)`;
  const card=hud.card.getBoundingClientRect();
  if(card.left>right)hud.guide.setAttribute('d',`M${right},${(top+bottom)/2}H${(right+card.left)/2}V${card.top+22}H${card.left}`);
  else if(card.top>bottom)hud.guide.setAttribute('d',`M${(left+right)/2},${bottom}V${card.top}`);
  else hud.guide.setAttribute('d','');
}

// Durante el vuelo, los datos viajan pegados a la cabeza del agua.
function followHead(aim,width){
  hud.frame.setAttribute('d','');hud.guide.setAttribute('d','');
  if(!scene.state||!scene.arrived)return;
  const{distance,progress,covered}=scene.state,heights=scene.data[0].siluetas[now().id].alturas;
  const text=`Km ${(distance/1000).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})} · Terreno ${Math.round(sample(heights,progress*(heights.length-1)))} m · ${covered?'Cubierto':'A cielo abierto'}`;
  if(hud.place.textContent!==text)hud.place.textContent=text;
  const box=hud.region.offsetWidth;
  hud.region.style.transform=`translate(${Math.min(Math.max(aim.x+22,10),width-box-10)}px,${aim.y+20}px)`;
}

// Nombres de los lugares que se van dejando a los lados.
function drawMarks(width){
  const at=scene.state?.distance??-1,spans=[...hud.marks.children],head=hud.root.querySelector('.scene-head').getBoundingClientRect();
  const seen=spans.map((node,i)=>({node,...scene.marks[i]})).filter(({node,along})=>{
    const on=scene.arrived&&!scene.landed&&at>=along-1100&&at<=along+120;
    if(!on)node.classList.remove('on');
    return on;
  }).map(({node,at})=>({...pick(map.project(at)),width:node.offsetWidth,height:node.offsetHeight,node}));
  const near=(tag,box,gap=6)=>tag.left<box.right+gap&&tag.left+tag.width>box.left-gap&&tag.top<box.bottom+gap&&tag.top+tag.height>box.top-gap;
  const data=hud.region.getBoundingClientRect();
  const placed=stackTags(seen,{lift:46,gap:6,left:10,right:width-10,top:tall()?head.bottom+6:60}).map(tag=>near(tag,data)?{...tag,top:data.top-tag.height-8}:tag);
  // Un nombre que quedaría bajo el título espera a que el vuelo lo saque de ahí.
  placed.forEach(tag=>tag.node.classList.toggle('on',!near(tag,head)));
  placed.forEach(({node,left,top})=>node.style.transform=`translate(${Math.round(left)}px,${Math.round(top)}px)`);
  hud.lines.setAttribute('d',tagLines(placed.filter(tag=>!near(tag,head))));
}

const tagLines=placed=>placed.map(({x,y,left,top,width:w,height:h})=>`M${Math.min(Math.max(x,left+4),left+w-4)},${top+h}L${x},${y}m-3,0a3,3 0 1,0 6,0a3,3 0 1,0 -6,0`).join('');

function drawTags(width){
  const buttons=[...hud.tags.children];
  const head=hud.root.querySelector('.scene-head').getBoundingClientRect();
  const tags=buttons.map((button,i)=>({...pick(map.project(TAGS[i].at)),width:button.offsetWidth,height:button.offsetHeight,button}));
  const placed=stackTags(tags,{lift:innerHeight<700?12:tall()?20:34,gap:tall()||low()?4:6,left:10,right:width-10,top:tall()?head.bottom+4:low()?12:60});
  placed.forEach(({button,left,top})=>button.style.transform=`translate(${Math.round(left)}px,${Math.round(top)}px)`);
  hud.lines.setAttribute('d',tagLines(placed));
}
const pick=({x,y})=>({x,y});

hud.ticks.innerHTML=SCENES.map(({name,canal})=>`<button type="button" aria-label="${canal?'Seguir el agua: ':''}${name}"${canal?' class="water"':''}><i></i></button>`).join('');
hud.tags.innerHTML=TAGS.map(({short,flap:height,id})=>`<button type="button" style="--scene:${sceneColor(id)}"><b>${short}</b><small>${height.toLowerCase()}</small></button>`).join('');
hud.tape.innerHTML=Array.from({length:25},(_,i)=>`<span style="left:${i*180}px">${COMPASS[i%8]}</span>`).join('');
const stepScene=by=>showScene((scene.index+by+SCENES.length)%SCENES.length);
hud.ticks.onclick=event=>{const index=[...hud.ticks.children].indexOf(event.target.closest('button'));if(index>=0)showScene(index)};
hud.tags.onclick=event=>{const index=[...hud.tags.children].indexOf(event.target.closest('button'));if(index>=0){hud.play.focus({preventScroll:true});showScene(TAGS[index].index)}};
hud.play.onclick=()=>play(!scene.playing);
hud.more.onclick=()=>{const on=!hud.card.classList.contains('full');showMore(on);if(on)play(false)};
hud.sound.onclick=()=>{
  sound.on=!sound.on;
  hud.sound.setAttribute('aria-pressed',String(sound.on));
  if(!sound.on)return restSound(.15);
  wakeSound();
  hear('mood',now().id);hear('bed',scene.playing?1:.4);
  if(scene.landed)hear('plant',1);
  if(scene.covered&&!scene.landed)hear('tunnel',true);
};
document.querySelector('#scene-prev').onclick=()=>stepScene(-1);
document.querySelector('#scene-next').onclick=()=>stepScene(1);
document.querySelector('#scene-close').onclick=closeScene;
// Safari no da el foco a un botón al pulsarlo: las flechas se atienden en toda la página mientras dura la escena.
document.addEventListener('keydown',event=>{
  const by={ArrowRight:1,ArrowLeft:-1}[event.key];
  if(!scene.open||!by||event.altKey||event.ctrlKey||event.metaKey)return;
  event.preventDefault();
  event.stopPropagation();
  stepScene(by);
},true);
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeScene()});
window.addEventListener('resize',()=>{if(scene.open){clearTimeout(scene.resize);scene.resize=setTimeout(()=>{
  if(!scene.open)return;
  // Un vuelo en marcha no vuelve a empezar: basta con recolocar la cámara.
  if(flying()&&scene.arrived)scene.padding=scenePadding();else showScene(scene.index);
},350)}});
document.addEventListener('click',event=>{
  const opener=event.target.closest('[data-scene]');
  if(!opener)return;
  const inPanel=ui.content.contains(opener);
  if(inPanel)closeSection();
  openScene(inPanel?document.querySelector('#scene-button'):opener,opener.dataset.scene);
});
