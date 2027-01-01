'use strict';
// Cálculo del perfil de una ruta: distancia, altitud y desnivel. No toca la página ni envía el GPX a ningún sitio.
// Las líneas son listas de puntos [longitud, latitud, altitud]; la altitud es NaN cuando el GPX no la trae.

const PROFILE={smoothing:30,threshold:5,step:25,maxPoints:6000,maxTiles:30,zoom:13};
const RAD=Math.PI/180;

function distanceBetween(a,b){
  const h=Math.sin((b[1]-a[1])*RAD/2)**2+Math.cos(a[1]*RAD)*Math.cos(b[1]*RAD)*Math.sin((b[0]-a[0])*RAD/2)**2;
  return 12742017.6*Math.asin(Math.min(1,Math.sqrt(h)));
}

// La altitud del GPX solo se usa si cubre casi toda la ruta; los huecos sueltos se interpolan.
// Una ruta con todas las altitudes a cero es un GPX dibujado en un planificador, no una ruta a nivel del mar.
function hasUsableElevation(lines){
  const points=lines.flat(),known=points.filter(p=>Number.isFinite(p[2]));
  return known.length>=points.length*.9&&known.some(p=>p[2]!==0)&&lines.every(line=>line.some(p=>Number.isFinite(p[2])));
}

function fillGaps(line){
  const out=line.map(p=>[...p]);
  let last=-1;
  out.forEach((p,i)=>{
    if(!Number.isFinite(p[2]))return;
    for(let k=last+1;k<i;k++)out[k][2]=last<0?p[2]:out[last][2]+(p[2]-out[last][2])*(k-last)/(i-last);
    last=i;
  });
  for(let k=last+1;k<out.length;k++)out[k][2]=out[last][2];
  return out;
}

// Añade puntos intermedios para que una ruta con pocos vértices también recoja el relieve entre ellos.
function densify(lines){
  const total=lines.reduce((sum,line)=>sum+line.slice(1).reduce((s,p,i)=>s+distanceBetween(line[i],p),0),0);
  const step=Math.max(PROFILE.step,total/PROFILE.maxPoints);
  return lines.map(line=>line.flatMap((p,i)=>{
    if(!i)return[[p[0],p[1],NaN]];
    const a=line[i-1],n=Math.max(1,Math.ceil(distanceBetween(a,p)/step));
    return Array.from({length:n},(_,k)=>[a[0]+(p[0]-a[0])*(k+1)/n,a[1]+(p[1]-a[1])*(k+1)/n,NaN]);
  }));
}

// Media de los puntos a menos de 30 m: reduce el ruido del GPS, que inflaría el desnivel.
function smooth(points){
  let from=0,to=0,sum=0;
  return points.map(p=>{
    while(to<points.length&&points[to].d<=p.d+PROFILE.smoothing)sum+=points[to++].raw;
    while(points[from].d<p.d-PROFILE.smoothing)sum-=points[from++].raw;
    return sum/(to-from);
  });
}

// Suma subidas y bajadas completas, de valle a cima, e ignora los vaivenes menores que el umbral.
function climb(values){
  let low=values[0],high=values[0],direction=0,ascent=0,descent=0;
  for(const value of values){
    if(direction>=0&&value>high)high=value;
    if(direction<=0&&value<low)low=value;
    if(direction>=0&&high-value>=PROFILE.threshold){
      if(direction>0)ascent+=high-low;
      direction=-1;low=value;
    }else if(direction<=0&&value-low>=PROFILE.threshold){
      if(direction<0)descent+=high-low;
      direction=1;high=value;
    }
  }
  if(direction>0)ascent+=high-low;
  if(direction<0)descent+=high-low;
  return{ascent,descent};
}

// Devuelve distancias en metros. Los tramos separados del GPX no suman la distancia ni el desnivel que hay entre ellos.
function buildProfile(lines){
  const known=hasUsableElevation(lines),segments=[];
  let distance=0,ascent=0,descent=0,min=Infinity,max=-Infinity;
  for(const source of lines){
    const line=known?fillGaps(source):source;
    const points=line.map((p,i)=>{
      if(i)distance+=distanceBetween(line[i-1],p);
      return{lon:p[0],lat:p[1],d:distance,raw:p[2],e:NaN};
    });
    if(known){
      const values=smooth(points),total=climb(values);
      points.forEach((p,i)=>{p.e=values[i];min=Math.min(min,p.e);max=Math.max(max,p.e)});
      ascent+=total.ascent;
      descent+=total.descent;
    }
    segments.push(points);
  }
  return{segments,distance,known,ascent,descent,min,max};
}

function pointAt(profile,distance){
  const d=Math.min(profile.distance,Math.max(0,distance));
  const points=profile.segments.find(s=>s[s.length-1].d>=d)||profile.segments[profile.segments.length-1];
  let low=0,high=points.length-1;
  while(high-low>1){const middle=(low+high)>>1;if(points[middle].d<=d)low=middle;else high=middle}
  const a=points[low],b=points[high],t=b.d>a.d?Math.min(1,Math.max(0,(d-a.d)/(b.d-a.d))):0;
  return{d,lon:a.lon+(b.lon-a.lon)*t,lat:a.lat+(b.lat-a.lat)*t,e:a.e+(b.e-a.e)*t};
}

// Posición de un punto en píxeles de tesela (512 px) al nivel indicado.
function tilePixel(lon,lat,zoom){
  const size=512*2**zoom;
  return[(lon+180)/360*size,(1-Math.asinh(Math.tan(lat*RAD))/Math.PI)/2*size];
}

function tilesFor(lines,zoom){
  const tiles=new Set();
  for(const p of lines.flat()){
    const[x,y]=tilePixel(p[0],p[1],zoom);
    // Medio píxel a cada lado: la interpolación puede necesitar la tesela vecina.
    for(const dx of[-.5,.5])for(const dy of[-.5,.5])tiles.add(`${Math.floor((x+dx)/512)}/${Math.floor((y+dy)/512)}`);
  }
  return tiles;
}

function profileZoom(lines){
  let zoom=PROFILE.zoom;
  while(zoom>7&&tilesFor(lines,zoom).size>PROFILE.maxTiles)zoom--;
  return zoom;
}

// heightAt(tesela, x, y) da la altitud de un píxel. Interpola entre los cuatro más cercanos.
function applyHeights(lines,zoom,heightAt){
  return lines.map(line=>line.map(([lon,lat])=>{
    const[px,py]=tilePixel(lon,lat,zoom).map(v=>v-.5),x=Math.floor(px),y=Math.floor(py),fx=px-x,fy=py-y;
    const at=(i,j)=>heightAt(`${Math.floor(i/512)}/${Math.floor(j/512)}`,i%512,j%512);
    return[lon,lat,(at(x,y)*(1-fx)+at(x+1,y)*fx)*(1-fy)+(at(x,y+1)*(1-fx)+at(x+1,y+1)*fx)*fy];
  }));
}

if(typeof module!=='undefined')module.exports={PROFILE,distanceBetween,hasUsableElevation,fillGaps,densify,climb,buildProfile,pointAt,tilePixel,tilesFor,profileZoom,applyHeights};
