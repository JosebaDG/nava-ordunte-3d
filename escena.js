'use strict';
// Controlador de «El valle en escena»: cámara, contorno y capa gráfica sobre el mapa.
// Usa las globales de app.js (map, ui, mapReady…), que ya existen cuando se abre la escena.
const scene={open:false,data:null,index:0,playing:false,arrived:false,token:0,elapsed:0,duration:0,drawn:0,clock:0,frame:0,outline:[],box:null,opener:null,flapTimer:0};
const hud=Object.fromEntries(['root','count','type','title','also','flaps','card','facts','more','bars','profile','sources','say','live','play','ticks','tags','lines','frame','aim','guide','place','heading','tape','region'].map(key=>[key,document.querySelector(`#scene-${key}`)]));
const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const now=()=>SCENES[scene.index];
// Mismas condiciones que escena.css: ficha debajo del hito o pantalla apaisada de poca altura.
const low=()=>innerHeight<=480;
const tall=()=>!low()&&matchMedia('(max-width:800px),(max-width:1100px) and (orientation:portrait)').matches;
const escapeText=text=>text.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);

async function openScene(opener,id){
  if(!mapReady)return status('Los hitos se podrán recorrer cuando esté listo el mapa 3D.','error');
  const current=map;
  if(!scene.data)try{
    scene.data=await Promise.all(SCENE_DATA.map(async url=>{
      const response=await fetch(url,{signal:AbortSignal.timeout(12000)});
      if(!response.ok)throw Error(`HTTP ${response.status}`);
      return response.json();
    }));
  }catch(error){
    log('Hitos no disponibles',error.message);
    return status('No se han podido abrir los hitos. Revisa la conexión y vuelve a pulsar Hitos.','error');
  }
  // El encuadre se calcula con el ancho del título: la letra tiene que estar cargada.
  await Promise.race([document.fonts.load('600 80px "Barlow Condensed"').catch(()=>{}),new Promise(done=>setTimeout(done,1500))]);
  if(!mapReady||map!==current||scene.open)return;
  // Si los canales aún se estaban descargando, no deben aparecer a mitad de la escena.
  if(water.on&&ui.water.hidden)pressWater(false);
  scene.open=true;
  // La portada desaparece al empezar: al salir, el foco va al botón Hitos de la barra.
  scene.opener=!opener||opener.closest('.welcome')?document.querySelector('#scene-button'):opener;
  scene.playing=!calm();
  explore(true);
  document.body.classList.add('in-scene');
  hud.root.hidden=false;
  ['dragstart','wheel','rotatestart','pitchstart','zoomstart'].forEach(name=>map.on(name,takeControl));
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
  hud.say.textContent=hud.live.textContent='';
  document.body.classList.remove('in-scene');
  if(!map)return;
  ['dragstart','wheel','rotatestart','pitchstart','zoomstart'].forEach(name=>map.off(name,takeControl));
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
  if(map.getSource('hitos'))map.removeSource('hitos');
}

// En cuanto la persona mueve el mapa, la cámara pasa a ser suya.
function takeControl(event){if(!event.originalEvent)return;scene.taken=true;play(false)}

function play(on){
  scene.playing=on;
  hud.root.classList.toggle('playing',on);
  hud.play.setAttribute('aria-label',on?'Pausar el recorrido':'Reanudar el recorrido');
  if(!scene.arrived)return;
  if(on){scene.taken=false;orbit()}else if(!scene.taken)map.stop();
}

function showScene(index){
  const token=++scene.token,item=SCENES[index],overview=item.id==='valle';
  scene.index=index;
  scene.arrived=scene.taken=false;
  scene.elapsed=scene.drawn=0;
  scene.box=null;
  map.stop();
  clearOutline();
  hud.root.classList.remove('arrived');
  hud.root.classList.toggle('overview',overview);
  hud.root.style.setProperty('--scene',sceneColor(item.id));
  writeScene(item,index);
  play(scene.playing);
  const features=scene.data.flatMap(part=>part.features);
  const shapes=features.filter(f=>overview||f.properties.hito===item.id);
  scene.outline=shapes.flatMap(f=>{const line=f.geometry.coordinates,step=Math.ceil(line.length/90);return line.filter((_,i)=>i%step===0)});
  map.addSource('hitos',{type:'geojson',lineMetrics:true,data:sceneFeatures(features,item.id),attribution:'Contornos: © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> y obra derivada de datos CC-BY 4.0 <a href="https://www.scne.es/">scne.es</a>'});
  sceneLayers(overview?null:sceneColor(item.id)).forEach(layer=>map.addLayer(layer));
  const padding=scenePadding();
  // En vertical, la vista general se mira más desde arriba para separar los hitos.
  const pitch=overview&&tall()?40:item.view.pitch;
  // Ríos y cresta: el desnivel que recorre la línea también ocupa alto en pantalla.
  const heights=scene.data[0].siluetas[item.id]?.alturas,relief=overview?900:shapes[0].properties.cerrado?150:Math.max(150,(Math.max(...heights)-Math.min(...heights))*CONFIG.exaggeration*1.6);
  const view=frameView(scene.outline,{bearing:item.view.bearing,pitch,relief,width:Math.max(80,innerWidth-padding.left-padding.right),height:Math.max(60,innerHeight-padding.top-padding.bottom)});
  const camera={center:view.center,zoom:Math.min(view.zoom-.12,item.view.zoom||15.4),bearing:item.view.bearing-(calm()?0:5),pitch,padding};
  scene.camera=camera;
  scene.ground=map.getCenterElevation();
  scene.groundTime=performance.now();
  map.once('moveend',()=>setTimeout(()=>settle(camera,token),60));
  move({...camera,duration:overview?4200:3600,curve:1.25});
}

