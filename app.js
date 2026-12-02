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
function buildPlan(){
  PLAN=[];
  Q.forEach(s=>chunkSurah(s).forEach(([a,b],k,arr)=>PLAN.push({s:s.n,name:s.name,a:a+1,b:b+1,total:s.ayahs.length,part:k+1,parts:arr.length})));
  PLAN.forEach((d,i)=>d.i=i);
}
const dayVerses=d=>{const s=Q.find(x=>x.n===d.s);const r=[];for(let a=d.a;a<=d.b;a++)r.push({a,t:s.ayahs[a-1]});return r};
const dayLabel=d=>d.a===d.b?`سورة ${d.name} آية ${n2a(d.a)}`:(d.a===1&&d.b===d.total?`سورة ${d.name} كاملة`:`سورة ${d.name} الآيات ${n2a(d.a)}–${n2a(d.b)}`);
const dayUrls=d=>{const u=[];for(let a=d.a;a<=d.b;a++)u.push(verseUrl(d.s,a));return u};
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
  <div class="quran">${dayVerses(d).map(v=>`<span class="v">${v.t}<span class="vnum">﴿${n2a(v.a)}﴾</span></span>`).join('')}</div>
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
  h+=`<details class="card"><summary>كيف تُحسب كمية اليوم؟</summary><div class="muted">السورة القصيرة جداً (٥ آيات أو أقل) تُحفظ كاملة في يوم. غير ذلك: آية أو آيتان في اليوم، وإذا كانت الآيات قصيرة جداً تزيد إلى ٣ أو ٤. الترتيب: الفاتحة ثم من سورة الناس صعوداً إلى سورة النبأ (جزء عمّ، ${n2a(PLAN.length)} يوماً).</div></details>`;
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
function vAbout(){
  return `<div class="card"><h2>المصادر</h2>
  <p><b>نص القرآن:</b> المصحف برواية حفص (رسم عثماني)، من واجهة <a href="https://alquran.cloud" target="_blank" rel="noopener">alquran.cloud</a> (نسخة Tanzil)، وتمت مطابقة كل الآيات المستخدمة (${n2a(Q.reduce((a,s)=>a+s.ayahs.length,0))} آية) مع <a href="https://quran.com" target="_blank" rel="noopener">api.quran.com</a> بلا فروق في الحروف.</p>
  <p><b>تلاوة الآيات:</b> الشيخ مشاري العفاسي من <a href="https://everyayah.com" target="_blank" rel="noopener">everyayah.com</a> (بث مباشر، يحتاج إنترنت).</p>
  <p><b>الأدعية:</b> «حصن المسلم» للقحطاني. النص والتسجيل الصوتي (بصوت حمد الدريهم) من مستودع <a href="https://github.com/rn0x/Adhkar-json" target="_blank" rel="noopener">rn0x/Adhkar-json</a>. المستودع لا يذكر رخصة صريحة، فالتسجيلات للاستخدام الشخصي. الأدعية المكتوب عليها «مطابَق» قورنت حرفياً مع نص الحديث على <a href="https://sunnah.com" target="_blank" rel="noopener">sunnah.com</a>.</p>
  <p><b>الأحاديث:</b> <a href="https://sunnah.com" target="_blank" rel="noopener">sunnah.com</a>، والروابط بجانب كل خطوة.</p>
  <p><b>عدد الركعات:</b> <a href="https://www.islamweb.net/ar/fatwa/128245/" target="_blank" rel="noopener">إسلام ويب</a>.</p>
  <p class="muted">التطبيق للتعلم والتذكير وليس فتوى. تفاصيل الفقه المختلف فيها لم تُدرج، فاسأل أهل العلم عن مذهبك. تسجيلات صوتك تُحفظ على جهازك فقط ولا تُرسل لأي جهة.</p></div>
  <div class="card"><h3>تثبيت التطبيق</h3><div class="muted">آيفون: زر المشاركة ثم «إضافة إلى الشاشة الرئيسية». أندرويد: قائمة المتصفح ثم «تثبيت التطبيق».</div></div>`;
}
const VIEWS={hifz:vHifz,wudu:vWudu,prayer:vPrayer,duas:vDuas,about:vAbout};
const SUBS={hifz:'ورد اليوم من القرآن',wudu:'صفة الوضوء',prayer:'صفة الصلاة',duas:'أدعية بالصوت',about:'المصادر والتثبيت'};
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
  }catch(e){view.innerHTML='<div class="card">تعذّر تحميل البيانات. افتح التطبيق مرة واحدة مع الإنترنت.</div>';return}
  const r=location.hash.replace('#/','');route=VIEWS[r]?r:'hifz';
  const m=location.search.match(/day=(\d+)/);if(m)viewIdx=Math.min(+m[1],PLAN.length-1);
  render();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
boot();
})();
