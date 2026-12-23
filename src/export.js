function pick(){return {buffer:getSelection(),a:A,b:B,title:nameOfSong+'_'+time(A).replace(':','-')+'_'+time(B).replace(':','-')}}
function safe(s){return s.replace(/[\\/:*?"<>|\x00-\x1F]/g,'_').trim().slice(0,110)||'我的片段'}
let listSource=null,activeButton=null;
function stopList(){
 if(!listSource)return;
 listSource.onended=null;listSource.stop();listSource.disconnect();listSource=null;
 activeButton.innerHTML=icon('play');activeButton.title='试听这一段';activeButton=null
}
function renderList(){
 stopList();
 $('count').textContent=clips.length;$('bulk').hidden=!clips.length;
 $('note').textContent=clips.length?'可直接修改片段名。列表仅保留到本页关闭或刷新，请及时导出。':'同一首歌可以截取多段，也可以换歌后继续添加。';
 $('items').replaceChildren();
 for(const item of clips){
  const div=document.createElement('div');div.className='entry';
  div.innerHTML='<input aria-label="片段文件名" maxlength="110"><span class="digits"></span><button class="sq bare" title="导出这一段" aria-label="导出这一段">'+icon('download')+'</button><button class="sq bare" title="移出列表" aria-label="移出列表">'+icon('remove')+'</button>';
  const field=div.querySelector('input');field.value=item.title;field.oninput=()=>item.title=field.value;
  div.querySelector('span').textContent=time(item.a)+' – '+time(item.b);
  const [save,remove]=div.querySelectorAll('button');
  const listen=document.createElement('button');listen.className='sq bare';listen.innerHTML=icon('play');listen.title='试听这一段';listen.setAttribute('aria-label','试听或停止这一段');
  listen.onclick=()=>{
   if(listen===activeButton){stopList();return}
   stop();draw();const ctx=audio();listSource=ctx.createBufferSource();listSource.buffer=item.buffer;listSource.connect(ctx.destination);
   activeButton=listen;listen.innerHTML=icon('pause');listen.title='停止试听';listSource.onended=stopList;listSource.start()
  };
  div.insertBefore(listen,save);
  save.onclick=()=>doExport([item]);remove.onclick=()=>{clips.splice(clips.indexOf(item),1);renderList()};
  $('items').append(div)
 }
}
$('add').onclick=()=>{clips.push(pick());renderList();toast('已加入片段列表 · 共 '+clips.length+' 段',1700)};
$('save').onclick=()=>doExport([pick()]);$('bulk').onclick=()=>doExport([...clips],true);
const sample=x=>Math.round(clamp(x,-1,1)*(x<0?32768:32767));
function wav(buffer){
 const rate=buffer.sampleRate;
 const channels=buffer.numberOfChannels,n=buffer.length*channels*2,bytes=new Uint8Array(44+n),view=new DataView(bytes.buffer);
 function str(i,s){for(let k=0;k<s.length;k++)bytes[i+k]=s.charCodeAt(k)}
 const u32=(i,x)=>view.setUint32(i,x,true),u16=(i,x)=>view.setUint16(i,x,true);
 str(0,'RIFF');u32(4,n+36);str(8,'WAVEfmt ');u32(16,16);u16(20,1);u16(22,channels);
 u32(24,rate);u32(28,rate*channels*2);u16(32,channels*2);u16(34,16);str(36,'data');u32(40,n);
 for(let c=0;c<channels;c++){const data=buffer.getChannelData(c);for(let i=0;i<data.length;i++)view.setInt16(44+(i*channels+c)*2,sample(data[i]),true)}
 return bytes
}
const tick=()=>new Promise(r=>setTimeout(r,0));
async function mp3(buffer,label){
 const channels=buffer.numberOfChannels,enc=new lamejs.Mp3Encoder(channels,rate,256);
 const out=[],data=Array.from({length:channels},(_,i)=>buffer.getChannelData(i));
 for(let i=0;i<buffer.length;i+=1152){
  const batch=data.map(arr=>Int16Array.from(arr.subarray(i,i+1152),sample));
  const bytes=enc.encodeBuffer(...batch);if(bytes.length)out.push(bytes);
  if(i%(1152*80)===0){toast(label+' · '+Math.floor(i/buffer.length*100)+'%',0);await tick()}
 }
 out.push(enc.flush());
 const bytes=new Uint8Array(out.reduce((s,a)=>s+a.length,0));let p=0;
 for(const block of out){bytes.set(block,p);p+=block.length}
 return bytes
}
async function doExport(list,pack=false){
 if(busy||!list.length)return;
 busy=true;const ext=$('fmt').value.toLowerCase(),files={};
 $('save').disabled=$('bulk').disabled=true;
 try{
  let filename;
  for(let i=0;i<list.length;i++){
   const item=list[i],label='正在导出 '+(i+1)+' / '+list.length;
   filename=(pack?pad(i+1)+'_':'')+safe(item.title)+'.'+ext;
   toast(label,0);await tick();
   files[filename]=ext==='flac'?await encodeFlac(item.buffer):ext==='mp3'?await mp3(await convert(item.buffer,rate),label):wav(await convert(item.buffer,item.buffer.sampleRate))
  }
  const blob=new Blob([pack?fflate.zipSync(files,{level:0}):files[filename]],{type:pack?'application/zip':ext==='mp3'?'audio/mpeg':'audio/'+ext});
  const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download=pack?'Encore_片段合集.zip':filename;
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  toast('已开始下载 '+link.download);
 }catch(err){console.error(err);toast('导出失败，请尝试缩短片段或单独导出 WAV。',5200)}
 finally{busy=false;$('save').disabled=$('bulk').disabled=false}
}
loadTrack(demoTrack(),'潮汐来信',true);
new ResizeObserver(fitCanvas).observe(canvas);fitCanvas();animate();
