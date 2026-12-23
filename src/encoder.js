self.onmessage=async function({data:{channels,sampleRate,bits}}){
 try{
  if(!Flac.isReady())await new Promise(resolve=>{Flac.onready=()=>resolve()});
  const count=channels.length,length=channels[0].length,scale=2**(bits-1);
  const enc=Flac.create_libflac_encoder(sampleRate,count,bits,5,0,false);
  const blocks=[];let meta,total=0;
  if(!enc||Flac.init_encoder_stream(enc,buf=>{blocks.push(buf);total+=buf.length},info=>{meta=info},false,0)!==0)throw Error('FLAC 编码器启动失败');
  const size=8192,pcm=new Int32Array(size*count);
  for(let offset=0;offset<length;offset+=size){
   const n=Math.min(size,length-offset);
   for(let c=0;c<count;c++){
    const ch=channels[c];
    for(let i=0;i<n;i++)pcm[i*count+c]=Math.min(scale-1,Math.max(-scale,Math.round(ch[i+offset]*scale)))
   }
   if(!Flac.FLAC__stream_encoder_process_interleaved(enc,pcm.subarray(0,n*count),n))throw Error('编码失败');
  }
  if(!Flac.FLAC__stream_encoder_finish(enc))throw Error('FLAC 文件未完成');
  Flac.FLAC__stream_encoder_delete(enc);
  const bytes=new Uint8Array(total);let p=0;
  for(const block of blocks){bytes.set(block,p);p+=block.length}
  const view=new DataView(bytes.buffer);
  bytes[21]&=240;view.setUint32(22,length,false);
  if(meta){
   for(let i=0;i<3;i++){bytes[12+i]=meta.min_framesize>>>(16-8*i);bytes[15+i]=meta.max_framesize>>>(16-8*i)}
   if(/^[a-f0-9]{32}$/i.test(meta.md5sum))for(let i=0;i<16;i++)bytes[26+i]=parseInt(meta.md5sum.slice(i*2,i*2+2),16)
  }
  self.postMessage({bytes},[bytes.buffer])
 }catch(e){self.postMessage({error:String(e)})}
}
