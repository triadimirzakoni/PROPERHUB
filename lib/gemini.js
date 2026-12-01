/* Panggilan Gemini lewat streaming (SSE).
   - batas "token pertama": kalau model macet/antre, gagal cepat dan pemanggil pindah ke model/key lain
   - thinking dibuat rendah (jawaban jauh lebih cepat); kalau model menolak setelan itu, otomatis diulang tanpa setelan
   - onDelta(teks) dipanggil tiap potongan jawaban supaya bisa ditampilkan bertahap */
const NOTHINK=new Set(),NOWEB=new Set();
const BASE='https://generativelanguage.googleapis.com/v1beta';
const isi=(ms,parts)=>ms.map((m,i)=>({role:m.role=='user'?'user':'model',parts:[{text:m.text},...(i==ms.length-1?parts.map(p=>p.text?{text:p.text}:{inline_data:{mime_type:p.mime,data:p.data}}):[])]}));
const gagal=(msg,o={})=>Object.assign(new Error(msg),o);
async function gemini(o){
 const{key,model,sys,ms,parts=[],json,onDelta,onSources,web,signal:ext,firstMs=35000,idleMs=45000,totalMs=240000,base=BASE}=o;
 const think=o.think===undefined?'low':o.think;
 const useThink=think&&!NOTHINK.has(model),useWeb=!!web&&!NOWEB.has(model),src=new Map();let queries=[];
 const body={system_instruction:{parts:[{text:sys}]},contents:isi(ms,parts),generationConfig:{...(json?{responseMimeType:'application/json'}:{}),...(useThink?{thinkingConfig:{thinkingLevel:think}}:{})},...(useWeb?{tools:[{google_search:{}}]}:{})};
 const ac=new AbortController();let timer,kind='';
 if(ext){if(ext.aborted)throw gagal('dibatalkan',{name:'AbortError',kind:'ext'});ext.addEventListener('abort',()=>{kind='ext';ac.abort()},{once:true})}
 const arm=(ms_,k)=>{clearTimeout(timer);timer=setTimeout(()=>{kind=k;ac.abort()},ms_)};
 const tot=setTimeout(()=>{kind='total';ac.abort()},totalMs);
 let text='';
 try{
  arm(firstMs,'first');
  const res=await fetch(`${base}/models/${model}:streamGenerateContent?alt=sse`,{method:'POST',headers:{'content-type':'application/json','x-goog-api-key':key},body:JSON.stringify(body),signal:ac.signal});
  if(!res.ok){const d=await res.json().catch(()=>({}));throw gagal(d.error?.message||res.statusText,{status:res.status,detail:JSON.stringify(d.error||'')})}
  const dec=new TextDecoder();let buf='';
  for await(const chunk of res.body){
   buf+=dec.decode(chunk,{stream:true});
   let m;while((m=buf.search(/\r?\n\r?\n/))>=0){
    const ev=buf.slice(0,m);buf=buf.slice(m).replace(/^\r?\n\r?\n/,'');
    for(const ln of ev.split(/\r?\n/)){if(!/^data:/.test(ln))continue;
     let d;try{d=JSON.parse(ln.replace(/^data:\s?/,''))}catch(_){continue}
     if(d.error)throw gagal(d.error.message||'Error dari AI',{status:d.error.code});
     if(d.promptFeedback?.blockReason)throw gagal('Permintaan ditolak filter keamanan AI ('+d.promptFeedback.blockReason+').',{status:400,blocked:1});
     const gm=d.candidates?.[0]?.groundingMetadata;if(gm){for(const c of gm.groundingChunks||[])if(c.web?.uri&&!src.has(c.web.uri))src.set(c.web.uri,c.web.title||c.web.uri);for(const q of gm.webSearchQueries||[])if(!queries.includes(q))queries.push(q)}
     const t=(d.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('');
     if(t){text+=t;if(onDelta)onDelta(t)}}
    arm(idleMs,'idle')}}
  if(!text.trim())throw gagal('AI mengembalikan jawaban kosong.',{status:502,kosong:1});
  if(onSources&&src.size)onSources([...src].map(([uri,title])=>({uri,title})),queries);
  return text}
 catch(e){
  if(e.status==400&&/think/i.test((e.message||'')+(e.detail||''))&&useThink&&!text){NOTHINK.add(model);clearTimeout(timer);clearTimeout(tot);return gemini({...o,think:null})}
  /* pencarian web (google_search) gagal sebelum ada jawaban: ulangi tanpa web supaya chat tetap terjawab.
     400/403 = model/project tidak mendukung grounding (diingat); 429 = kuota grounding habis (hanya kali ini) */
  if(useWeb&&!text&&!ac.signal.aborted&&[400,403,429].includes(e.status)){if(e.status!=429)NOWEB.add(model);clearTimeout(timer);clearTimeout(tot);if(o.onNoWeb)o.onNoWeb(model,(e.status?e.status+' ':'')+String(e.message||'').slice(0,140));return gemini({...o,web:false})}
  if(ac.signal.aborted){throw kind=='ext'?gagal('dibatalkan',{name:'AbortError',kind:'ext',partial:text}):gagal(kind=='first'?'AI tidak merespons (token pertama terlalu lama)':'Koneksi AI terhenti',{name:'TimeoutError',kind,partial:text})}
  e.partial=text;throw e}
 finally{clearTimeout(timer);clearTimeout(tot)}}
module.exports={gemini,NOTHINK,NOWEB};
