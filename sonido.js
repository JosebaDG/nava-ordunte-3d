'use strict';
// Sonido del recorrido. Todo se genera en el navegador con Web Audio: no hay grabaciones, ni descargas, ni micrófono.
// Las palabras suenan como notas de una misma escala y comparten compás con el escáner (WORD_MS, en vuelo.js).
const NOTE=semitones=>73.42*2**(semitones/12); // Re2
const SCALE=[0,3,5,7,10]; // Pentatónica menor: cualquier combinación de notas resulta consonante.
// Ambiente de cada escena: viento, agua y acorde (semitonos sobre Re), con una señal propia en algunas.
const MOODS={
  valle:{wind:.5,water:.05,root:0},nava:{wind:.2,water:.12,root:5,cue:'bell'},embalse:{wind:.25,water:.45,root:-2,cue:'drop'},
  kolitza:{wind:.6,water:0,root:0,cue:'horn'},baljerri:{wind:.75,water:.05,root:3},zalama:{wind:1,water:0,root:-4},
  ordunte:{wind:.3,water:.85,root:5,cue:'drop'},pena:{wind:.8,water:0,root:-2},cadagua:{wind:.15,water:1,root:3,cue:'drop'},
  'agua-entrambasaguas':{wind:.3,water:.7,root:0},'agua-maltrana':{wind:.3,water:.7,root:3},'agua-nava':{wind:.35,water:.7,root:5}
};

