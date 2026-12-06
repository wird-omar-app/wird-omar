(function(){
'use strict';
const $=s=>document.querySelector(s);
const view=$('#view');
const AR='٠١٢٣٤٥٦٧٨٩';
const n2a=n=>String(n).replace(/\d/g,d=>AR[d]);
const pad=(n,l)=>String(n).padStart(l,'0');
const RECITER='Alafasy_128kbps';
const verseUrl=(s,a)=>`https://everyayah.com/data/${RECITER}/${pad(s,3)}${pad(a,3)}.mp3`;
let Q=[],DUAS=[],REFS={},DM={};
const SH=ref=>`https://sunnah.com/${ref}`;
const link=(t,ref)=>`<a href="${SH(ref)}" target="_blank" rel="noopener">${t}</a>`;

/* ---------- state ---------- */
const KEY='wird.v1';
let st={done:{},last:null};
try{st=Object.assign(st,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1,2)}-${pad(d.getDate(),2)}`};

/* ---------- toast ---------- */
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),2600)}

/* ---------- audio ---------- */
const player=new Audio();player.preload='none';
let playing=null,queue=[];
function stopAudio(){queue=[];player.pause();playing=null;document.querySelectorAll('[data-play].on').forEach(b=>b.classList.remove('on'))}
function playList(urls,btn,reps){
  if(playing===btn&&btn){stopAudio();setLabel(btn,false);return}
  stopAudio();
  let list=[];for(let r=0;r<(reps||1);r++)list=list.concat(urls);
  queue=list.slice();playing=btn||null;
  if(btn){btn.classList.add('on');setLabel(btn,true)}
  const next=()=>{
    if(!queue.length){if(btn)setLabel(btn,false);playing=null;return}
    player.src=queue.shift();
    player.play().catch(()=>{toast('تعذّر تشغيل الصوت. تأكد من الاتصال بالإنترنت.');stopAudio();if(btn)setLabel(btn,false)});
  };
  player.onended=next;player.onerror=()=>{toast('تعذّر تحميل الصوت. تأكد من الاتصال بالإنترنت.');stopAudio();if(btn)setLabel(btn,false)};
  next();
}
function setLabel(b,on){if(!b)return;const l=b.dataset.label||'استمع';b.innerHTML=on?'⏸ إيقاف':'▶ '+l;if(!on)b.classList.remove('on')}
const playBtn=(urls,label,cls,reps)=>`<button class="btn ${cls||''} sm" data-play='${JSON.stringify(urls)}' data-reps="${reps||1}" data-label="${label||'استمع'}">▶ ${label||'استمع'}</button>`;

/* ---------- recordings (IndexedDB) ---------- */
let dbp;
function db(){return dbp||(dbp=new Promise((res,rej)=>{const r=indexedDB.open('wird-rec',1);r.onupgradeneeded=()=>r.result.createObjectStore('rec');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}))}
async function recGet(k){const d=await db();return new Promise((res,rej)=>{const q=d.transaction('rec').objectStore('rec').get(k);q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
async function recPut(k,v){const d=await db();return new Promise((res,rej)=>{const q=d.transaction('rec','readwrite').objectStore('rec').put(v,k);q.onsuccess=()=>res();q.onerror=()=>rej(q.error)})}
async function recDel(k){const d=await db();return new Promise((res,rej)=>{const q=d.transaction('rec','readwrite').objectStore('rec').delete(k);q.onsuccess=()=>res();q.onerror=()=>rej(q.error)})}
async function recKeys(){const d=await db();return new Promise((res,rej)=>{const q=d.transaction('rec').objectStore('rec').getAllKeys();q.onsuccess=()=>res(q.result);q.onerror=()=>rej(q.error)})}
let mr=null,mchunks=[],mstream=null,mkey=null;
async function startRec(key){
  if(!navigator.mediaDevices||!window.MediaRecorder){toast('المتصفح لا يدعم التسجيل. جرّب Safari أو Chrome حديث.');return false}
  try{mstream=await navigator.mediaDevices.getUserMedia({audio:true})}catch(e){toast('لم يُسمح باستخدام الميكروفون. فعّله من إعدادات المتصفح.');return false}
  stopAudio();
  const types=['audio/mp4','audio/webm;codecs=opus','audio/webm'];
  const mt=types.find(t=>MediaRecorder.isTypeSupported&&MediaRecorder.isTypeSupported(t));
  mr=new MediaRecorder(mstream,mt?{mimeType:mt}:undefined);mchunks=[];mkey=key;
  mr.ondataavailable=e=>{if(e.data&&e.data.size)mchunks.push(e.data)};
  mr.onstop=async()=>{
    mstream.getTracks().forEach(t=>t.stop());
    const blob=new Blob(mchunks,{type:mr.mimeType||mt||'audio/webm'});
    if(blob.size>0){try{await recPut(mkey,{blob,type:blob.type,at:Date.now()});toast('تم حفظ تسجيلك على هذا الجهاز')}catch(e){toast('تعذّر حفظ التسجيل')}}
    mr=null;if(route==='hifz')render();
  };
  mr.start();return true;
}
function stopRec(){if(mr&&mr.state!=='inactive')mr.stop()}
let ownUrl=null;
async function playOwn(key,btn){
  const r=await recGet(key);if(!r){toast('لا يوجد تسجيل بعد');return}
  stopAudio();if(ownUrl)URL.revokeObjectURL(ownUrl);ownUrl=URL.createObjectURL(r.blob);
  player.onended=()=>{playing=null;if(btn)setLabel(btn,false)};player.onerror=()=>toast('تعذّر تشغيل التسجيل');
  player.src=ownUrl;playing=btn;if(btn){btn.classList.add('on');setLabel(btn,true)}
  player.play().catch(()=>toast('تعذّر تشغيل التسجيل'));
}
async function compare(key,urls,btn){
  const r=await recGet(key);if(!r){toast('سجّل صوتك أولاً');return}
  stopAudio();if(ownUrl)URL.revokeObjectURL(ownUrl);ownUrl=URL.createObjectURL(r.blob);
  queue=urls.concat([ownUrl]);playing=btn;btn.classList.add('on');setLabel(btn,true);
  const next=()=>{if(!queue.length){setLabel(btn,false);playing=null;return}player.src=queue.shift();player.play().catch(()=>{stopAudio();setLabel(btn,false)})};
  player.onended=next;player.onerror=()=>{toast('تعذّر التشغيل');stopAudio();setLabel(btn,false)};next();
}

/* ---------- plan ---------- */
function chunkSurah(s){
  const ay=s.ayahs,n=ay.length,out=[];
  if(n<=5){out.push([0,n-1]);return out}
  const wc=i=>ay[i].trim().split(/\s+/).length;
  let i=0;
  while(i<n){
    let j=i,w=wc(i);
    while(j+1<n){
      const c=j-i+1,nw=wc(j+1);
      if(c<2&&w+nw<=40||c<4&&w+nw<=12){j++;w+=nw}else break;
    }
    out.push([i,j]);i=j+1;
  }
  return out;
}
let PLAN=[];
const SEG=(sn,a,b)=>{const s=Q.find(x=>x.n===sn);return {s:sn,name:s.name,a,b,total:s.ayahs.length,only:!!s.only}};
function buildPlan(){
  PLAN=[];
  // اليوم الأول: الفاتحة وآية الكرسي
  PLAN.push({segs:[SEG(1,1,7),SEG(2,255,255)],part:1,parts:1});
  // اليوم الثاني: الإخلاص والفلق والناس والنصر
  PLAN.push({segs:[112,113,114,110].map(n=>SEG(n,1,Q.find(x=>x.n===n).ayahs.length)),part:1,parts:1});
  // بعد كده: كل سورة كاملة في يوم، والكوثر مع الكافرون في يوم واحد (حسب طلب عمر)
  const skip=new Set([1,2,112,113,114,110,108,109]);
  Q.filter(s=>!skip.has(s.n)||s.n===108).forEach(s=>{
    if(s.n===108)PLAN.push({segs:[108,109].map(n=>SEG(n,1,Q.find(x=>x.n===n).ayahs.length)),part:1,parts:1});
    else PLAN.push({segs:[SEG(s.n,1,s.ayahs.length)],part:1,parts:1});
  });
  PLAN.forEach((d,i)=>d.i=i);
}
const dayVerses=d=>{const r=[];d.segs.forEach((g,k)=>{const s=Q.find(x=>x.n===g.s);if(d.segs.length>1)r.push({h:'سورة '+g.name+(g.only?' (آية الكرسي)':'')});for(let a=g.a;a<=g.b;a++)r.push({a,t:s.ayahs[a-1]})});return r};
const segLabel=g=>g.only?'آية الكرسي':(g.a===1&&g.b===g.total?`سورة ${g.name}`:`سورة ${g.name} الآيات ${n2a(g.a)}–${n2a(g.b)}`);
const dayLabel=d=>d.segs.length>1?d.segs.map(segLabel).join(' + '):(d.segs[0].only?'آية الكرسي':segLabel(d.segs[0])+(d.segs[0].a===1&&d.segs[0].b===d.segs[0].total?' كاملة':''));
const dayUrls=d=>{const u=[];d.segs.forEach(g=>{for(let a=g.a;a<=g.b;a++)u.push(verseUrl(g.s,a))});return u};
const curIdx=()=>{let i=0;while(i<PLAN.length&&st.done[i])i++;return i};
let viewIdx=null;

/* ---------- views ---------- */
let route='hifz',recKeysCache=[];
async function vHifz(){
  recKeysCache=await Promise.race([recKeys().catch(()=>[]),new Promise(r=>setTimeout(()=>r([]),1200))]);
  const ci=curIdx();
  const doneToday=ci>0&&st.done[ci-1]===today();
  let idx=viewIdx!=null?viewIdx:(doneToday&&!st.extra?ci-1:ci);
  if(idx>=PLAN.length)idx=PLAN.length-1;
  const d=PLAN[idx];const key='d'+idx;const has=recKeysCache.includes(key);
  const doneCount=Object.keys(st.done).length;
  const pct=Math.round(doneCount/PLAN.length*100);
  const isDone=!!st.done[idx];
  const recording=mr&&mr.state==='recording'&&mkey===key;
  let h='';
  h+=`<div class="card"><div class="muted">تقدمك: ${n2a(doneCount)} من ${n2a(PLAN.length)} يوماً</div><div class="prog"><div style="width:${pct}%"></div></div></div>`;
  if(doneToday&&!st.extra&&viewIdx==null)h+=`<div class="card"><h2>أحسنت يا عمر، ورد اليوم تم ✓</h2><div class="muted">تقدر تراجعه تحت، أو تبدأ ورد بكرة دلوقتي.</div><div class="btnrow"><button class="btn gold" data-act="extra">ابدأ ورد الغد الآن</button></div></div>`;
  h+=`<div class="card"><div><span class="pill">اليوم ${n2a(d.i+1)}</span>${d.parts>1?`<span class="pill">جزء ${n2a(d.part)} من ${n2a(d.parts)}</span>`:''}${isDone?'<span class="pill ok">محفوظ ✓</span>':''}</div>
  <h2>${dayLabel(d)}</h2>
  <div class="quran">${dayVerses(d).map(v=>v.h?`<div class="surh">${v.h}</div>`:`<span class="v">${v.t}<span class="vnum">﴿${n2a(v.a)}﴾</span></span>`).join('')}</div>
  <div class="btnrow">${playBtn(dayUrls(d),'استمع للقارئ','')}${playBtn(dayUrls(d),'كرّر ٣ مرات','alt',3)}</div>
  <div class="src">النص: المصحف برواية حفص (رسم عثماني) من alquran.cloud، وتمت مطابقته آية آية مع api.quran.com. الصوت: الشيخ مشاري العفاسي من everyayah.com. يحتاج الصوت إنترنت.</div></div>`;
  h+=`<div class="card"><h2>صوتك</h2><div class="muted">اسمع الآية من القارئ أكثر من مرة، ثم سجّل صوتك وأنت تقرأ من الحفظ، ثم اسمع نفسك. التسجيل يبقى على جهازك فقط.</div>
  <div class="rec ${recording?'live':''}">
  ${recording?`<div><span class="dot"></span>جارٍ التسجيل... اقرأ الآن</div><div class="btnrow"><button class="btn red" data-act="recstop">⏹ إنهاء التسجيل</button></div>`:
  `<div class="btnrow"><button class="btn" data-act="rec" data-key="${key}">● ${has?'سجّل من جديد':'سجّل صوتك'}</button>
  ${has?`<button class="btn alt" data-own="${key}" data-label="اسمع تسجيلك">▶ اسمع تسجيلك</button><button class="btn alt" data-cmp="${key}" data-urls='${JSON.stringify(dayUrls(d))}' data-label="القارئ ثم أنت">▶ القارئ ثم أنت</button><button class="btn alt sm" data-act="recdel" data-key="${key}">حذف</button>`:''}</div>`}
  </div></div>`;
  h+=`<div class="card"><div class="btnrow">${isDone?`<button class="btn alt" data-act="undone" data-i="${idx}">إلغاء علامة الحفظ</button>`:`<button class="btn" data-act="done" data-i="${idx}">حفظتها ✓</button>`}
  ${idx>0?`<button class="btn alt" data-act="go" data-i="${idx-1}">اليوم السابق</button>`:''}
  ${idx<PLAN.length-1?`<button class="btn alt" data-act="go" data-i="${idx+1}">اليوم التالي</button>`:''}</div></div>`;
  // review
  const done=Object.keys(st.done).map(Number).sort((a,b)=>b-a).slice(0,10);
  if(done.length){h+=`<div class="card"><h2>مراجعة</h2><div class="muted">آخر ما حفظته. راجعه كل يوم قبل ورد الجديد.</div>`+done.map(i=>`<div class="day"><div class="t">${dayLabel(PLAN[i])}</div>${playBtn(dayUrls(PLAN[i]),'استمع','alt')}${recKeysCache.includes('d'+i)?`<button class="btn alt sm" data-own="d${i}" data-label="صوتك">▶ صوتك</button>`:''}</div>`).join('')+'</div>'}
  h+=`<details class="card"><summary>كيف يترتب الحفظ؟</summary><div class="muted">اليوم الأول: الفاتحة وآية الكرسي. اليوم الثاني: الإخلاص والفلق والناس والنصر. بعد كده كل يوم سورة كاملة من قصار السور، والكوثر مع الكافرون في يوم واحد.</div></details>`;
  return h;
}
function pillSrc(arr){return arr&&arr.length?`<span class="pill ok">مطابَق مع ${n2a(arr.join('، '))}</span>`:''}
function duaCard(id,opts){
  const d=DM[id];if(!d)return '';opts=opts||{};
  return `<div class="card"><h3>${d.title}</h3>${d.note?`<div class="muted">${d.note}</div>`:''}<div class="dua">${d.text}</div>
  ${d.count>1?`<div class="muted" style="text-align:center">يُكرّر ${n2a(d.count)} مرة</div>`:''}
  <div class="btnrow" style="justify-content:center">${playBtn([d.audio],'استمع')}</div>
  <div class="src">المصدر: حصن المسلم (${d.cat})${d.verified.length?`. ${pillSrc(d.verified)}`:''}</div></div>`;
}
function vWudu(){
  const R=REFS.verses;
  let h=`<div class="card"><h2>الوضوء خطوة بخطوة</h2><div class="muted">الترتيب كما في حديث عثمان رضي الله عنه في وصف وضوء النبي ﷺ (${link('صحيح البخاري ١٥٩','bukhari:159')}) وآية الوضوء في سورة المائدة.</div></div>`;
  const steps=[
   ['النية والتسمية','انوِ الوضوء بقلبك، ثم قل: بسم الله.',`${link('البخاري ١','bukhari:1')} (الأعمال بالنيات)`,'6_1'],
   ['غسل الكفين','اغسل كفيك ثلاث مرات.',link('البخاري ١٥٩','bukhari:159')],
   ['المضمضة والاستنشاق','أدخل الماء في فمك وتمضمض، ثم استنشق الماء في أنفك واستنثره.',link('البخاري ١٥٩','bukhari:159')],
   ['غسل الوجه','اغسل وجهك ثلاث مرات.',`${link('البخاري ١٥٩','bukhari:159')} والمائدة ٦`],
   ['غسل اليدين إلى المرفقين','اغسل يديك مع المرفقين ثلاث مرات، وتبدأ باليمنى.',`${link('البخاري ١٥٩','bukhari:159')}، ${link('البخاري ١٦٨','bukhari:168')} (التيمّن في الطهور)`],
   ['مسح الرأس','بلّل يديك ثم امسح رأسك.',`${link('البخاري ١٥٩','bukhari:159')} والمائدة ٦`],
   ['غسل الرجلين إلى الكعبين','اغسل رجليك مع الكعبين ثلاث مرات، وتبدأ باليمنى.',`${link('البخاري ١٥٩','bukhari:159')}، ${link('البخاري ١٦٨','bukhari:168')}`],
   ['الدعاء بعد الوضوء','قل الذكر بعد الفراغ من الوضوء. ثم صلِّ ركعتين إن أمكن.',`${link('سنن الترمذي ٥٥','tirmidhi:55')}، ${link('البخاري ١٥٩','bukhari:159')} (الركعتان بعد الوضوء)`,'7_1']
  ];
  steps.forEach((s,i)=>{
    h+=`<div class="card step"><div class="num">${n2a(i+1)}</div><div class="body"><h3>${s[0]}</h3><div>${s[1]}</div><div class="src">المصدر: ${s[2]}</div></div></div>`;
    if(s[3])h+=duaCard(s[3]);
    if(i===7)h+=duaCard('7_2');
  });
  h+=`<div class="card"><h3>آية الوضوء (المائدة ٦)</h3><div class="quran" style="font-size:24px">${R['5:6']}</div><div class="src">النص من alquran.cloud (Tanzil/حفص).</div></div>`;
  h+=`<div class="card"><span class="pill warn">تنبيه</span> مسح الأذنين، ووجوب الترتيب والنية، وعدد المرات الواجب، وما ينقض الوضوء: فيها اختلاف بين المذاهب ولم أدرجها هنا. اسأل أهل العلم عن مذهبك.</div>`;
  return h;
}
let prayerSel=0;
const PR=[['الفجر',2],['الظهر',4],['العصر',4],['المغرب',3],['العشاء',4]];
function seqFor(r){
  const out=[];
  for(let k=1;k<=r;k++){
    const tag=`الركعة ${n2a(k)} من ${n2a(r)}`;
    if(k===1)out.push({tag,pos:'تكبيرة الإحرام',txt:'قف مستقبلاً القبلة وانوِ، ثم كبّر: الله أكبر.',src:`${link('البخاري ٧٥٧','bukhari:757')}`,duas:['18_1'],opt:'دعاء الاستفتاح سنّة بعد التكبير (البخاري ٧٤٤).'});
    out.push({tag,pos:'القيام والقراءة',txt:k<=2?'اقرأ الفاتحة، ثم اقرأ سورة أو ما تيسّر من القرآن.':'اقرأ الفاتحة فقط.',src:`${link('البخاري ٧٥٦','bukhari:756')} (الفاتحة)، ${link('البخاري ٧٧٦','bukhari:776')} (الفاتحة وسورة في الأوليين والفاتحة فقط في الأخريين)`,fatiha:true,sura:k<=2});
    out.push({tag,pos:'الركوع',txt:'كبّر واركع حتى تطمئن راكعاً.',src:`${link('البخاري ٧٥٧','bukhari:757')}، ${link('أبو داود ٨٧٤','abudawud:874')}`,duas:['19_1']});
    out.push({tag,pos:'الرفع من الركوع',txt:'ارفع رأسك واعتدل قائماً.',src:`${link('البخاري ٧٥٧','bukhari:757')}`,duas:['20_1','20_2']});
    out.push({tag,pos:'السجدة الأولى',txt:'كبّر واسجد حتى تطمئن ساجداً.',src:`${link('البخاري ٧٥٧','bukhari:757')}، ${link('أبو داود ٨٧٤','abudawud:874')}`,duas:['21_1']});
    out.push({tag,pos:'الجلوس بين السجدتين',txt:'كبّر واجلس مطمئناً.',src:`${link('البخاري ٧٥٧','bukhari:757')}، ${link('أبو داود ٨٧٤','abudawud:874')}`,duas:['22_1']});
    out.push({tag,pos:'السجدة الثانية',txt:'كبّر واسجد كالأولى.',src:`${link('البخاري ٧٥٧','bukhari:757')}`,duas:['21_1']});
    if(k===2&&r>2)out.push({tag,pos:'التشهد الأول',txt:'اجلس واقرأ التشهد، ثم كبّر وقم للركعة التالية.',src:`${link('النسائي ١١٦٩','nasai:1169')}، ${link('البخاري ٨٣١','bukhari:831')}`,duas:['24_1']});
    if(k===r){
      out.push({tag,pos:'التشهد الأخير',txt:'اجلس واقرأ التشهد ثم الصلاة على النبي ﷺ.',src:`${link('البخاري ٨٣١','bukhari:831')}، ${link('البخاري ٣٣٧٠','bukhari:3370')}`,duas:['24_1','25_1'],opt:'ثم يُستحب الدعاء قبل السلام (مثل الدعاء التالي).',after:['26_1']});
      out.push({tag,pos:'التسليم',txt:'سلّم عن يمينك ثم عن يسارك: السلام عليكم ورحمة الله.',src:link('أبو داود ٩٩٦','abudawud:996'),duas:[]});
    }
  }
  return out;
}
let seqIdx=0;
function vPrayer(){
  const R=REFS.verses;const[nm,rk]=PR[prayerSel];const seq=seqFor(rk);if(seqIdx>=seq.length)seqIdx=0;const s=seq[seqIdx];
  let h=`<div class="card"><h2>الصلاة خطوة بخطوة</h2><div class="muted">اختر الصلاة ثم تنقّل بين الحركات بالترتيب. الأصل: «صلّوا كما رأيتموني أصلي» (${link('البخاري ٦٣١','bukhari:631')}) وحديث المسيء صلاته (${link('البخاري ٧٥٧','bukhari:757')}).</div></div>`;
  h+=`<div class="card"><h3>عدد الركعات</h3><table>${PR.map(p=>`<tr><td>${p[0]}</td><td>${p[1]===2?'ركعتان':n2a(p[1])+' ركعات'}</td></tr>`).join('')}</table><div class="src">المصدر: إسلام ويب، فتوى «الدليل على عدد ركعات الصلوات الخمس» رقم ١٢٨٢٤٥ (إجماع ابن المنذر). <a href="https://www.islamweb.net/ar/fatwa/128245/" target="_blank" rel="noopener">الرابط</a></div></div>`;
  h+=`<details class="card"><summary>قبل أن تبدأ</summary><div>١. دخول الوقت. ٢. الوضوء. ٣. استقبال القبلة.</div><div class="quran" style="font-size:22px">${R['4:103']}</div><div class="src">الوقت: النساء ١٠٣</div><div class="quran" style="font-size:22px">${R['2:144']}</div><div class="src">القبلة: البقرة ١٤٤. النص من alquran.cloud (Tanzil/حفص).</div></details>`;
  h+=`<div class="chips">${PR.map((p,i)=>`<button class="chip ${i===prayerSel?'on':''}" data-act="pr" data-i="${i}">${p[0]}</button>`).join('')}</div>`;
  h+=`<div class="card"><div class="rk">${s.tag}</div><div class="muted" style="text-align:center">الخطوة ${n2a(seqIdx+1)} من ${n2a(seq.length)}</div><div class="seq-pos">${s.pos}</div><div style="text-align:center">${s.txt}</div>`;
  if(s.fatiha){
    const f=Q.find(x=>x.n===1);
    h+=`<div class="quran" style="font-size:24px">${f.ayahs.map((t,i)=>`<span class="v">${t}<span class="vnum">﴿${n2a(i+1)}﴾</span></span>`).join('')}</div><div class="btnrow" style="justify-content:center">${playBtn(f.ayahs.map((_,i)=>verseUrl(1,i+1)),'استمع للفاتحة')}</div>`;
    if(s.sura)h+=`<div class="muted" style="text-align:center;margin-top:8px">ثم اقرأ سورة تحفظها (مثلاً ما حفظته في تبويب «الحفظ»).</div>`;
  }
  (s.duas||[]).forEach(id=>{const d=DM[id];h+=`<div class="dua">${d.text}</div><div class="btnrow" style="justify-content:center">${playBtn([d.audio],'استمع')}</div><div class="src">حصن المسلم (${d.cat})${d.verified.length?` · ${n2a(d.verified.join('، '))}`:''}</div>`});
  if(s.opt)h+=`<div class="muted" style="margin-top:8px">${s.opt}</div>`;
  (s.after||[]).forEach(id=>{const d=DM[id];h+=`<div class="dua">${d.text}</div><div class="btnrow" style="justify-content:center">${playBtn([d.audio],'استمع')}</div>`});
  h+=`<div class="src">المصدر: ${s.src}</div>
  <div class="btnrow" style="justify-content:space-between"><button class="btn alt" data-act="sprev" ${seqIdx===0?'disabled':''}>السابق</button><button class="btn" data-act="snext" ${seqIdx===seq.length-1?'disabled':''}>التالي</button></div></div>`;
  h+=`<div class="card"><h3>بعد السلام</h3><div class="muted">أذكار ما بعد الصلاة في تبويب «الأدعية».</div></div>`;
  h+=`<div class="card"><span class="pill warn">تنبيه</span> هيئات مثل وضع اليدين والجلوس في التشهد وصفة الجهر والإسرار تختلف بين المذاهب ولم أدرجها. اسأل أهل العلم عن مذهبك.</div>`;
  return h;
}
function vDuas(){
  const secs=[['wudu','الوضوء'],['mosque','المسجد والأذان'],['prayer','داخل الصلاة'],['after','بعد الصلاة']];
  let h=`<div class="card"><h2>الأدعية بالصوت</h2><div class="muted">نص من «حصن المسلم»، والصوت تسجيل حقيقي بصوت المحاضر حمد الدريهم.</div></div>`;
  secs.forEach(([k,t])=>{h+=`<h2 style="margin:16px 4px 8px;color:var(--green)">${t}</h2>`+DUAS.filter(d=>d.sec===k).map(d=>duaCard(d.id)).join('')});
  return h;
}

/* ---------- install / permission / donations ---------- */
function isIOS(){return /iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)}
function isStandalone(){try{return window.matchMedia('(display-mode: standalone)').matches||navigator.standalone===true}catch(e){return false}}
function permSeen(){try{return +(localStorage.getItem('wird.permSeen')||0)}catch(e){return 0}}
function setPermSeen(){try{localStorage.setItem('wird.permSeen',String(Date.now()))}catch(e){}}
function closePerm(){const p=document.querySelector('.perm');if(p)p.remove()}
function permStepsHtml(){
  const ios=isIOS(),stand=isStandalone();let out='';
  if(ios&&!stand)out+='<li><b>آيفون:</b> لازم تضيف التطبيق للشاشة الرئيسية الأول (زر المشاركة ← «إضافة إلى الشاشة الرئيسية») وتفتحه من الأيقونة، ويكون iOS 16.4 أو أحدث. الإشعارات مش بتشتغل في سفاري نفسه.</li>';
  out+='<li><b>أندرويد (كروم):</b> اضغط على 🔒 أو ⓘ اللي جنب عنوان الموقع ← «الأذونات» ← «الإشعارات» ← «سماح»، وبعدين اعمل تحديث للصفحة.</li>';
  out+='<li><b>لو المتصفح ما بقاش بيسأل:</b> إعدادات الموبايل ← التطبيقات ← المتصفح ← الإشعارات ← اسمح.</li>';
  out+='<li><b>عشان الموبايل ما يقفلش التطبيق:</b> إعدادات ← البطارية ← التطبيق ← «غير مقيّد» (Unrestricted).</li>';
  return '<ul class="perm-ul">'+out+'</ul>';
}
function showPerm(){
  if(document.querySelector('.perm'))return;
  const supported=('Notification' in window);
  const el=document.createElement('div');el.className='perm';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.innerHTML=`<div class="perm-in"><div class="perm-ic">🕌</div>
  <h2>خلّي التطبيق ينبهك بالأذان</h2>
  <p>عشان تنبيه الصلاة يشتغل في وقته، التطبيق محتاج إذن الإشعارات. من غير الإذن مش هيقدر ينبهك.</p>
  ${supported?'<button class="btn gold perm-yes" data-act="permyes">اسمح بالإشعارات</button>':'<div class="muted" style="margin:10px 0">المتصفح ده مش بيدعم الإشعارات. على آيفون لازم iOS 16.4 أو أحدث والتطبيق مضاف للشاشة الرئيسية.</div>'}
  <button class="btn alt perm-later" data-act="permlater">مش دلوقتي</button>
  <div class="perm-steps" hidden></div>
  <div class="muted perm-foot">الإشعارات هي الإذن الوحيد المطلوب. الموقع اختياري (لمواقيت أدق) وتقدر تفعّله من تبويب المواقيت.</div></div>`;
  document.body.appendChild(el);
}
function healthCard(perm,pushSub,stand){
  const line=(icon,txt,sub)=>`<div class="hrow"><span class="hic">${icon}</span><div><b>${txt}</b><div class="muted">${sub}</div></div></div>`;
  const p1=perm==='granted'?line('✅','إذن الإشعارات','مفعّل'):perm==='denied'?line('⛔','إذن الإشعارات','مرفوض — لازم تسمحه من إعدادات المتصفح'):perm==='unsupported'?line('⛔','إذن الإشعارات','المتصفح ده مش بيدعمها'):line('⚠️','إذن الإشعارات','لسه ما اتأذنش');
  const p2=pushSub?line('✅','تنبيه السيرفر (وهو مقفول)','مشترك — التنبيه بيوصل حتى لو التطبيق مقفول'):line('⚠️','تنبيه السيرفر (وهو مقفول)','مش مفعّل — من غير كده التنبيه يشتغل بس والتطبيق مفتوح');
  const p3=stand?line('✅','التطبيق على الشاشة الرئيسية','مثبّت'):line('⚠️','التطبيق على الشاشة الرئيسية',isIOS()?'مفتوح في المتصفح — على آيفون لازم تثبّته من زر المشاركة':'مفتوح في المتصفح — تقدر تثبّته من قائمة المتصفح');
  return `<div class="card"><h3>حالة التنبيهات</h3>${p1}${p2}${p3}
  <div class="btnrow"><button class="btn gold" data-act="fix">صلّح الإعدادات</button><button class="btn alt" data-act="test">جرّب الشاشة</button></div>
  <div class="src">لو الإشعارات مش بتوصل: أندرويد ← اضغط 🔒 جنب العنوان ← الأذونات ← الإشعارات ← سماح. آيفون ← لازم iOS 16.4+ والتطبيق مضاف للشاشة الرئيسية. وكمان خلّي البطارية «غير مقيّد» للتطبيق عشان النظام ما يقفلوش.</div></div>`;
}
function donCard(){
  return `<div class="card don"><h3>💚 تبرع للمطور</h3>
  <div class="muted">التطبيق مجاني وبدون إعلانات. لو حابب تدعم استمراره وتطويره، أي مبلغ بيفرق.</div>
  <div class="donrow"><span class="donlbl">فودافون كاش</span><b class="donnum" dir="ltr">01092621246</b></div>
  <div class="btnrow"><button class="btn gold" data-act="donate">📲 تبرع الآن</button><button class="btn alt" data-act="doncopy">انسخ الرقم</button></div>
  <div class="btnrow"><button class="btn alt" data-act="doncontact">👤 أضف الرقم لجهات الاتصال</button></div>
  <div class="src">«تبرع الآن» بيفتح لوحة الاتصال في موبايلك وكود تحويل فودافون كاش (<span dir="ltr">*9*7#</span>) مكتوب جاهز: تدوس اتصال، تختار «تحويل الأموال»، وتكتب الرقم <span dir="ltr">01092621246</span> والمبلغ. المتصفح ما بيقدرش يفتح تطبيق المحفظة نفسه ولا يملأ البيانات لوحده، عشان كده الرقم تحت زرار «انسخ الرقم» عشان تلزقه في أي تطبيق محفظة عندك.</div></div>`;
}
function saveVcf(){
  const v=['BEGIN:VCARD','VERSION:3.0','FN:Omar Hani - فودافون كاش','N:Hani;Omar;;;','TEL;TYPE=CELL:+201092621246','NOTE:تبرع لتطبيق طريقك للجنة','END:VCARD'].join('\r\n');
  const b=new Blob([v],{type:'text/vcard;charset=utf-8'});const u=URL.createObjectURL(b);const x=document.createElement('a');x.href=u;x.download='omar-vodafone-cash.vcf';document.body.appendChild(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);
  toast('هنفتح جهات الاتصال تحفظ الرقم');
}
function updBanner(){
  if(document.getElementById('updbn'))return;
  const b=document.createElement('div');b.id='updbn';b.className='updbn';
  b.innerHTML='<span>فيه تحديث جديد للتطبيق</span><button class="btn gold sm" id="updgo">حدّث الآن</button>';
  document.body.appendChild(b);
  b.querySelector('#updgo').addEventListener('click',async()=>{
    try{const rg=await navigator.serviceWorker.getRegistration();if(rg&&rg.waiting)rg.waiting.postMessage({type:'SKIP_WAITING'})}catch(e){}
    b.remove();location.reload();
  });
}
function vAbout(){
  return donCard()+`<div class="card"><h2>المصادر</h2>
  <p><b>نص القرآن:</b> المصحف برواية حفص (رسم عثماني)، من واجهة <a href="https://alquran.cloud" target="_blank" rel="noopener">alquran.cloud</a> (نسخة Tanzil)، وتمت مطابقة كل الآيات المستخدمة (${n2a(Q.reduce((a,s)=>a+s.ayahs.filter(Boolean).length,0))} آية) مع <a href="https://quran.com" target="_blank" rel="noopener">api.quran.com</a> بلا فروق في الحروف.</p>
  <p><b>تلاوة الآيات:</b> الشيخ مشاري العفاسي من <a href="https://everyayah.com" target="_blank" rel="noopener">everyayah.com</a> (بث مباشر، يحتاج إنترنت).</p>
  <p><b>الأدعية:</b> «حصن المسلم» للقحطاني. النص والتسجيل الصوتي (بصوت حمد الدريهم) من مستودع <a href="https://github.com/rn0x/Adhkar-json" target="_blank" rel="noopener">rn0x/Adhkar-json</a>. المستودع لا يذكر رخصة صريحة، فالتسجيلات للاستخدام الشخصي. الأدعية المكتوب عليها «مطابَق» قورنت حرفياً مع نص الحديث على <a href="https://sunnah.com" target="_blank" rel="noopener">sunnah.com</a>.</p>
  <p><b>الأحاديث:</b> <a href="https://sunnah.com" target="_blank" rel="noopener">sunnah.com</a>، والروابط بجانب كل خطوة.</p>
  <p><b>عدد الركعات:</b> <a href="https://www.islamweb.net/ar/fatwa/128245/" target="_blank" rel="noopener">إسلام ويب</a>.</p>
  <p class="muted">التطبيق للتعلم والتذكير وليس فتوى. تفاصيل الفقه المختلف فيها لم تُدرج، فاسأل أهل العلم عن مذهبك. تسجيلات صوتك تُحفظ على جهازك فقط ولا تُرسل لأي جهة.</p></div>
  <div class="card"><h3>تثبيت التطبيق</h3><div class="muted">آيفون: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». أندرويد: قائمة المتصفح ثم «تثبيت التطبيق».</div></div>`;
}
/* ---------- prayer times ---------- */
const CAIRO={lat:30.0444,lng:31.2357,name:'القاهرة'};
const NAMES={fajr:'الفجر',sunrise:'الشروق',dhuhr:'الظهر',asr:'العصر',maghrib:'المغرب',isha:'العشاء'};
const FIVE=['fajr','dhuhr','asr','maghrib','isha'];
const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI;
const fixh=x=>{x=x%24;return x<0?x+24:x};
function sunAt(jd){const D=jd-2451545.0;const g=rad((357.529+0.98560028*D)%360);const q=(280.459+0.98564736*D)%360;
  const L=rad((q+1.915*Math.sin(g)+0.020*Math.sin(2*g))%360);const e=rad(23.439-0.00000036*D);
  let ra=deg(Math.atan2(Math.cos(e)*Math.sin(L),Math.cos(L)))/15;ra=fixh(ra);
  return {decl:Math.asin(Math.sin(e)*Math.sin(L)),eqt:q/15-ra}}
/* Egyptian General Authority of Survey: Fajr 19.5, Isha 17.5, Asr shadow x1 */
function calcTimes(date,lat,lng){
  const y=date.getFullYear(),m=date.getMonth(),d=date.getDate();
  const base=Date.UTC(y,m,d);const jd=base/86400000+2440587.5+(12-lng/15)/24;
  const s=sunAt(jd);const la=rad(lat);
  let eq=s.eqt;if(eq>12)eq-=24;if(eq<-12)eq+=24;
  const noon=12-lng/15-eq;
  const T=a=>{const c=(-Math.sin(rad(a))-Math.sin(la)*Math.sin(s.decl))/(Math.cos(la)*Math.cos(s.decl));return Math.acos(Math.max(-1,Math.min(1,c)))*180/Math.PI/15};
  const asrA=Math.atan(1/(1+Math.tan(Math.abs(la-s.decl))));
  const ta=Math.acos((Math.sin(asrA)-Math.sin(la)*Math.sin(s.decl))/(Math.cos(la)*Math.cos(s.decl)))*180/Math.PI/15;
  const h={fajr:noon-T(19.5),sunrise:noon-T(0.833),dhuhr:noon,asr:noon+ta,maghrib:noon+T(0.833),isha:noon+T(17.5)};
  const o={};for(const k in h){o[k]=new Date(Math.round((base+h[k]*3600000)/60000)*60000)}
  return o}
const sameDay=(a,b)=>a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();
const fakeOff=(()=>{const m=location.search.match(/fake=(\d+):(\d+)/);if(!m)return 0;const n=new Date(),t=new Date();t.setHours(+m[1],+m[2],0,0);return t-n})();
const nowD=()=>new Date(Date.now()+fakeOff);
const loc=()=>st.loc||CAIRO;
const fmt=d=>d.toLocaleTimeString('ar-EG',{hour:'numeric',minute:'2-digit',hour12:true});
function timesFor(d){const l=loc();return calcTimes(d,l.lat,l.lng)}
function nextPrayer(now){
  let t=timesFor(now);for(const k of FIVE)if(t[k]>now)return {k,t:t[k]};
  const tm=new Date(now.getTime()+864e5);t=timesFor(tm);return {k:'fajr',t:t.fajr,tomorrow:true}}
function countdown(ms){const m=Math.max(0,Math.round(ms/60000));const h=Math.floor(m/60),mm=m%60;
  return (h?n2a(h)+' س ':'')+n2a(mm)+' د'}
async function vTimes(){
  const now=nowD(),t=timesFor(now),nx=nextPrayer(now),l=loc();
  const perm=('Notification' in window)?Notification.permission:'unsupported';
  let pushSub=false;try{const rg=await navigator.serviceWorker.getRegistration();if(rg)pushSub=!!(await rg.pushManager.getSubscription())}catch(e){}
  const stand=isStandalone();
  const rows=['fajr','sunrise','dhuhr','asr','maghrib','isha'].map(k=>`<tr class="${nx.k===k&&!nx.tomorrow||nx.tomorrow&&k==='fajr'?'nowrow':''}"><td>${NAMES[k]}</td><td>${fmt(t[k])}</td></tr>`).join('');
  return `<div class="card nextbox"><div class="muted">الصلاة الجاية</div><h2 id="nxtname">${NAMES[nx.k]}</h2><div class="big" id="nxtleft">بعد ${countdown(nx.t-now)}</div></div>
  <div class="card"><h3>مواقيت اليوم · ${l.name}</h3><table>${rows}</table>
  <div class="btnrow"><button class="btn alt" data-act="geo">📍 استخدم موقعي</button>${st.loc?'<button class="btn alt" data-act="cairo">القاهرة</button>':''}</div>
  <div class="src">طريقة الحساب: الهيئة المصرية العامة للمساحة (الفجر ١٩٫٥° والعشاء ١٧٫٥°، العصر بظل المثل). المصدر: <a href="https://aladhan.com/calculation-methods" target="_blank" rel="noopener">قائمة طرق الحساب</a>. الأوقات محسوبة داخل التطبيق من الإحداثيات (القاهرة ٣٠٫٠٤٤°، ٣١٫٢٣٦°) وتتوافق مع حساب الهيئة بفرق دقيقة أو دقيقتين، فتأكد من الأذان المحلي.</div></div>
  <div class="card"><h3>تنبيه «قوم صلي»</h3>
  <div class="muted">لما التطبيق يكون مفتوح وقت الصلاة، تظهر شاشة كاملة «قوم صلي» مع اهتزاز${perm==='granted'?' وإشعار':''}.</div>
  <div class="btnrow"><button class="btn" data-act="notif">${perm==='granted'?'✅ الإشعارات شغالة':'🔔 فعّل الإشعارات'}</button><button class="btn alt" data-act="test">جرّب الشاشة</button></div>
  <div class="btnrow"><button class="btn ${st.adhanOff?'alt':'gold'}" data-act="adhantog">${st.adhanOff?'🔇 الأذان متوقف (اضغط للتشغيل)':'🕌 الأذان شغال ✓ (اضغط للإيقاف)'}</button></div>
  <div class="muted">الأذان بيشتغل مع شاشة «قوم صلي» لما التطبيق يكون مفتوح. التسجيل: أذان بصوت صباح فخري، ملكية عامة من ويكيميديا كومنز.</div>
  ${perm==='denied'?'<div class="muted" style="color:var(--red)">الإشعارات مرفوضة من إعدادات المتصفح. فعّلها من إعدادات الموقع.</div>':''}
  <div class="btnrow"><button class="btn gold" data-act="ics">📅 منبّهات التقويم (٣٠ يوم)</button></div>
  <div class="muted">بيحمّل ملف يتفتح في تقويم الموبايل، وفيه كل صلاة بمنبّه في وقتها. بعد ٣٠ يوم حمّله تاني. أنا ما قدرتش أجرّب التقويم على جهازك بالذات.</div></div>
  ${healthCard(perm,pushSub,stand)}${salCard()}`}
function salCard(){const S=salSt();const ms=[15,30,60,120];
  return `<div class="card"><h3>تذكير الصلاة على النبي ﷺ</h3>
  <div class="muted">${'اللهم صل وسلم على نبينا محمد'} كل فترة تظهر لك رسالة هادية.</div>
  <div class="btnrow"><button class="btn ${S.on?'gold':'alt'}" data-act="saltog">${S.on?'مفعّل ✓ (اضغط للإيقاف)':'متوقف (اضغط للتشغيل)'}</button></div>
  <div class="muted" style="margin-top:8px">كل كام دقيقة؟</div>
  <div class="btnrow">${ms.map(m=>`<button class="btn ${S.min===m?'gold':'alt'}" data-act="salmin" data-m="${m}">${m===60?'ساعة':m===120?'ساعتين':n2a(m)+' دقيقة'}</button>`).join('')}</div>
  <div class="btnrow"><button class="btn gold" data-act="pushon" id="pushbtn">🔔 فعّل التنبيه وهو مقفول</button></div>
  <div class="muted" id="pushmsg">${localStorage.getItem('wird.push')?'التنبيه وهو مقفول مفعّل ✓':'على آيفون: ضيف التطبيق للشاشة الرئيسية الأول (iOS 16.4 أو أحدث) وافتحه منها، وبعدين اضغط الزرار. الإشعار بصوت الموبايل العادي.'}</div>
  <div class="btnrow"><button class="btn alt" data-act="saltest">جرّب الآن (مع الصوت)</button></div>
  <div class="muted">والتطبيق مفتوح: رسالة مع نغمة قصيرة هادية. في الخلفية: إشعار بصوت الموبايل العادي لو سمحت بالإشعارات. لو التطبيق اتقفل خالص مش هيشتغل.</div>
  <div class="btnrow"><button class="btn gold" data-act="salics">📅 منبّهات تقويم للصلاة على النبي (من ٨ ص لـ ١٠ م)</button></div>
  <div class="muted">دي بتشتغل والتطبيق مقفول. بتحمّل ملف يتفتح في تقويم الموبايل بالفترة اللي اخترتها (٧ أيام لو الفترة نص ساعة أو أقل، و٣٠ يوم لو أكتر). صوت المنبّه هو نغمة تنبيه التقويم الافتراضية في موبايلك، مش صوت مخصص. تقدر تغيّرها من إعدادات الموبايل. أنا ما جرّبتهاش على جهازك بالذات.</div></div>`}
const salSt=()=>{st.sal=Object.assign({on:true,min:30},st.sal||{});return st.sal};
let lastSal=Date.now();
let AC=null;
function chime(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume();const t=AC.currentTime;[[523.25,0],[659.25,.22],[783.99,.44]].forEach(([f,d])=>{const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t+d);g.gain.linearRampToValueAtTime(.18,t+d+.03);g.gain.exponentialRampToValueAtTime(.001,t+d+1.4);o.connect(g);g.connect(AC.destination);o.start(t+d);o.stop(t+d+1.5)});try{navigator.vibrate&&navigator.vibrate(120)}catch(e){}}catch(e){}}
document.addEventListener('pointerdown',()=>{try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();if(AC.state==='suspended')AC.resume()}catch(e){}},{once:true});
function salIcs(){const S=salSt(),out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//wird-omar//ar//EN','CALSCALE:GREGORIAN'];
  const z=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const days=S.min<=30?7:30,now=new Date(),stamp=z(now);let n=0;
  for(let i=0;i<days;i++){const d0=new Date(now.getFullYear(),now.getMonth(),now.getDate()+i,8,0,0);
    for(let t=d0.getTime();t<=d0.getTime()+14*3600e3;t+=S.min*60000){if(t<=now.getTime())continue;
      out.push('BEGIN:VEVENT','UID:sal-'+(n++)+'@wird-omar','DTSTAMP:'+stamp,'DTSTART:'+z(new Date(t)),'DTEND:'+z(new Date(t+5*60000)),'SUMMARY:اللهم صل وسلم على نبينا محمد','BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:اللهم صل وسلم على نبينا محمد','TRIGGER:PT0S','END:VALARM','END:VEVENT')}}
  out.push('END:VCALENDAR');return out.join('\r\n')}

