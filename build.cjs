process.chdir(__dirname);
const fs=require('fs'),read=f=>fs.readFileSync(f.startsWith('node_modules/')?f:'src/'+f,'utf8');
const lib='node_modules/libflacjs/',wasm=fs.readFileSync(lib+'dist/libflac.min.wasm.wasm').toString('base64');
const enc=read(lib+'dist/libflac.min.wasm.js').replace('var Module=Module||{};',()=> 'var Module={wasmBinary:Uint8Array.from(atob("'+wasm+'"),c=>c.charCodeAt(0))};')+'\n'+read('encoder.js');
const dec=read('node_modules/@wasm-audio-decoders/flac/dist/flac-decoder.min.js')+'\n'+read('decoder.js');
const codec=read('flac.js').replace('@@DECODE@@',Buffer.from(dec).toString('base64')).replace('@@ENCODE@@',Buffer.from(enc).toString('base64'));
const license=read(lib+'LICENSE')+'\n'+read(lib+'LICENSE').replace(/Copyright[^]+?Permission/,'Copyright 2021-2026 Ethan Halsall, wasm-audio-decoders, codec-parser\nPermission')+'\n'+read('bsd.txt');
const dict={LAME:read('node_modules/lamejs/lame.all.js'),ZIP:read('node_modules/fflate/umd/index.js'),CODE:codec+'\n'+read('editor.js')+'\n'+read('export.js'),LICENSE:(license+'\nLAME • https://lame.sourceforge.net/\nlamejs 1.2.1 • https://github.com/zhuker/lamejs • LGPL-3.0\n\n'+read('node_modules/fflate/LICENSE')+'\n'+JSON.parse(read('node_modules/spdx-license-list/licenses/LGPL-3.0-only.json')).licenseText).replaceAll('&','&amp;').replaceAll('<','&lt;')};
fs.writeFileSync('Encore.html',read('app.html').replace(/@@(\w+)@@/g,(_,key)=>dict[key]));