function createSound(context){
  const at=(delay=0)=>context.currentTime+delay,make=(type,values={})=>{const node=context[`create${type}`]();for(const[key,value]of Object.entries(values))node[key]instanceof AudioParam?node[key].value=value:node[key]=value;return node};
  const chain=(...nodes)=>{nodes.reduce((a,b)=>{a.connect(b);return b});return nodes[0]};
  const buffer=(seconds,fill,channels=1)=>{const data=context.createBuffer(channels,Math.round(seconds*context.sampleRate),context.sampleRate);for(let c=0;c<channels;c++)fill(data.getChannelData(c));return data};
  const glide=(param,value,time)=>param.setTargetAtTime(value,at(),time/3);

  const master=make('Gain',{gain:0}),press=make('DynamicsCompressor',{threshold:-16,ratio:5,attack:.004,release:.22}),room=make('BiquadFilter',{type:'lowpass',frequency:17000,Q:.3}),trim=make('Gain',{gain:.95});
  chain(room,press,trim,master,context.destination);
  const echo=make('Convolver',{buffer:buffer(2.8,d=>{for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3.2},2)}),send=make('Gain',{gain:.3});
  chain(send,echo,room);

  const white=buffer(3,d=>{for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1});
  const brown=buffer(5,d=>{let v=0,peak=0;for(let i=0;i<d.length;i++){v=(v+.02*(Math.random()*2-1))/1.02;d[i]=v;peak=Math.max(peak,Math.abs(v))}const join=Math.round(.25*context.sampleRate);for(let i=0;i<d.length;i++)d[i]/=peak;for(let i=0;i<join;i++)d[d.length-join+i]=d[d.length-join+i]*(1-i/join)+d[i]*(i/join)});
  const loop=(source,offset=0)=>{const node=make('BufferSource',{buffer:source,loop:true});node.start(at(),offset);return node};
  const sway=(param,hertz,depth)=>{const wave=make('Oscillator',{frequency:hertz});chain(wave,make('Gain',{gain:depth}),param);wave.start()};

  // Ambiente continuo.
  const bed=make('Gain',{gain:1});chain(bed,room);
  const windTone=make('BiquadFilter',{type:'bandpass',frequency:420,Q:.7}),windGust=make('Gain',{gain:.75}),wind=make('Gain',{gain:0});
  chain(loop(brown),windTone,windGust,wind,bed);sway(windTone.frequency,.07,190);sway(windGust.gain,.11,.25);
  const waterGain=make('Gain',{gain:0});waterGain.connect(bed);
  [[620,.8,.5,.13],[1500,1.6,.22,.41],[3100,2.4,.1,.73]].forEach(([frequency,Q,level,speed],i)=>{
    const tone=make('BiquadFilter',{type:'bandpass',frequency,Q}),amount=make('Gain',{gain:level});
    chain(loop(white,i*.9),tone,amount,waterGain);sway(amount.gain,speed,level*.35);sway(tone.frequency,speed*1.7,frequency*.12);
  });
  const padTone=make('BiquadFilter',{type:'lowpass',frequency:520,Q:.5}),pad=make('Gain',{gain:0});
  chain(padTone,pad,bed);pad.connect(send);sway(padTone.frequency,.05,160);
  const voices=[[0,-5],[12,4],[19,-3],[22,5],[27,-4]].map(([step,detune],i)=>{const wave=make('Oscillator',{type:i<2?'sawtooth':'triangle',frequency:NOTE(step),detune});chain(wave,make('Gain',{gain:[.32,.2,.22,.1,.1][i]}),padTone);wave.start();return{wave,step}});
  // Turbina: 50 Hz, la frecuencia de la red eléctrica, y sus armónicos.
  const hum=make('Gain',{gain:0});hum.connect(bed);
  [[50,.5],[100,.42],[200,.14],[300,.07],[600,.025]].forEach(([frequency,level])=>{const wave=make('Oscillator',{frequency});chain(wave,make('Gain',{gain:level}),hum);wave.start()});

  // Lo que suena dentro de una escena pasa por `voice`: al cambiar de escena se apaga de golpe, sin chasquido.
  let voice=null;
  function cut(){
    const old=voice;
    voice=make('Gain',{gain:1});
    voice.connect(room);voice.connect(send);
    if(!old)return;
    old.gain.setTargetAtTime(0,at(),.03);
    setTimeout(()=>old.disconnect(),400);
  }
  cut();
  // `peak` se alcanza en `attack` segundos y se apaga en `decay`.
  function tone(frequency,start,{type='sine',peak=.2,attack=.004,decay=.3,to=null}={}){
    const wave=make('Oscillator',{type}),level=make('Gain',{gain:0});
    wave.frequency.setValueAtTime(frequency,start);
    if(to)wave.frequency.exponentialRampToValueAtTime(to,start+attack+decay);
    level.gain.setValueAtTime(0,start);level.gain.linearRampToValueAtTime(peak,start+attack);level.gain.exponentialRampToValueAtTime(.0001,start+attack+decay);
    chain(wave,level,voice);wave.start(start);wave.stop(start+attack+decay+.02);
  }
  function hiss(start,{seconds=.02,peak=.2,from=3000,to=from,Q=1,attack=.002}={}){
    const source=make('BufferSource',{buffer:white,loop:true}),band=make('BiquadFilter',{type:'bandpass',Q}),level=make('Gain',{gain:0});
    band.frequency.setValueAtTime(from,start);band.frequency.exponentialRampToValueAtTime(to,start+seconds);
    level.gain.setValueAtTime(0,start);level.gain.linearRampToValueAtTime(peak,start+attack);level.gain.exponentialRampToValueAtTime(.0001,start+seconds);
    chain(source,band,level,voice);source.start(start,Math.random()*2);source.stop(start+seconds+.02);
  }

  let root=0;
  const cues={
    // Campana de la plaza.
    bell(t){[[1,.16,3.2],[2.01,.1,2.4],[2.42,.07,1.9],[3,.05,1.4],[4.2,.03,.9]].forEach(([k,peak,decay])=>tone(311*k,t,{peak,decay}))},
    // Cuernos en la cumbre: una llamada y su respuesta.
    horn(t){[[0,-5,.5],[.62,2,1.5],[2.3,-5,.4],[2.8,2,1.3]].forEach(([delay,step,length],i)=>{
      const wave=make('Oscillator',{type:'sawtooth',frequency:NOTE(12+step)}),dull=make('BiquadFilter',{type:'lowpass',frequency:300,Q:1.2}),level=make('Gain',{gain:0}),start=t+delay;
      dull.frequency.setValueAtTime(260,start);dull.frequency.linearRampToValueAtTime(i<2?900:620,start+.25);
      level.gain.setValueAtTime(0,start);level.gain.linearRampToValueAtTime(i<2?.2:.09,start+.09);level.gain.setValueAtTime(i<2?.2:.09,start+length);level.gain.linearRampToValueAtTime(0,start+length+.35);
      chain(wave,dull,level,voice);wave.start(start);wave.stop(start+length+.4);
    })},
    // Mazo de la ferrería sobre el yunque.
    anvil(t){[0,.76,1.52,2.28].forEach((delay,i)=>{const start=t+delay,force=i===3?1.25:1;tone(95,start,{peak:.4*force,decay:.2,to:48});[[1310,.1,.8],[2093,.07,.55],[3370,.05,.35],[5230,.03,.2]].forEach(([f,peak,decay])=>tone(f,start,{peak:peak*force,decay,attack:.001}));hiss(start,{peak:.18*force,seconds:.05,from:4200})})},
    drop(t){[0,.31,.83,1.9].forEach((delay,i)=>tone([520,660,440,590][i],t+delay,{peak:.13,decay:.16,to:[980,1240,800,1120][i]}))}
  };

  return{
    context,cues,
    volume(value,seconds=.25){master.gain.cancelScheduledValues(at());master.gain.setValueAtTime(master.gain.value,at());master.gain.linearRampToValueAtTime(value,at()+seconds)},
    cut,
    mood(id,calm=false){
      const mood=MOODS[id]||MOODS.valle,k=calm?.45:1;
      root=mood.root;
      glide(wind.gain,mood.wind*.34*k,1.4);glide(waterGain.gain,mood.water*.36*k,1.4);glide(pad.gain,.15*k,2);glide(hum.gain,0,.5);
      voices.forEach(({wave,step})=>glide(wave.frequency,NOTE(step+root),1));
    },
    bed(level){glide(bed.gain,level,.6)},
    travel(seconds){hiss(at(),{seconds,peak:.16,from:240,to:1500,Q:.9,attack:seconds*.55})},
    land(){tone(74,at(),{peak:.55,decay:1.1,to:34});hiss(at(),{seconds:.5,peak:.09,from:900,to:160,Q:.6})},
    // Una nota por palabra; las resaltadas suben una octava y brillan.
    words(list,delay=0){list.forEach(({word,mark},i)=>{
      const start=at(delay+(WORD_DELAY+i*WORD_MS)/1000),step=SCALE[(word.length+i*2)%SCALE.length]+root+24+(mark?12:0);
      tone(NOTE(step),start,{type:'triangle',peak:mark?.17:.1,decay:mark?.55:.24});
      if(mark)tone(NOTE(step+12),start,{peak:.06,decay:.7});
      hiss(start,{peak:.05,seconds:.018,from:5200});
      if(i%4===0)tone(NOTE(root),start,{peak:.2,decay:.34});
    })},
    scan(seconds){tone(NOTE(root+12),at(.1),{type:'triangle',peak:.05,attack:seconds*.8,decay:seconds*.25,to:NOTE(root+36)});hiss(at(.1),{seconds,peak:.035,from:700,to:5200,Q:5,attack:seconds*.7})},
    row(delay){const start=at(delay);tone(1480,start,{type:'square',peak:.022,decay:.05});tone(2217,start+.06,{type:'square',peak:.018,decay:.07})},
    flap(turns,pace){for(let i=0;i<turns;i++)hiss(at(i*pace),{peak:.05*(1-i/turns*.6),seconds:.014,from:2600,Q:2})},
    done(){tone(NOTE(root+36),at(),{peak:.1,decay:.9});tone(NOTE(root+43),at(.08),{peak:.08,decay:1.1})},
    // En túnel el mundo se apaga; junto a la central crece el zumbido.
    tunnel(on){glide(room.frequency,on?460:17000,on?.5:.9);glide(send.gain,on?.75:.3,.6)},
    plant(level){glide(hum.gain,level*.12,.4);glide(waterGain.gain,.25+level*.14,.5)}
  };
}