const PUBKEY='BK5NZy4wc1DmRtw5P6bHqlP1gHMYSUy4RAhuOlQfSSG50jMRHLDV2U7dBmS_alqV5jG8GrdSKV66YyO0mwpJvnk',PUSHURL='https://salah-push.omarhani-python.workers.dev/sub';
function u8(b){const p='='.repeat((4-b.length%4)%4),s=(b+p).replace(/-/g,'+').replace(/_/g,'/'),r=atob(s);return Uint8Array.from([...r].map(c=>c.charCodeAt(0)))}
async function syncPush(first){
  try{
    if(!('serviceWorker' in navigator)||!('PushManager' in window))throw new Error('nosupport');
    const reg=await navigator.serviceWorker.ready;
    let sub=await reg.pushManager.getSubscription();
    if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:u8(PUBKEY)});
    const l=loc(),S=salSt();
    const r=await fetch(PUSHURL,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({sub:sub.toJSON(),lat:l.lat,lng:l.lng,tz:Intl.DateTimeFormat().resolvedOptions().timeZone||'Africa/Cairo',pr:true,sal:{on:S.on,min:S.min},test:!!first})});
    if(!r.ok)throw new Error('srv'+r.status);
    localStorage.setItem('wird.push','1');return true}
  catch(e){return e}}
