// Ekran ulashish (ustoz -> o'quvchi), ekran/oyna yozish va yuz (kamera) qatlami
const {chromium}=require('/opt/npm-tools/node_modules/playwright');const {spawn}=require('child_process');const fs=require('fs');
const SHOT=process.argv[2]||'/tmp/shots-s';fs.mkdirSync(SHOT,{recursive:true});
let pass=0,fail=0;const ok=(n,c,x='')=>{c?pass++:fail++;console.log((c?'PASS ':'FAIL ')+n+(x?'  '+x:''));};
const relay=spawn('node',['/home/claude/fur-holo/tools/fur-relay.cjs','18886'],{env:{...process.env,NODE_PATH:'/opt/npm-tools/node_modules'},stdio:'inherit'});
const SRV='ws://localhost:18886';const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{await sleep(500);const b=await chromium.launch({args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream','--auto-select-tab-capture-source-by-title=Test']});const errs=[];
const mk=async(vp)=>{const c=await b.newContext({viewport:vp,permissions:['microphone','camera']});await c.addInitScript(()=>{try{localStorage.setItem('fur.pview','list');localStorage.setItem('fur.fxauto','0')}catch{}});c.setDefaultTimeout(15000);const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.goto('http://localhost:8765/');return p;};
const T=await mk({width:1200,height:800});await T.waitForSelector('.empty');
await T.click('.qa [data-act=new]');await T.fill('.dlg input','Ekran sinovi');await T.click('.dlg [data-x="1"]');await T.waitForSelector('.docv');
await T.click('[data-sa=live]');await T.waitForSelector('#srv');await T.fill('#srv',SRV);await T.click('.dlg [data-v=go]');await T.waitForSelector('#bcode');
const code=(await T.locator('#bcode').innerText()).trim();
const S=await mk({width:900,height:600});await S.waitForSelector('.empty');
await S.click('[data-act=join]');await S.fill('#jc',code);await S.fill('#jn','Vali');await S.fill('#js',SRV);await S.click('.dlg [data-v=go]');await S.waitForSelector('.pres');
await T.waitForSelector('#rost .rl');
// ---- 1) ekran ulashish ----
ok('1: "Ekranni ulashish" tugmasi bor',await T.locator('[data-m=scr]').count()===1);
await T.click('[data-m=scr]');await T.waitForFunction(()=>document.querySelector('[data-m=scr]').classList.contains('on'));
ok('1: tugma yoqildi',true);
await S.waitForSelector('.fur-screen video',{timeout:20000});
const info=await S.evaluate(async()=>{const v=document.querySelector('.fur-screen video');for(let i=0;i<40&&!(v.videoWidth>0);i++)await new Promise(r=>setTimeout(r,250));const t0=v.currentTime;await new Promise(r=>setTimeout(r,1200));return {w:v.videoWidth,h:v.videoHeight,moving:v.currentTime>t0,live:v.srcObject.getVideoTracks().some(t=>t.readyState==='live')};});
ok('1: o‘quvchi ustoz ekranini ko‘rdi (video oqmoqda)',info.w>0&&info.moving&&info.live,JSON.stringify(info));
await S.screenshot({path:SHOT+'/1-oquvchi-ekran.png'});
// ---- 2) ulashish paytida yozish: manba avtomatik ekran ----
await T.click('[data-r=start]');await T.waitForSelector('.ropt');
ok('2: ulashilayotganda yozish manbasi "Ekran" (qulflangan)',await T.evaluate(()=>document.querySelector('input[value=screen]').checked&&document.querySelector('input[value=doc]').disabled));
await T.check('#rf');await T.click('[data-g=pos][data-val=br]');await T.click('[data-g=shape][data-val=circle]');await T.screenshot({path:SHOT+'/2-yozish-sozlamalari.png'});
await T.click('.dlg [data-v=go]');await T.waitForFunction(()=>__fur.RM.rec,null,{timeout:15000});ok('2: yozish boshlandi (ekran + yuz)',true);
await T.waitForTimeout(3500);
const recInfo=await T.evaluate(async()=>{const r=__fur.RM.rec;const out=await r.stop();__fur.RM.rec=null;return {size:out.blob.size,ms:out.ms,url:URL.createObjectURL(out.blob)}});
ok('2: yozuv hosil bo‘ldi',recInfo.size>2000&&recInfo.ms>2500,JSON.stringify({s:recInfo.size,ms:recInfo.ms}));
// kadrni tekshirish: ekran manbasi (oq hujjat emas) va yuz halqasi
const px=await T.evaluate(async(url)=>{const v=document.createElement('video');v.muted=true;v.src=url;await new Promise(r=>{v.onloadedmetadata=r});v.currentTime=1.5;await new Promise(r=>{v.onseeked=r;});const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;const g=c.getContext('2d');g.drawImage(v,0,0);const W=c.width,H=c.height,S=Math.round(W*.24),m=Math.round(W*.022),cx=W-S/2-m,cy=H-S/2-m;
 const at=(x,y)=>Array.from(g.getImageData(Math.round(x),Math.round(y),1,1).data).slice(0,3);
 // doira chetida oq halqa; markazda kamera
 let best=[0,0,0];for(let d=-5;d<=5;d++){const p=at(cx-S/2+d,cy);if(p[0]+p[1]+p[2]>best[0]+best[1]+best[2])best=p;}return {W,H,leftTop:at(W*.2,H*.2),ring:best,centre:at(cx,cy),png:c.toDataURL('image/png')};},recInfo.url);
fs.writeFileSync(SHOT+'/2-yozuv-kadri.png',Buffer.from(px.png.split(',')[1],'base64'));ok('2: kadr o‘lchami 1280×720',px.W===1280&&px.H===720,JSON.stringify([px.W,px.H]));
const white=a=>a.every(x=>x>215);
ok('2: asosiy kadr ekran (oq hujjat emas)',!white(px.leftTop),JSON.stringify(px.leftTop));
ok('2: yuz doirasi chizilgan (oq halqa + ichida kamera)',white(px.ring)&&!white(px.centre),JSON.stringify({ring:px.ring,c:px.centre}));
// ---- 3) ulashishni to'xtatish ----
await T.click('[data-m=scr]');await T.waitForFunction(()=>!document.querySelector('[data-m=scr]').classList.contains('on'));
await S.waitForFunction(()=>!document.querySelector('.fur-screen'),null,{timeout:15000});ok('3: ulashish to‘xtadi — o‘quvchida ekran yo‘qoldi',true);
// ---- 4) yakka yozuv: ekran/oyna tanlash (jonli darssiz emas — shu sessiyada) ----
await T.evaluate(()=>{__fur.recStart()});await T.waitForSelector('.ropt');
ok('4: ulashmayotganda "Ekran" tanlash mumkin',await T.evaluate(()=>!document.querySelector('input[value=screen]').disabled));
await T.check('input[value=screen]');await T.uncheck('#rf');await T.click('.dlg [data-v=go]');await T.waitForFunction(()=>__fur.RM.rec,null,{timeout:15000});await T.waitForTimeout(2500);
const r2=await T.evaluate(async()=>{const out=await __fur.RM.rec.stop();__fur.RM.rec=null;return {size:out.blob.size,ms:out.ms}});ok('4: ekran yozuvi (yuzsiz) saqlandi',r2.size>2000,JSON.stringify(r2));
await T.waitForTimeout(500);ok('4: ekran olish to‘xtatildi (resurs bo‘shadi)',await T.evaluate(()=>!document.querySelector('video[style*="-9999px"]')));
await b.close();relay.kill();console.log(`\n${pass} PASS / ${fail} FAIL`);if(errs.length)console.log('XATOLAR',errs.slice(0,5));process.exit(fail?1:0);})().catch(e=>{console.error(e);relay.kill();process.exit(2)});
