'use strict';
// «Seguir el agua»: geometría y cámara de los vuelos sobre los canales, y ritmo de las escenas. Cálculo puro, sin mapa.
// El trazado sale de data/agua.geojson (OpenStreetMap, ODbL) y las paradas están en hitos.js.
const FLIGHT={step:25,pitch:70,zoom:15.95,height:900,ramp:.14,dive:4500,plantPitch:55,plantZoom:.95,turn:38,orbit:1.8,smooth:170,look:520};
// Cada palabra dura una semicorchea a 79 pulsaciones por minuto: imagen y sonido comparten este compás.
const WORD_MS=190,WORD_DELAY=200;

const mix=(a,b,t)=>a+(b-a)*t;
const clampTo=(value,low,high)=>Math.min(Math.max(value,low),high);
const smoothstep=t=>{const x=clampTo(t,0,1);return x*x*(3-2*x)};

// Une los tramos de un canal, que ya vienen en el sentido del agua, y anota cuáles van cubiertos.
function joinChannel(features,id){
  const line=[],spans=[];
  let length=0;
  for(const{geometry,properties}of features){
    if(properties.canal!==id||geometry.type!=='LineString')continue;
    const from=length,covered=properties.tipo!=='abierto';
    geometry.coordinates.forEach((point,i)=>{
      const last=line[line.length-1];
      if(last&&last[0]===point[0]&&last[1]===point[1])return;
      if(last)length+=distanceBetween(last,point);
      line.push(point);
    });
    const previous=spans[spans.length-1];
    if(previous&&previous.covered===covered)previous.to=length;else spans.push({from,to:length,covered});
  }
  return{line,spans,length};
}

// Punto a `distance` metros del comienzo de la línea.
function alongLine(line,total,distance){
  let left=clampTo(distance,0,total);
  for(let i=1;i<line.length;i++){
    const part=distanceBetween(line[i-1],line[i]);
    if(left<=part||i===line.length-1){const t=part?Math.min(1,left/part):0;return[mix(line[i-1][0],line[i][0],t),mix(line[i-1][1],line[i][1],t)]}
    left-=part;
  }
  return line[0];
}

// La cámara no copia cada curva: sigue una línea suavizada y mira hacia donde estará el agua más adelante.
function planFlight({line,spans,length},plant){
  const count=Math.max(2,Math.round(length/FLIGHT.step)),at=i=>clampTo(i,0,count),span=length/count;
  const raw=Array.from({length:count+1},(_,i)=>alongLine(line,length,i*span));
  const around=(list,reach)=>{const n=Math.round(reach/span);return list.map((_,i)=>{let x=0,y=0;for(let k=-n;k<=n;k++){const p=list[at(i+k)];x+=p[0];y+=p[1]}return[x/(2*n+1),y/(2*n+1)]})};
  const center=around(raw,FLIGHT.smooth);
  const ahead=Math.round(FLIGHT.look/span);
  let previous=null;
  const turned=center.map((_,i)=>{
    const from=Math.min(at(i-Math.round(ahead/3)),count-ahead),to=at(i+ahead);
    let value=bearingBetween(center[Math.max(0,from)],center[to]);
    if(previous!==null)value+=Math.round((previous-value)/360)*360;
    previous=value;
    return value;
  });
  const bearing=around(turned.map(v=>[v,0]),260).map(p=>p[0]);
  // Unos 90 m por segundo, sin que el tramo corto se haga breve ni el largo pesado.
  return{line,spans,length,plant,raw,center,bearing,fly:10000+length*7};
}

// Arranca y frena con suavidad; en medio, velocidad constante.
function flightProgress(t){
  const r=FLIGHT.ramp,u=clampTo(t,0,1),k=2*r*(1-r);
  return u<r?u*u/k:u>1-r?1-(1-u)**2/k:(u-r/2)/(1-r);
}
function flightTime(plan,distance){
  let low=0,high=1;
  for(let i=0;i<30;i++){const mid=(low+high)/2;if(flightProgress(mid)*plan.length<distance)low=mid;else high=mid}
  return high*plan.fly;
}

function sample(list,position){
  const i=Math.min(Math.floor(position),list.length-2),t=position-i;
  return Array.isArray(list[0])?[mix(list[i][0],list[i+1][0],t),mix(list[i][1],list[i+1][1],t)]:mix(list[i],list[i+1],t);
}

// Cámara y estado del vuelo a los `ms` milisegundos: sigue el canal, cae sobre la central y gira a su alrededor.
function flightAt(plan,ms,height=FLIGHT.height){
  const progress=flightProgress(ms/plan.fly),position=progress*(plan.center.length-1),distance=progress*plan.length;
  // El zoom compensa la altura de la pantalla para volar a la misma altura en un móvil apaisado que en un escritorio.
  const zoom=FLIGHT.zoom+Math.log2(height/FLIGHT.height),center=sample(plan.center,position),bearing=sample(plan.bearing,position);
  const dive=smoothstep((ms-plan.fly)/FLIGHT.dive),rest=Math.max(0,ms-plan.fly-FLIGHT.dive)/1000;
  const covered=plan.spans.some(s=>s.covered&&distance>=s.from&&distance<=s.to);
  return{
    progress,distance,covered,landed:ms>=plan.fly+FLIGHT.dive*.8,head:sample(plan.raw,progress*(plan.raw.length-1)),
    camera:{
      center:[mix(center[0],plan.plant[0],dive),mix(center[1],plan.plant[1],dive)],
      zoom:zoom+FLIGHT.plantZoom*dive,pitch:mix(FLIGHT.pitch,FLIGHT.plantPitch,dive),
      bearing:bearing+FLIGHT.turn*dive+FLIGHT.orbit*(rest-1+Math.exp(-rest))
    }
  };
}