function salShow(){
  const m='اللهم صل وسلم على نبينا محمد';
  if(document.hidden){if('Notification' in window&&Notification.permission==='granted'){const o={body:m,tag:'salawat',silent:false,icon:'i_icon-192.png',lang:'ar',dir:'rtl'};navigator.serviceWorker.ready.then(r=>r.showNotification('صلّ على النبي ﷺ',o)).catch(()=>{try{new Notification('صلّ على النبي ﷺ',o)}catch(_){}})}return}
  chime();const t=$('#toast');t.textContent='﷽ '+m;t.classList.add('show');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('show'),7000)}
function salTick(){const S=salSt();if(!S.on||ov)return;if(Date.now()-lastSal>=S.min*60000){lastSal=Date.now();salShow()}}
setInterval(salTick,5000);
let ov=null,ovAt=0,alerted=(()=>{try{return JSON.parse(localStorage.getItem('wird.alerted')||'{}')}catch(e){return{}}})();
function showOverlay(k,test){
  if(ov)return;
  ov=document.createElement('div');ov.className='ovl';ov.setAttribute('role','alertdialog');
  ov.innerHTML=`<div class="ovl-in"><div class="ovl-star">✦</div><h1>قوم صلي</h1><p class="ovl-p">حان الآن موعد صلاة <b>${NAMES[k]}</b></p><p class="ovl-s">اللي في إيدك يستنى. الصلاة أولاً.</p><button class="btn gold" id="ovbtn" data-act="ovdone" disabled></button>${test?'<button class="btn alt ovl-snz" data-act="ovdone">إغلاق المعاينة</button>':''}${st.adhanOff?'':'<button class="btn alt ovl-snz" id="ovadhan" data-act="ovadhan" hidden>🔊 شغّل الأذان</button>'}</div>`;
  ovAt=Date.now();updOv();
  document.body.appendChild(ov);ov.dataset.k=k;
  try{navigator.vibrate&&navigator.vibrate([400,150,400,150,400])}catch(e){}
  playAdhan();
}
let ADHAN=null;
function playAdhan(){
  if(st.adhanOff)return;
  try{ADHAN=ADHAN||new Audio('adhan.mp3');ADHAN.currentTime=0;
    const p=ADHAN.play();
    if(p&&p.catch)p.catch(()=>{const b=document.getElementById('ovadhan');if(b)b.hidden=false});
  }catch(e){const b=document.getElementById('ovadhan');if(b)b.hidden=false}
}
function stopAdhan(){if(ADHAN){try{ADHAN.pause();ADHAN.currentTime=0}catch(e){}}}
const LOCK=120000;
function updOv(){const b=document.getElementById('ovbtn');if(!b)return;const left=LOCK-(Date.now()-ovAt);if(left>0){b.disabled=true;const m=Math.ceil(left/1000);b.textContent='قمت للصلاة (بعد '+n2a(Math.floor(m/60))+':'+n2a(pad(m%60,2))+')'}else{b.disabled=false;b.textContent='قمت للصلاة'}}
function closeOv(){if(ov){stopAdhan();ov.remove();ov=null}}
async function notify(k){
  if(!('Notification' in window)||Notification.permission!=='granted')return;
  const o={body:'حان الآن موعد صلاة '+NAMES[k]+'. اللي في إيدك يستنى.',tag:'prayer-'+k,requireInteraction:true,vibrate:[400,150,400],icon:'i_icon-192.png',lang:'ar',dir:'rtl'};
  try{const reg=await navigator.serviceWorker.ready;await reg.showNotification('قوم صلي',o)}catch(e){try{new Notification('قوم صلي',o)}catch(_){}}
}
function tick(){
  const now=nowD(),t=timesFor(now),nx=nextPrayer(now);
  const chip=$('#nextchip');if(chip)chip.textContent=NAMES[nx.k]+' بعد '+countdown(nx.t-now);
  const a=$('#nxtname');if(a){a.textContent=NAMES[nx.k];$('#nxtleft').textContent='بعد '+countdown(nx.t-now)}
  if(ov){updOv();return}
  if(st.snooze&&now.getTime()>=st.snooze.at){const k=st.snooze.k;st.snooze=null;save();showOverlay(k);notify(k);return}
  for(const k of FIVE){const d=t[k],key=sameDay(d,now)?now.toDateString()+k:'';
    if(now>=d&&now-d<15*60000&&!alerted[key]){alerted[key]=1;
      const o={};Object.keys(alerted).slice(-20).forEach(x=>o[x]=1);alerted=o;
      try{localStorage.setItem('wird.alerted',JSON.stringify(alerted))}catch(e){}
      showOverlay(k);notify(k);return}}
}
function icsText(){
  const l=loc(),out=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//wird-omar//ar//EN','CALSCALE:GREGORIAN'];
  const z=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d+/,'');
  const base=nowD();base.setHours(12,0,0,0);
  for(let i=0;i<30;i++){const d=new Date(base.getTime()+i*864e5),t=calcTimes(d,l.lat,l.lng);
    for(const k of FIVE){out.push('BEGIN:VEVENT','UID:wird-'+i+'-'+k+'@wird-omar','DTSTAMP:'+z(new Date()),'DTSTART:'+z(t[k]),'DTEND:'+z(new Date(t[k].getTime()+10*60000)),'SUMMARY:قوم صلي - '+NAMES[k],'BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:قوم صلي - '+NAMES[k],'TRIGGER:PT0S','END:VALARM','END:VEVENT')}}
  out.push('END:VCALENDAR');return out.join('\r\n')}
