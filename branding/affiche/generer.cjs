// Régénère l'affiche : node branding/affiche/generer.cjs "+221 7X XXX XX XX"
const { chromium } = require('playwright'); const fs=require('fs'); const path=require('path');
(async()=>{const dir=__dirname; const src=path.join(dir,'affiche-whatsapp.html'), out=path.join(dir,'affiche-whatsapp.jpg'), phone=process.argv[2]||'+221 77 813 01 32'; const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});
const html=fs.readFileSync(src,'utf8').replace('<b>PHONE</b>',`<b>${phone}</b>`);
const tmp=path.join(path.dirname(src),'.render.html'); fs.writeFileSync(tmp,html);
await p.goto('file://'+tmp); await p.waitForLoadState('networkidle'); await p.evaluate(()=>document.fonts.ready);
await p.screenshot({path:out,type:'jpeg',quality:92}); fs.unlinkSync(tmp); await b.close();})();
