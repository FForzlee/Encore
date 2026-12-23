const codecs={decoder:'@@DECODE@@',encoder:'@@ENCODE@@'};
function flacJob(kind,job,transfer){
 return new Promise((resolve,reject)=>{
  const bytes=Uint8Array.from(atob(codecs[kind]),c=>c.charCodeAt(0));
  const url=URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
  let worker,timer;
  const finish=(fn,v)=>{clearTimeout(timer);worker?.terminate();URL.revokeObjectURL(url);fn(v)};
  try{
   worker=new Worker(url);
   worker.onmessage=({data})=>data.error?finish(reject,Error(data.error)):finish(resolve,data);
   worker.onerror=e=>finish(reject,Error(e.message));
   timer=setTimeout(()=>finish(reject,Error('处理超时')),180000);
   worker.postMessage(job,transfer)
  }catch(e){finish(reject,e)}
 })
}
function flacInfo(bytes){
 const head=(i,s)=>[...s].every((c,k)=>c.charCodeAt(0)===bytes[i+k]);
 let i=0;
 while(head(i,'ID3')&&i+10<=bytes.length){
  const length=(bytes[i+6]<<21)+(bytes[i+7]<<14)+(bytes[i+8]<<7)+bytes[i+9];
  i+=10+length+(bytes[i+3]===4&&(bytes[i+5]&16)?10:0);
 }
 if(!head(i,'fLaC')){for(i=0;i<Math.min(65536,bytes.length-8);i++)if(bytes[i]===102&&head(i,'fLaC')&&bytes[i+7]===34)break}
 if(!head(i,'fLaC')||bytes.length<i+42)return null;
 const d=new DataView(bytes.buffer,bytes.byteOffset+i);
 return {offset:i,bits:((d.getUint16(20)>>4)&31)+1,rate:d.getUint32(18)>>>12,length:(bytes[i+21]&15)*4294967296+d.getUint32(22)}
}
async function decodeTrack(file){
 const raw=new Uint8Array(await file.arrayBuffer());
 const meta=flacInfo(raw),suspect=/\.flac$/i.test(file.name)||file.type.includes('flac');
 const ogg=raw[0]===79&&raw[1]===103&&raw[2]===103&&raw[3]===83;
 if(meta||suspect&&ogg){
  toast('正在解码 FLAC…',0);
  try{
   const input=raw.slice(meta?.offset||0);
   const {sampleRate,bitDepth,channelData}=await flacJob('decoder',input,[input.buffer]);
   const n=channelData[0].length;
   if(meta?.length&&(meta.length!==n||meta.rate!==sampleRate))throw Error('时长不一致');
   const out=new AudioBuffer({length:n,sampleRate,numberOfChannels:channelData.length});
   channelData.forEach((samples,i)=>out.copyToChannel(samples,i));
   out.bits=meta?.bits||bitDepth||24;out.isFlac=true;return out
  }catch(err){console.warn('内置解码失败，尝试浏览器解码',err)}
 }
 try{
  const sr=meta?.rate||rate;
  const ctx=sr>=8000&&sr<=192000?new OfflineAudioContext(2,1,sr):audio();
  const out=await ctx.decodeAudioData(raw.slice(meta?.offset||0).buffer);
  if(meta?.length&&Math.abs(meta.length/meta.rate-out.duration)>.01)throw Error();
  if(meta){out.bits=meta.bits;out.isFlac=true}
  return out
 }catch{
  if(meta||ogg&&suspect)throw Error('FLAC 解码失败，文件可能不完整或编码不兼容。请检查原文件能否完整播放。');
  if(suspect)throw Error('未识别到 FLAC 文件头。请检查文件格式，音乐平台的加密缓存无法直接打开。');
  throw Error('无法解码该文件，请使用未加密的本地音频。')
 }
}
async function encodeFlac(buffer){
 const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i).slice());
 const result=await flacJob('encoder',{channels,sampleRate:buffer.sampleRate,bits:buffer.bits||24},channels.map(c=>c.buffer));
 return result.bytes
}
async function convert(buffer,target){
 const n=Math.min(2,buffer.numberOfChannels);
 if(buffer.sampleRate===target&&n===buffer.numberOfChannels)return buffer;
 const ctx=new OfflineAudioContext(n,Math.max(1,Math.round(buffer.duration*target)),target);
 const s=ctx.createBufferSource();s.buffer=buffer;s.connect(ctx.destination);s.start();return await ctx.startRendering()
}