document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t||!t.dataset.act)return;const a=t.dataset.act;
  if(a==='ovdone')closeOv();
  else if(false){const k=ov&&ov.dataset.k;closeOv();st.snooze={k,at:Date.now()+fakeOff+5*60000};save();toast('هفكّرك بعد ٥ دقايق')}
  else if(a==='test'){showOverlay(nextPrayer(nowD()).k,true)}
  else if(a==='notif'){if(!('Notification' in window)){toast('المتصفح ده مش بيدعم الإشعارات. على آيفون ضيف التطبيق للشاشة الرئيسية الأول');return}
    const p=await Notification.requestPermission();if(p==='granted')notify(nextPrayer(nowD()).k);render(true)}
  else if(a==='geo'){if(!navigator.geolocation){toast('الموقع مش متاح');return}
    navigator.geolocation.getCurrentPosition(p=>{st.loc={lat:+p.coords.latitude.toFixed(4),lng:+p.coords.longitude.toFixed(4),name:'موقعك الحالي'};save();if(localStorage.getItem('wird.push'))syncPush();render(true)},()=>toast('ما قدرتش أحدد موقعك. هنكمل بالقاهرة'),{timeout:10000})}
  else if(a==='cairo'){delete st.loc;save();if(localStorage.getItem('wird.push'))syncPush();render(true)}
  else if(a==='pushon'){
    if(!('Notification' in window)||!('PushManager' in window)){toast('على آيفون ضيف التطبيق للشاشة الرئيسية الأول وافتحه منها');return}
    const p=await Notification.requestPermission();if(p!=='granted'){toast('لازم تسمح بالإشعارات');return}
    const r=await syncPush(true);const m=document.getElementById('pushmsg');
    if(r===true){toast('تمام، التنبيه شغال وهو مقفول');if(m)m.textContent='التنبيه وهو مقفول مفعّل ✓'}else{toast('ما اشتغلش، جرّب تاني بعد شوية');if(m)m.textContent='حصلت مشكلة في التفعيل. تأكد إن التطبيق مضاف للشاشة الرئيسية وجرّب تاني.'}}
  else if(a==='adhantog'){st.adhanOff=!st.adhanOff;save();render(true)}
  else if(a==='ovadhan'){playAdhan();if(t)t.hidden=true}
  else if(a==='permyes'){
    if(!('Notification' in window)){const d=document.querySelector('.perm-steps');if(d){d.hidden=false;d.innerHTML=permStepsHtml()}return}
    const p=await Notification.requestPermission();
    if(p==='granted'){const r=await syncPush(true);setPermSeen();closePerm();toast(r===true?'تمام، هينبهك وقت الصلاة':'الإشعارات اتفعّلت، بس السيرفر ما ردّش. جرّب من تبويب المواقيت');render(true)}
    else{setPermSeen();const d=document.querySelector('.perm-steps');if(d){d.hidden=false;d.innerHTML=permStepsHtml()}toast('الإشعارات مرفوضة — اتبع الخطوات اللي تحت')}
  }
  else if(a==='permlater'){setPermSeen();closePerm();toast('تمام. تقدر تفعّلها في أي وقت من تبويب المواقيت')}
  else if(a==='fix'){
    if(!('Notification' in window)){toast('المتصفح ده مش بيدعم الإشعارات');return}
    let p=Notification.permission;
    if(p==='default')p=await Notification.requestPermission();
    if(p!=='granted'){toast('الإشعارات لسه مرفوضة. فعّلها من إعدادات المتصفح (الخطوات تحت)');render(true);return}
    const r=await syncPush(true);
    toast(r===true?'تمام، التنبيهات اتفعّلت':'الإشعارات شغالة بس السيرفر ما ردّش. جرّب تاني');
    render(true)
  }
  else if(a==='donate'){
    try{location.href='tel:'+encodeURIComponent('*9*7#')}catch(e){}
    setTimeout(()=>toast('لو ما فتحش: اطلب *9*7# من لوحة الاتصال واكتب الرقم'),1500)
  }
  else if(a==='doncopy'){
    const n='01092621246';
    try{await navigator.clipboard.writeText(n);toast('الرقم اتنسخ: '+n)}
    catch(e){const x=document.createElement('textarea');x.value=n;x.style.position='fixed';x.style.opacity='0';document.body.appendChild(x);x.select();try{document.execCommand('copy');toast('الرقم اتنسخ: '+n)}catch(_){toast('الرقم: '+n)}x.remove()}
  }
  else if(a==='doncontact'){saveVcf()}
  else if(a==='saltog'){const S=salSt();S.on=!S.on;lastSal=Date.now();save();if(localStorage.getItem('wird.push'))syncPush();if(S.on&&'Notification' in window&&Notification.permission==='default')Notification.requestPermission();render(true)}
  else if(a==='salmin'){const S=salSt();S.min=+t.dataset.m;lastSal=Date.now();save();if(localStorage.getItem('wird.push'))syncPush();render(true)}
  else if(a==='salics'){const b=new Blob([salIcs()],{type:'text/calendar'});const u=URL.createObjectURL(b);const x=document.createElement('a');x.href=u;x.download='salawat.ics';document.body.appendChild(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
  else if(a==='saltest'){salShow();if(document.hidden===false){}}
  else if(a==='ics'){const b=new Blob([icsText()],{type:'text/calendar'});const u=URL.createObjectURL(b);const x=document.createElement('a');x.href=u;x.download='mawaqeet-salah.ics';document.body.appendChild(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}
});
setInterval(tick,1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)tick()});
window.__calc=calcTimes;window.__salIcs=salIcs;