// Interruptor único. Cada navegador exige que el contexto nazca dentro de una pulsación: `wake` se llama desde ella.
const sound={on:true,engine:null,failed:false};
function wakeSound(){
  const Context=window.AudioContext||window.webkitAudioContext;
  if(!sound.on||sound.failed||!Context)return;
  clearTimeout(sound.timer);
  try{
    sound.engine||=createSound(new Context({latencyHint:'playback'}));
    sound.engine.context.resume().catch(()=>{});
    sound.engine.volume(1,.6);
  }catch(error){sound.failed=true;log('Sonido no disponible',error.message)}
}
// Sin sonido activo, las llamadas no hacen nada.
const hear=(name,...values)=>{if(sound.on&&sound.engine?.context.state!=='closed')sound.engine?.[name](...values)};
function restSound(seconds=.5){
  const engine=sound.engine;
  if(!engine)return;
  engine.cut();engine.tunnel(false);engine.volume(0,seconds);
  clearTimeout(sound.timer);
  sound.timer=setTimeout(()=>{if(!sound.on||!scene.open)engine.context.suspend().catch(()=>{})},seconds*1000+150);
}
document.addEventListener('visibilitychange',()=>{
  const context=sound.engine?.context;
  if(!context||!scene.open||!sound.on)return;
  (document.hidden?context.suspend():context.resume()).catch(()=>{});
});
