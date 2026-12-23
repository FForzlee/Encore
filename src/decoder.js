self.onmessage=async function({data}){
 try{
  const decoder=new self['flac-decoder'].FLACDecoder();
  await decoder.ready;
  const result=await decoder.decodeFile(data);
  decoder.free();
  if(!result.samplesDecoded||result.errors?.length)throw Error('解码不完整');
  const {sampleRate,bitDepth,channelData}=result;
  const scale=2**(bitDepth-1);
  for(const ch of channelData)for(let i=0;i<ch.length;i++)ch[i]=Math.round(ch[i]*(scale-1))/scale;
  self.postMessage({sampleRate,bitDepth,channelData},channelData.map(a=>a.buffer).filter((v,i,a)=>a.indexOf(v)===i))
 }catch(e){self.postMessage({error:String(e)})}
}