const VIEWS={hifz:vHifz,times:vTimes,wudu:vWudu,prayer:vPrayer,duas:vDuas,about:vAbout};
const SUBS={hifz:'ورد اليوم من القرآن',times:'مواقيت الصلاة والتنبيه',wudu:'صفة الوضوء',prayer:'صفة الصلاة',duas:'أدعية بالصوت',about:'المصادر والتثبيت'};
async function render(keepScroll){
  const y=window.scrollY;
  view.innerHTML=await VIEWS[route]();
  $('#sub').textContent=SUBS[route];
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.tab===route));
  window.scrollTo(0,keepScroll?y:0);
}
function go(r){if(!VIEWS[r])r='hifz';route=r;stopAudio();if(location.hash!=='#/'+r)history.replaceState(null,'','#/'+r);render()}

/* ---------- events ---------- */
document.addEventListener('click',async e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.tab)return go(t.dataset.tab);
  if(t.dataset.play){return playList(JSON.parse(t.dataset.play),t,+t.dataset.reps||1)}
  if(t.dataset.own)return playOwn(t.dataset.own,t);
  if(t.dataset.cmp)return compare(t.dataset.cmp,JSON.parse(t.dataset.urls),t);
  const a=t.dataset.act;if(!a)return;
  if(a==='rec'){if(await startRec(t.dataset.key))render(true)}
  else if(a==='recstop'){stopRec()}
  else if(a==='recdel'){if(t.dataset.sure){await recDel(t.dataset.key);render(true)}else{t.dataset.sure=1;t.textContent='اضغط للتأكيد';setTimeout(()=>{if(t.isConnected){delete t.dataset.sure;t.textContent='حذف'}},3000)}}
  else if(a==='done'){const i=+t.dataset.i;st.done[i]=today();st.extra=false;viewIdx=null;save();toast('بارك الله فيك. تم حفظ اليوم');render()}
  else if(a==='undone'){delete st.done[+t.dataset.i];save();render(true)}
  else if(a==='go'){viewIdx=+t.dataset.i;render()}
  else if(a==='extra'){st.extra=true;viewIdx=null;save();render()}
  else if(a==='pr'){prayerSel=+t.dataset.i;seqIdx=0;render(true)}
  else if(a==='snext'){seqIdx++;stopAudio();render()}
  else if(a==='sprev'){seqIdx--;stopAudio();render()}
});
window.addEventListener('hashchange',()=>{const r=location.hash.replace('#/','');if(r&&r!==route)go(r)});

