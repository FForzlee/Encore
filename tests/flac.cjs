const path=require('node:path'),root=path.join(__dirname,'..');
const output=path.join(root,'test-results');require('fs').mkdirSync(output,{recursive:true});process.chdir(output);
const {chromium}=require('playwright-core'),fs=require('fs'),{execFileSync}=require('child_process'),assert=require('assert/strict');

const binary=path.join(root,'node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe');
for(const [sr,ch,fmt] of [[44100,2,'s16'],[48000,1,'s16'],[48000,6,'s32'],[96000,2,'s32'],[192000,2,'s32']]){
 execFileSync(binary,['-v','error','-y','-f','lavfi','-i','aevalsrc=0.83*sin(2*PI*440*t):s=44100:d=5','-ar',String(sr),'-ac',String(ch),'-sample_fmt',fmt,'-c:a','flac','test-'+sr+'-'+ch+'.flac'],{windowsHide:true});
}
const ff=(input,clip)=>execFileSync(binary,['-v','error','-i',input,...(clip?['-af','atrim=start=1.25:end=3.75']:[]),'-f','s32le','-'],{maxBuffer:20000000,windowsHide:true});
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});
try{
const p=await b.newPage({acceptDownloads:true});p.on('console',m=>console.log(m.text().slice(0,220)));p.on('pageerror',e=>console.log(e));p.setDefaultTimeout(6000);
await p.addInitScript(()=>{OfflineAudioContext.prototype.decodeAudioData=AudioContext.prototype.decodeAudioData=()=>{throw Error('native decoder disabled')}});
await p.goto(require('url').pathToFileURL(path.join(root,'Encore.html')).href);
const save=async(id,name)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);await d.saveAs(name)};
for(const f of fs.readdirSync('.').filter(x=>x.startsWith('test-')&&x.endsWith('.flac'))){
await p.setInputFiles('#file',f);await p.waitForFunction(()=>!busy);
assert.equal(await p.locator('h1').textContent(),f.slice(0,-5));
for(let [field,t] of [['a','1.25'],['b','0:03.75']]){await p.fill('#'+field,t);await p.press('#'+field,'Enter')}
await p.click('#play');await p.waitForTimeout(140);await p.click('#play');await p.click('#add');
const out='cut-'+f;
await save('save',out);
let a=ff(f,true),c=ff(out,false);
console.log(f,a.length,c.length,'same PCM?',a.equals(c),'checksum',fs.readFileSync(out).subarray(26,42).toString('hex'));
assert(a.equals(c));
if(f.includes('96000')||f.includes('48000-6')){for(const ext of ['WAV','MP3']){await p.selectOption('#fmt',ext);await save('save','converted.'+ext);console.log(ext,ff('converted.'+ext,false).length)}}
}
await save('bulk','flacs.zip');console.log(Object.keys(require('fflate').unzipSync(fs.readFileSync('flacs.zip'))))
}finally{await b.close()}})()

