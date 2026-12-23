const path=require('node:path'),root=path.join(__dirname,'..');
const output=path.join(root,'test-results');require('fs').mkdirSync(output,{recursive:true});process.chdir(output);
const {chromium}=require('playwright-core'),fs=require('fs'),url=require('url'),assert=require('node:assert');
(async()=>{const b=await chromium.launch({channel:process.argv[2]||'chrome',headless:true});
try{
 const p=await b.newPage({viewport:{width:1200,height:850},acceptDownloads:true});p.setDefaultTimeout(5500);
 p.on('pageerror',err=>console.log('ERROR',err));p.on('console',msg=>{if(['warning','error'].includes(msg.type()))console.log(msg.text().slice(0,160))});
 await p.goto(url.pathToFileURL(path.join(root,'Encore.html')).href);
 await p.waitForTimeout(200);await p.screenshot({path:'main.png',fullPage:true});
 await p.setViewportSize({width:390,height:844});await p.waitForTimeout(100);await p.screenshot({path:'mobile.png',fullPage:true});
 await p.setViewportSize({width:1200,height:850});await p.waitForTimeout(150);
 console.log(await p.locator('#dur').textContent());await p.click('#loop');await p.click('#play');await p.waitForTimeout(1050);console.log('playing',await p.locator('#clock').textContent());await p.click('#play');
 const download=async(id,file)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);await d.saveAs(file);console.log(file,fs.statSync(file).size)};
 await p.selectOption('#fmt','WAV');await download('save','sample.wav');
 assert.equal(fs.statSync('sample.wav').size,44+10*44100*4);
 await p.setInputFiles('#file','sample.wav');await p.waitForFunction(()=>document.querySelector('h1').textContent==='sample');
 const box=await p.locator('#timeline').boundingBox();
 await p.mouse.move(box.x+230,box.y+70);await p.mouse.down();await p.mouse.move(box.x+610,box.y+80,{steps:4});await p.mouse.up();
 console.log('drag',await p.locator('#dur').textContent());
 for(let [field,t] of [['a','1.25'],['b','0:03.75']]){await p.fill('#'+field,t);await p.press('#'+field,'Enter')}
 await p.selectOption('#fadeIn','0.5');await p.selectOption('#fadeOut','1');
 await p.click('#add');await p.click('[title=试听这一段]');await p.click('[title=停止试听]');await download('save','clip.wav');const wav=fs.readFileSync('clip.wav');assert.equal(wav.length,44+2.5*44100*4);assert.equal(wav.readInt32LE(44),0);assert.equal(wav.readInt32LE(wav.length-4),0);
 await p.selectOption('#fmt','MP3');await download('save','clip.mp3');
 await p.setInputFiles('#file','clip.mp3');await p.waitForFunction(()=>document.querySelector('h1').textContent==='clip');console.log('decoded mp3',await p.locator('#dur').textContent());
 await p.click('#all');await p.waitForTimeout(230);await p.keyboard.press('i');await p.waitForTimeout(440);await p.keyboard.press('o');await p.click('#all');console.log('marked',await p.locator('#dur').textContent());
 await p.click('#add');await download('bulk','out.zip');console.log('multi',Object.keys(require('fflate').unzipSync(fs.readFileSync('out.zip'))))
}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1})



