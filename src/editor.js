'use strict';
const $=id=>document.getElementById(id), icons={
lock:'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4 M12 15v2',
help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M9 9a3 3 0 1 1 4 3q-1 .5-1 2 M12 17h.1',
upload:'M4 15v5h16v-5 M12 15V3 M7 8l5-5 5 5',
download:'M4 15v5h16v-5 M12 3v12 M7 10l5 5 5-5',
minus:'M5 12h14',plus:'M5 12h14 M12 5v14',back:'M5 5v14 M19 5L8 12l11 7z',
loop:'M3 11V9a3 3 0 0 1 3-3h14l-3-3 M21 13v2a3 3 0 0 1-3 3H4l3 3 M17 9l3-3 M7 15l-3 3',
music:'M9 17V6l11-3v12 M9 17a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0 M20 15a3.5 2.8 0 1 1-7 0 3.5 2.8 0 1 1 7 0 M9 10l11-3',
play:'M6 4l13 8-13 8z',pause:'M6 5h3v14H6z M15 5h3v14h-3z',remove:'M6 6l12 12M6 18L18 6'};
const icon=id=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icons[id]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(i=>i.outerHTML=icon(i.dataset.icon));
for(const f of ['fadeIn','fadeOut'])for(const n of [0,.05,.1,.3,.5,1,2,3])$(f).add(new Option(n?n+' 秒':'关闭',n));
const rate=44100, canvas=$('timeline'),g=canvas.getContext('2d'),clamp=(v,l,h)=>Math.min(h,Math.max(v,l));
let context,track,nameOfSong,D=0,A=0,B=0,pos=0,source=null,mode='',origin=0,when=0,loop=false,zoom=1,left=0,peaks,peakMax,drag,busy=false,toastTimer,cache;
const clips=[];
const pad=n=>String(n).padStart(2,'0');
function time(t,d=true){const v=Math.round(Math.max(0,t)*100);return pad(Math.floor(v/6000))+':'+pad(Math.floor(v/100)%60)+(d?'.'+pad(v%100):'')}
function toast(msg,ms=3200){clearTimeout(toastTimer);$('toast').textContent=msg;$('toast').hidden=!msg;if(ms)toastTimer=setTimeout(()=>$('toast').hidden=true,ms)}
function audio(){if(!context)context=new AudioContext({sampleRate:rate});if(context.state==='suspended')context.resume();return context}
function demoTrack(){
 const out=new AudioBuffer({length:rate*24,sampleRate:rate,numberOfChannels:2});
 const a=out.getChannelData(0),b=out.getChannelData(1),tau=Math.PI*2;
 function note(t,n,amp,len,pan=0,bass=false){
  const w=tau*440*2**((n-69)/12)/rate,first=Math.round(t*rate),N=Math.min(a.length-first,Math.floor(len*rate));
  for(let j=0;j<N;j++){const x=j/rate,p=w*j;
   const y=amp*Math.min(1,x/.012,(N-j)/2300)*Math.exp(-3.7*x/len)*(Math.sin(p)+.24*Math.sin(2.001*p)+.09*Math.sin(3.004*p));
   a[first+j]+=y*(1-pan);b[first+j]+=y*(1+pan)}
 }
 const chords=[[38,57,60,64,65],[34,53,57,60,62],[41,57,60,64,69],[36,55,60,62,64]];
 const mel=[76,77,81,84,81,79,77,76,74,72,69,72,76,74,72,67];
 for(let i=0;i<12;i++){
  const c=chords[i%4],t=i*2;
  note(t,c[0],.19,1.95);
  for(let k=0;k<4;k++)note(t+k*.5,c[1+[0,2,1,3][k]],.13,1.48,k%2?.3:-.3);
  if(i>=2&&i<11){note(t,mel[(i-2)*2%16],.15,1.45,-.08);note(t+.76,mel[((i-2)*2+1)%16],.14,1.68,.08)}
  if(i>=4&&i<10)for(const x of [0,1,1.5])note(t+x,c[0]+12,.14,.28)
 }
 for(const ch of [a,b])for(let i=15435;i<ch.length;i++)ch[i]=(ch[i]+.16*ch[i-15435])*Math.min(1,(ch.length-i)/rate);
 return out
}
function loadTrack(buffer,name,demo=false){
 stop();track=buffer;nameOfSong=name;D=track.duration;A=demo?6:0;B=demo?16:D;pos=A;zoom=1;left=0;cache=null;drag=null;
 $('zoom').value=0;$('title').textContent=name;$('title').title=name;$('demo').hidden=!demo;
 const ch=track.numberOfChannels;
 $('info').textContent=[time(D,false),ch===1?'单声道':ch===2?'立体声':ch+' 声道',track.sampleRate/1000+' kHz',track.isFlac?'FLAC '+track.bits+' 位':''].filter(Boolean).join(' · ');
 if(track.isFlac)$('fmt').value='FLAC';
 $('total').textContent=' / '+time(D,false);
 const channels=Array.from({length:Math.min(2,track.numberOfChannels)},(_,i)=>track.getChannelData(i));
 peaks=new Float32Array(Math.ceil(track.length/64));peakMax=.001;
 for(let i=0;i<track.length;i++){let p=Math.abs(channels[0][i]);if(channels[1])p=Math.max(p,Math.abs(channels[1][i]));const j=i>>6;if(p>peaks[j])peaks[j]=p;if(p>peakMax)peakMax=p}
 refresh()
}
function getSelection(){
 const rate=track.sampleRate;
 if(cache)return cache;
 const l=clamp(Math.round(A*rate),0,track.length-1),r=clamp(Math.round(B*rate),l+1,track.length),n=r-l;
 const buffer=new AudioBuffer({length:n,sampleRate:rate,numberOfChannels:track.numberOfChannels});
 buffer.bits=track.bits<=16?16:24;
 const fi=Math.min(n,Math.round(+$('fadeIn').value*rate)),fo=Math.min(n,Math.round(+$('fadeOut').value*rate));
 for(let c=0;c<buffer.numberOfChannels;c++){
  const v=buffer.getChannelData(c);v.set(track.getChannelData(c).subarray(l,r));
  for(let i=0;i<fi;i++)v[i]*=i/fi;
  for(let i=0;i<fo;i++)v[n-1-i]*=i/fo
 }
 return cache=buffer
}
function current(){
 if(!source)return pos;
 const t=origin+Math.max(0,context.currentTime-when);
 return mode==='sel'&&loop?A+((t-A)%(B-A)):Math.min(t,mode==='sel'?B:D)
}
function stop(){stopList();if(source){pos=current();source.onended=null;source.stop();source.disconnect();source=null}mode='';buttons()}
function buttons(){
 $('play').innerHTML=mode==='sel'?icon('pause')+'暂停选段':icon('play')+'试听选段';
 $('all').innerHTML=mode==='full'?icon('pause')+'暂停全曲':icon('music')+'播放全曲';
 $('loop').setAttribute('aria-pressed',loop);$('all').setAttribute('aria-pressed',mode==='full')
}
function play(which,from){
 stop();const ctx=audio(),s=ctx.createBufferSource(),sel=which==='sel';
 let start=from??pos;
 if(sel&&(start<A||start>=B-.001))start=A;
 if(!sel&&start>=D-.001)start=0;
 source=s;mode=which;pos=origin=start;when=ctx.currentTime;
 s.buffer=sel?getSelection():track;s.loop=sel&&loop;s.connect(ctx.destination);
 s.onended=()=>{if(source!==s)return;s.disconnect();source=null;mode='';pos=sel?B:D;buttons();draw()};
 s.start(when,Math.max(0,start-(sel?A:0)));buttons();follow();draw()
}
function toggle(which){if(mode===which){stop();draw()}else play(which)}
$('play').onclick=()=>toggle('sel');$('all').onclick=()=>toggle('full');
$('back').onclick=()=>{stop();pos=A;follow();draw()};
$('loop').onclick=()=>{if(mode==='sel'){origin=current();when=context.currentTime;source.loop=!loop}loop=!loop;buttons()};
function follow(){if(pos<left||pos>left+D/zoom)left=clamp(pos-D/zoom*.15,0,D-D/zoom)}
function animate(){if(source&&!drag){pos=current();follow();draw()}requestAnimationFrame(animate)}
function refresh(){
 cache=null;
 $('a').value=time(A);$('b').value=time(B);$('dur').textContent=time(B-A);
 const sr=track.sampleRate/1000+' kHz';
 $('summary').textContent={FLAC:'FLAC · '+(track.bits<=16?16:24)+' 位 · '+sr,WAV:'WAV · 16 位 PCM · '+sr,MP3:'MP3 · 256 kbps · 44.1 kHz'}[$('fmt').value];
 draw()
}
function fitCanvas(){
 const scale=window.devicePixelRatio||1;
 canvas.width=Math.round(canvas.clientWidth*scale);canvas.height=Math.round(canvas.clientHeight*scale);g.setTransform(scale,0,0,scale,0,0);draw()
}
const px=t=>12+(t-left)/(D/zoom)*(canvas.clientWidth-24);
const sec=x=>clamp(left+(x-12)/(canvas.clientWidth-24)*D/zoom,0,D);
function draw(){
 const rate=track?.sampleRate;
 if(!track)return;
 $('clock').textContent=time(pos);$('zoomTxt').textContent=+zoom.toFixed(1)+'×';
 const W=canvas.clientWidth,H=canvas.clientHeight,Y=H*.565,span=D/zoom,u=px(A),v=px(B),w=px(pos);
 g.clearRect(0,0,W,H);
 g.fillStyle='#1d4941';g.fillRect(u,32,v-u,H-38);
 const step=[.01,.02,.05,.1,.2,.5,1,2,3,5,10,15,20,30,60,90,120,300,600,1200,3600].find(t=>t>=span*88/W)||span;
 g.font='11px Consolas,monospace';g.textAlign='center';
 for(let i=Math.ceil(left/step-1e-7);i*step<=left+span+1e-7;i++){
  let x=px(i*step);g.fillStyle='#ffffff13';g.fillRect(x,26,1,H-32);g.fillStyle='#b0c6bf';g.fillText(time(i*step,step<1),clamp(x,step<1?30:22,W-(step<1?30:22)),18)
 }
 g.fillStyle='#69978b';g.fillRect(12,Y,W-24,1);
 const gap=W>650?3:2;
 for(let x=12;x<W-12;x+=gap){
  let peak=0;const first=Math.floor(sec(x)*rate/64),end=Math.min(peaks.length,Math.ceil(sec(x+gap)*rate/64));
  for(let k=first;k<end;k++)peak=Math.max(peak,peaks[k]);
  const h=Math.max(1,Math.pow(peak/peakMax,.76)*(H-58)*.47);
  g.fillStyle=x>=u&&x<=v?'#82f1c7':'#688d85';g.fillRect(x,Y-h,gap-.9,2*h)
 }
 if(w>=0&&w<=W){g.fillStyle='#ffb478';g.fillRect(w-1,26,2,H-27);g.beginPath();g.moveTo(w-5,25);g.lineTo(w+5,25);g.lineTo(w,33);g.fill()}
 for(const x of [u,v]){if(x<0||x>W)continue;g.fillStyle='#9af5d2';g.fillRect(x-1,32,2,H-38);g.beginPath();g.roundRect(x-7,Y-19,14,38,5);g.fill();g.fillStyle='#165444';for(const j of [-2,1])g.fillRect(x+j,Y-6,1.3,12)}
}
function setZoom(z){const anchor=pos>=left&&pos<=left+D/zoom?pos:left+D/zoom/2;zoom=2**z;left=clamp(anchor-D/zoom/2,0,D-D/zoom);$('zoom').value=z;draw()}
$('zoom').oninput=e=>setZoom(+e.target.value);$('fit').onclick=()=>setZoom(0);
$('minus').onclick=()=>setZoom(Math.max(0,+$('zoom').value-1));$('plus').onclick=()=>setZoom(Math.min(6,+$('zoom').value+1));
canvas.onwheel=e=>{if(zoom===1||e.ctrlKey)return;e.preventDefault();left=clamp(left+(e.deltaY+e.deltaX)*D/zoom/canvas.clientWidth,0,D-D/zoom);draw()};
const minLen=()=>Math.min(.01,D);
function handle(x){const da=Math.abs(px(A)-x),db=Math.abs(px(B)-x);return Math.min(da,db)>11?'new':da<db?'a':'b'}
canvas.onpointerdown=e=>{
 if(e.button!==0||drag)return;
 const x=e.offsetX;drag={x,t:sec(x),kind:handle(x),was:mode,id:e.pointerId};stop();canvas.setPointerCapture(e.pointerId)
};
canvas.onpointermove=e=>{
 if(!drag){canvas.style.cursor=handle(e.offsetX)==='new'?'crosshair':'ew-resize';return}
 if(drag.id!==e.pointerId||(!drag.moved&&Math.abs(e.offsetX-drag.x)<3))return;
 drag.moved=true;const t=sec(e.offsetX),m=minLen();
 if(drag.kind==='a')A=clamp(t,0,B-m);
 else if(drag.kind==='b')B=clamp(t,A+m,D);
 else{A=clamp(Math.min(t,drag.t),0,D-m);B=clamp(Math.max(t,drag.t),A+m,D)}
 pos=A;refresh()
};
canvas.onpointerup=e=>{
 if(!drag||drag.id!==e.pointerId)return;
 const {moved,t,was}=drag;drag=null;
 if(!moved){pos=t;if(was)play(was==='sel'&&(t<A||t>=B)?'full':was,t)}
 draw()
};
canvas.onpointercancel=()=>{drag=null;draw()};
function adjust(which,t,mark=false){
 const m=minLen();
 if(!mark||mode!=='full')stop();
 if(which==='a'){if(mark&&t>=B-m)B=D;A=clamp(t,0,B-m)}
 else{if(mark&&t<=A+m)A=0;B=clamp(t,A+m,D)}
 if(mode!=='full'){pos=A;if(!mark){const focus=which==='a'?A:B;if(focus<left||focus>left+D/zoom)left=clamp(focus-D/zoom/2,0,D-D/zoom)}}
 refresh()
}
for(const id of ['a','b']){
 $(id).onchange=()=>{const v=$(id).value.trim().replace('：',':');if(!/^(?:\d+:)?\d+(?:\.\d+)?$/.test(v)){toast('可输入 01:23.45 或 83.45');refresh();return}
 const parts=v.split(':').map(Number);adjust(id,parts.length===1?parts[0]:parts[0]*60+parts[1])};
 $(id).onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
 $('mark'+id.toUpperCase()).onclick=()=>adjust(id,current(),true)
}
document.querySelectorAll('[data-shift]').forEach(b=>b.onclick=()=>{let [id,d]=b.dataset.shift.split(',');adjust(id,(id==='a'?A:B)+d*.1)});
for(const id of ['fadeIn','fadeOut'])$(id).onchange=()=>{const playing=mode==='sel';if(playing)stop();cache=null;if(playing)play('sel',A)};
$('fmt').onchange=refresh;
document.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey||e.repeat||$('manual').open||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
 const key=e.key.toLowerCase();
 if(key===' '){e.preventDefault();if(mode||listSource){stop();draw()}else play('sel')}
 else if(key==='i'||key==='o')adjust(key==='i'?'a':'b',current(),true);
 else if(key==='l')$('loop').click()
});
$('help').onclick=()=>{$('about').open=false;$('manual').showModal()};
$('credits').onclick=()=>{$('about').open=true;$('manual').showModal()};
$('open').onclick=()=>$('file').click();
$('file').onchange=e=>{openFile(e.target.files[0]);e.target.value=''};
window.ondragover=e=>{e.preventDefault();$('drop').hidden=false};
window.ondragleave=e=>{if(!e.relatedTarget)$('drop').hidden=true};
window.ondrop=e=>{e.preventDefault();$('drop').hidden=true;openFile(e.dataTransfer.files[0])};
async function openFile(file){
 if(!file||busy)return;
 busy=true;stop();toast('正在读取音频…',0);
 try{const buffer=await decodeTrack(file);
  if(buffer.duration<.01)throw Error('音频太短，无法剪辑。');
  loadTrack(buffer,file.name.replace(/\.[^.]+$/,''));toast('')
 }catch(err){toast(err.message||'无法打开该音频。',6500)}
 finally{busy=false}
}
