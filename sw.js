const V='wird-v11';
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

const PN={fajr:'الفجر',dhuhr:'الظهر',asr:'العصر',maghrib:'المغرب',isha:'العشاء'};
self.addEventListener('message',e=>{if(e.data&&e.data.type==='SKIP_WAITING')self.skipWaiting()});
self.addEventListener('push',e=>{
  let d={};try{d=e.data.json()}catch(_){d={title:'طريقك للجنة',body:e.data?e.data.text():''}}
  const tag=d.tag||'wird';
  const k=(tag.indexOf('prayer-')===0)?tag.slice(7):'';
  const name=PN[k]||'';
  const title=k?('قوم صلي · صلاة '+name):(d.title||'طريقك للجنة');
  const body=k?('حان الآن موعد صلاة '+name+'. اضغط تفتح شاشة الأذان.'):(d.body||'');
  const url=k?('./?adhan='+encodeURIComponent(k)):'./';
  e.waitUntil(self.registration.showNotification(title,{
    body:body,tag:tag,icon:'i_icon-192.png',badge:'i_icon-192.png',lang:'ar',dir:'rtl',
    requireInteraction:!!d.urgent,silent:false,renotify:true,
    vibrate:d.urgent?[600,200,600,200,600,200,600]:[200],
    timestamp:Date.now(),data:{url:url,adhan:k}
  }));
});
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  const k=(e.notification.data&&e.notification.data.adhan)||'';
  const target=(e.notification.data&&e.notification.data.url)||'./';
  e.waitUntil((async()=>{
    const list=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const c of list){
      if(k&&c.postMessage)c.postMessage({adhan:k});
      if('focus' in c)return c.focus();
    }
    return self.clients.openWindow(k?new URL(target,self.registration.scope).href:new URL('./',self.registration.scope).href);
  })());
});