/* ---------- boot ---------- */
async function boot(){
  try{
    const [q,d,r]=await Promise.all(['d_quran.json','d_duas.json','d_refs.json'].map(u=>fetch(u).then(x=>x.json())));
    Q=q;DUAS=d;REFS=r;DM=Object.fromEntries(d.map(x=>[x.id,x]));buildPlan();
    if(st.pv!==2){st.done={};st.extra=false;st.pv=2;save();try{recKeys().then(k=>k.forEach(x=>recDel(x)))}catch(e){}}
  }catch(e){view.innerHTML='<div class="card">تعذّر تحميل البيانات. افتح التطبيق مرة واحدة مع الإنترنت.</div>';return}
  const r=location.hash.replace('#/','');route=VIEWS[r]?r:'hifz';
  const m=location.search.match(/day=(\d+)/);if(m)viewIdx=Math.min(+m[1],PLAN.length-1);
  render();
  const ad=(location.search.match(/[?&]adhan=([a-z]+)/)||[])[1];
  if(ad&&NAMES[ad]){
    try{history.replaceState(null,'',location.pathname+(location.hash||''))}catch(e){}
    alerted[nowD().toDateString()+ad]=1;
    setTimeout(()=>showOverlay(ad),250);
  }else if(('Notification' in window)&&Notification.permission==='default'&&Date.now()-permSeen()>3*864e5){
    setTimeout(showPerm,1200);
  }
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').then(reg=>{
      const chk=()=>{try{reg.update()}catch(e){}};
      setInterval(chk,60*60*1000);
      document.addEventListener('visibilitychange',()=>{if(!document.hidden)chk()});
      const watch=nw=>{if(!nw)return;nw.addEventListener('statechange',()=>{if(nw.state==='installed'&&navigator.serviceWorker.controller)updBanner()})};
      watch(reg.installing);
      reg.addEventListener('updatefound',()=>watch(reg.installing));
      if(reg.waiting&&navigator.serviceWorker.controller)updBanner();
      if(localStorage.getItem('wird.push')&&('Notification' in window)&&Notification.permission==='granted'){syncPush().catch(()=>{})}
    }).catch(()=>{});
    navigator.serviceWorker.addEventListener('message',ev=>{
      const k=ev.data&&ev.data.adhan;
      if(k&&NAMES[k]){alerted[nowD().toDateString()+k]=1;showOverlay(k)}
    });
  }
}
boot();
})();
