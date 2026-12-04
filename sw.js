const V='wird-v10';
const SHELL=['./','index.html','style.css','app.js','manifest.webmanifest','f_NotoNaskhArabic-Regular.ttf','f_NotoNaskhArabic-Bold.ttf','d_quran.json','d_duas.json','d_refs.json','adhan.mp3','i_icon-192.png','i_icon-512.png'];
const AUDIO=["a_10_1.mp3", "a_11_1.mp3", "a_12_1.mp3", "a_13_1.mp3", "a_13_4.mp3", "a_18_1.mp3", "a_19_1.mp3", "a_19_2.mp3", "a_20_1.mp3", "a_20_2.mp3", "a_21_1.mp3", "a_21_6.mp3", "a_22_1.mp3", "a_24_1.mp3", "a_25_1.mp3", "a_26_1.mp3", "a_26_3.mp3", "a_27_1.mp3", "a_27_4.mp3", "a_27_6.mp3", "a_6_1.mp3", "a_7_1.mp3", "a_7_2.mp3"];
self.addEventListener('install',e=>{e.waitUntil(caches.open(V).then(async c=>{await c.addAll(SHELL);for(const a of AUDIO){try{await c.add(a)}catch(_){}}}).then(()=>self.skipWaiting()))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
async function ranged(req,res){
  const h=req.headers.get('range');if(!h)return res;
  const buf=await res.arrayBuffer();const m=/bytes=(\d*)-(\d*)/.exec(h);
  let s=m[1]?+m[1]:0,e=m[2]?+m[2]:buf.byteLength-1;e=Math.min(e,buf.byteLength-1);
  return new Response(buf.slice(s,e+1),{status:206,headers:{'Content-Type':'audio/mpeg','Content-Range':`bytes ${s}-${e}/${buf.byteLength}`,'Content-Length':String(e-s+1),'Accept-Ranges':'bytes'}});
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(u.origin!==location.origin||e.request.method!=='GET')return;
  e.respondWith((async()=>{
    const c=await caches.open(V);
    const isAudio=u.pathname.endsWith('.mp3');
    if(isAudio){const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return ranged(e.request,hit)}
    try{const r=await fetch(e.request,{cache:'no-cache'});if(r.ok&&r.status===200)c.put(e.request,r.clone());return isAudio?ranged(e.request,r):r}
    catch(err){const hit=await c.match(e.request,{ignoreSearch:true});if(hit)return hit;const i=await c.match('index.html');return i||Response.error()}
  })());
});

self.addEventListener('push',e=>{let d={};try{d=e.data.json()}catch(_){d={title:'طريقك للجنة',body:e.data?e.data.text():''}}
  e.waitUntil(self.registration.showNotification(d.title||'طريقك للجنة',{body:d.body||'',tag:d.tag||'wird',icon:'i_icon-192.png',lang:'ar',dir:'rtl',requireInteraction:!!d.urgent,vibrate:d.urgent?[400,150,400]:[120],renotify:true}))});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if('focus' in c)return c.focus()}return self.clients.openWindow('./')}))});