// Al reanudar tras mover el mapa, la cámara vuelve al vuelo por el camino corto en lugar de saltar.
function blendCamera(from,to,t){
  const k=smoothstep(t),turn=((to.bearing-from.bearing)%360+540)%360-180;
  return{center:[mix(from.center[0],to.center[0],k),mix(from.center[1],to.center[1],k)],zoom:mix(from.zoom,to.zoom,k),pitch:mix(from.pitch,to.pitch,k),bearing:from.bearing+turn*k};
}

// Canal entero a la vista, ya recorrido en vivo, con los tramos cubiertos en otro tono.
function flightReveal(spans,length,progress,color){
  const shade=(covered,done)=>done?(covered?'#b9d3da':color):covered?'rgba(185,211,218,.3)':'rgba(79,230,255,.38)';
  const cuts=[...new Set([0,clampTo(progress,0,1),...spans.map(s=>clampTo(s.from/length,0,1))])].sort((a,b)=>a-b).filter((cut,i,list)=>cut<1&&(!i||cut-list[i-1]>1e-5));
  const stateAt=cut=>{const span=spans.find(s=>cut*length<s.to-1e-6)||spans[spans.length-1];return shade(span.covered,cut<progress)};
  const colors=cuts.map(cut=>stateAt(cut+1e-6));
  return['step',['line-progress'],colors[0],...cuts.slice(1).flatMap((cut,i)=>[cut,colors[i+1]])].concat(cuts.length===1?[.9999,colors[0]]:[]);
}

// Estela de luz que viaja con la cabeza del agua.
function cometReveal(progress,tail=.07){
  const clear='rgba(160,245,255,0)',stops=[[0,clear],[progress-tail,clear],[progress-.004,'rgba(200,250,255,.95)'],[progress,'#ffffff'],[progress+.004,clear],[1,clear]];
  return ramp(stops);
}

// Frente del escáner sobre el terreno: una banda brillante que deja un rastro tenue.
function scanReveal([r,g,b],progress){
  const tone=a=>`rgba(${r},${g},${b},${a})`,p=progress*1.12;
  if(p<=0)return ramp([[0,tone(0)],[1,tone(0)]]);
  return ramp([[0,tone(.16)],[p-.3,tone(.16)],[p-.05,tone(.5)],[p-.006,tone(1)],[p,'rgba(255,255,255,1)'],[p+.006,tone(0)],...(p<.99?[[1,tone(0)]]:[])]);
}

// MapLibre exige paradas crecientes entre 0 y 1: se recortan las que quedan fuera.
function ramp(stops){
  const first=[...stops].reverse().find(([at])=>at<=0)||stops[0],inner=stops.filter(([at])=>at>0&&at<1);
  const out=[0,first[1]];
  let last=0;
  for(const[at,color]of inner)if(at>last+1e-5){out.push(at,color);last=at}
  out.push(1,stops.filter(([at])=>at<=1).pop()[1]);
  return['interpolate',['linear'],['line-progress'],...out];
}

// Líneas paralelas que cubren la zona observada, orientadas según la mirada de la cámara.
function scanLines(points,bearing,count=46,margin=.14,least=260){
  const [lon0,lat0]=points[0],ky=111195,kx=ky*Math.cos(lat0*Math.PI/180),angle=bearing*Math.PI/180,cos=Math.cos(angle),sin=Math.sin(angle);
  const turned=points.map(([lon,lat])=>{const x=(lon-lon0)*kx,y=(lat-lat0)*ky;return[x*cos-y*sin,x*sin+y*cos]});
  const range=i=>{const v=turned.map(p=>p[i]),low=Math.min(...v),high=Math.max(...v),half=Math.max(least,(high-low)*(1+margin*2))/2,mid=(low+high)/2;return[mid-half,mid+half]};
  const[[left,right],[near,far]]=[range(0),range(1)];
  const back=(x,y)=>[lon0+(x*cos+y*sin)/kx,lat0+(y*cos-x*sin)/ky];
  const sides=Array.from({length:count},(_,i)=>mix(left,right,i/(count-1)));
  return{type:'FeatureCollection',features:sides.map(x=>({type:'Feature',properties:{},geometry:{type:'LineString',coordinates:Array.from({length:9},(_,k)=>back(x,mix(near,far,k/8)))}}))};
}

// Avance a golpe de palabra, de 0 a 1: cada una empuja un poco y se asienta antes de la siguiente.
function beatProgress(ms,words){
  const beat=(ms-WORD_DELAY)/WORD_MS;
  if(beat<=0)return 0;
  if(beat>=words)return 1;
  const whole=Math.floor(beat),part=beat-whole;
  return(whole+1-(1-part)**3)/words;
}

if(typeof module!=='undefined'){
  globalThis.distanceBetween=require('./profile.js').distanceBetween;
  globalThis.bearingBetween=require('./hitos.js').bearingBetween;
  module.exports={FLIGHT,WORD_MS,WORD_DELAY,joinChannel,alongLine,planFlight,flightProgress,flightTime,flightAt,blendCamera,flightReveal,cometReveal,scanReveal,scanLines,beatProgress};
}