// Durante una animación, MapLibre 5.24 conserva la altura del suelo de la que partió y una cima quedaría cientos de
// metros fuera de cuadro. Aquí la cámara se acerca poco a poco a la altura real del destino, según llega el relieve.
function followGround(){
  if(!scene.open||scene.taken||!scene.camera)return{};
  const time=performance.now(),step=Math.min(100,time-scene.groundTime),ground=map.queryTerrainElevation(scene.camera.center);
  scene.groundTime=time;
  if(ground!==null)scene.ground+=(ground-scene.ground)*(calm()?1:1-Math.exp(-step/320));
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
  map.setPaintProperty('hito-mask','fill-opacity',closed?.44:.28);
  map.setPaintProperty('hito-fill','fill-opacity',overview?.2:.1);
  say(now().text);
  if(calm())drawOutline(1);
  if(scene.playing)orbit();
}

function orbit(){
  if(calm())return;
  const rest=Math.max(0,scene.duration-scene.elapsed);
  if(rest>200)map.easeTo({bearing:map.getBearing()+12*rest/scene.duration,duration:rest,easing:t=>t,essential:true});
}

function drawOutline(progress){
  scene.drawn=progress;
  if(now().id==='valle'||!map.getLayer('hito-line'))return;
  const color=sceneColor(now().id);
  map.setPaintProperty('hito-glow','line-gradient',lineReveal(color,progress));
  map.setPaintProperty('hito-case','line-gradient',lineReveal('#04110f',progress));
  map.setPaintProperty('hito-line','line-gradient',lineReveal(color,progress));
}

