/* Balapan antar-percobaan AI ("hedged request").
   Mulai kandidat pertama. Kalau belum ada token pertama setelah hedgeMs, ATAU kandidat itu gagal, mulai kandidat berikutnya
   (maks maxPar berjalan bersamaan). Yang pertama mengeluarkan token menang; sisanya dibatalkan.
   Hasilnya: kalau model utama diam/antre, jawaban tetap datang dari model lain tanpa menunggu timeout penuh. */
function hedge({cands,start,hedgeMs=8000,maxPar=3,deadline,onEvent=()=>{},onFail=()=>{},isFatal=()=>false}){
 return new Promise((resolve,reject)=>{
  let idx=0,winner=null,done=false,timer=null,lastErr=null,launched=0;const run=new Map();
  const finish=(fn,v)=>{if(done)return;done=true;clearTimeout(timer);clearTimeout(dl);for(const r of run.values())r.ac.abort();fn(v)};
  const dl=setTimeout(()=>finish(reject,Object.assign(new Error('AI tidak merespons tepat waktu'),{name:'TimeoutError',kind:'deadline'})),Math.max(1000,deadline-Date.now()));
  const arm=()=>{clearTimeout(timer);if(done||winner!==null||idx>=cands.length)return;timer=setTimeout(()=>{if(winner===null&&run.size<maxPar)launch(true);arm()},hedgeMs)};
  const launch=hedged=>{
   if(done||idx>=cands.length)return false;
   const c=cands[idx++],id=launched++,ac=new AbortController(),r={c,ac,t0:Date.now()};run.set(id,r);
   onEvent({t:'start',c,hedged,running:run.size});
   const claim=()=>{if(winner!==null)return winner===id;winner=id;clearTimeout(timer);for(const[k,o]of run)if(k!==id)o.ac.abort();onEvent({t:'win',c,ms:Date.now()-r.t0});return true};
   start(c,{signal:ac.signal,claim}).then(
    v=>{run.delete(id);if(done)return;if(winner===null)winner=id;if(winner===id)finish(resolve,{value:v,cand:c,ms:Date.now()-r.t0,launched})},
    err=>{run.delete(id);if(done)return;
     if(winner===id){finish(reject,err);return}                       /* pemenang putus di tengah jawaban */
     if(err&&err.kind=='ext')return;                                   /* dibatalkan karena kalah balapan */
     lastErr=err;onFail(c,err);
     if(isFatal(err)){finish(reject,err);return}
     if(winner===null){if(run.size==0){if(idx<cands.length){launch(false);arm()}else finish(reject,lastErr)}else arm()}});
   return true};
  if(!cands.length){finish(reject,new Error('Tidak ada kandidat AI yang tersedia'));return}
  launch(false);arm()})}
module.exports={hedge};