function writeScene(item,index){
  const last=SCENES.length-1,overview=item.id==='valle';
  hud.count.textContent=overview?'El valle en escena':`Hito ${String(index).padStart(2,'0')} / ${String(last).padStart(2,'0')}`;
  hud.type.textContent=item.type;
  hud.title.textContent=item.name;
  hud.title.classList.toggle('long',item.name.length>11);hud.title.classList.toggle('tall',/[ñáéíóú]/i.test(item.name));
  hud.also.textContent=item.also||'';
  hud.say.textContent=hud.live.textContent='';
  flap(item.flap||`${last} HITOS`);
  hud.card.hidden=overview;
  showMore(false);
  hud.tags.hidden=!overview;
  hud.ticks.querySelectorAll('button').forEach((button,i)=>{
    button.setAttribute('aria-current',String(i===index));
    button.style.setProperty('--done',i<index?1:0);
  });
  scene.duration=6500+narration(item.text).length*260;
  hud.place.textContent=item.at?position(item.at):'';
  if(overview)return;
  const used=[];
  const note=key=>{if(!used.includes(key))used.push(key);return used.indexOf(key)+1};
  const facts=[...item.facts];
  if(item.id!=='nava')facts.push(['Desde Nava, en línea recta',`${kilometers(distanceBetween(SCENES[1].at,item.at))} al ${heading(bearingBetween(SCENES[1].at,item.at))}`]);
  hud.facts.innerHTML=facts.map(([name,value,source])=>`<div><dt>${escapeText(name)}</dt><dd>${escapeText(value)}${source?`<sup>${note(source)}</sup>`:''}</dd></div>`).join('');
  const shape=scene.data[0].siluetas[item.id];
  hud.bars.innerHTML=bars(shape.alturas).map(height=>`<i style="height:${height}%"></i>`).join('');
  hud.profile.textContent=`${item.profile} · ${kilometers(shape.km*1000)}`;
  if(WATER_TYPES.includes(item.id))note('osm');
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

function say(text){
  const words=narration(text);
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
    if(scene.drawn<1)drawOutline(Math.min(1,scene.drawn+step/2200));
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

function drawHud(){
  const bearing=(map.getBearing()+360)%360,width=innerWidth,height=innerHeight;
  hud.heading.textContent=`Rumbo ${String(Math.round(bearing)%360).padStart(3,'0')}° ${heading(bearing)}`;
  hud.tape.style.transform=`translateX(${-(bearing+360)*4}px)`;
  if(now().id==='valle')return drawTags(width);
  const points=scene.outline.map(p=>map.project(p)).filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y));
  if(!points.length)return;
  const xs=points.map(p=>p.x),ys=points.map(p=>p.y),aim=map.project(now().at),pad=16;
  const clamp=(value,low,high)=>Math.min(Math.max(value,low),high);
  const target=[clamp(Math.min(...xs,aim.x)-pad,10,width-60),clamp(Math.min(...ys,aim.y)-pad,10,height-60),clamp(Math.max(...xs,aim.x)+pad,60,width-10),clamp(Math.max(...ys,aim.y)+pad,60,height-10)];
  scene.box=scene.box&&!calm()?scene.box.map((value,i)=>value+(target[i]-value)*.22):target;
  const[left,top,right,bottom]=scene.box,arm=Math.min(26,(right-left)/3,(bottom-top)/3);
  hud.frame.setAttribute('d',`M${left},${top+arm}V${top}H${left+arm}M${right-arm},${top}H${right}V${top+arm}M${right},${bottom-arm}V${bottom}H${right-arm}M${left+arm},${bottom}H${left}V${bottom-arm}`);
  hud.aim.setAttribute('transform',`translate(${aim.x},${aim.y})`);
  const head=hud.root.querySelector('.scene-head').getBoundingClientRect();
  hud.region.style.transform=`translate(${clamp(top-20<head.bottom?Math.max(left,head.right+12):left,10,width-200)}px,${top-20}px)`;
  const card=hud.card.getBoundingClientRect();
  if(card.left>right)hud.guide.setAttribute('d',`M${right},${(top+bottom)/2}H${(right+card.left)/2}V${card.top+22}H${card.left}`);
  else if(card.top>bottom)hud.guide.setAttribute('d',`M${(left+right)/2},${bottom}V${card.top}`);
  else hud.guide.setAttribute('d','');
}

function drawTags(width){
  const buttons=[...hud.tags.children];
  const head=hud.root.querySelector('.scene-head').getBoundingClientRect();
  const tags=buttons.map((button,i)=>({...pick(map.project(SCENES[i+1].at)),width:button.offsetWidth,height:button.offsetHeight,button}));
  const placed=stackTags(tags,{lift:innerHeight<700?12:tall()?20:34,gap:tall()||low()?4:6,left:10,right:width-10,top:tall()?head.bottom+4:low()?12:60});
  placed.forEach(({button,left,top})=>button.style.transform=`translate(${Math.round(left)}px,${Math.round(top)}px)`);
  hud.lines.setAttribute('d',placed.map(({x,y,left,top,width:w,height:h})=>`M${Math.min(Math.max(x,left+4),left+w-4)},${top+h}L${x},${y}m-3,0a3,3 0 1,0 6,0a3,3 0 1,0 -6,0`).join(''));
}
const pick=({x,y})=>({x,y});

hud.ticks.innerHTML=SCENES.map(({name})=>`<button type="button" aria-label="${name}"><i></i></button>`).join('');
hud.tags.innerHTML=SCENES.slice(1).map(({short,flap:height,id})=>`<button type="button" style="--scene:${sceneColor(id)}"><b>${short}</b><small>${height.toLowerCase()}</small></button>`).join('');
hud.tape.innerHTML=Array.from({length:25},(_,i)=>`<span style="left:${i*180}px">${COMPASS[i%8]}</span>`).join('');
const stepScene=by=>showScene((scene.index+by+SCENES.length)%SCENES.length);
hud.ticks.onclick=event=>{const index=[...hud.ticks.children].indexOf(event.target.closest('button'));if(index>=0)showScene(index)};
hud.tags.onclick=event=>{const index=[...hud.tags.children].indexOf(event.target.closest('button'));if(index>=0){hud.play.focus({preventScroll:true});showScene(index+1)}};
hud.play.onclick=()=>play(!scene.playing);
hud.more.onclick=()=>{const on=!hud.card.classList.contains('full');showMore(on);if(on)play(false)};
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
window.addEventListener('resize',()=>{if(scene.open){clearTimeout(scene.resize);scene.resize=setTimeout(()=>scene.open&&showScene(scene.index),350)}});
document.addEventListener('click',event=>{
  const opener=event.target.closest('[data-scene]');
  if(!opener)return;
  const inPanel=ui.content.contains(opener);
  if(inPanel)closeSection();
  openScene(inPanel?document.querySelector('#scene-button'):opener);
});
