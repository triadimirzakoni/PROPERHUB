require('dotenv').config();
const crypto=require('crypto');
const express=require('express'),multer=require('multer'),Database=require('better-sqlite3'),XLSX=require('xlsx'),mammoth=require('mammoth'),pdf=require('pdf-parse'),fs=require('fs'),path=require('path');
fs.mkdirSync('./data',{recursive:true});
const W=f=>(q,r)=>Promise.resolve(f(q,r)).catch(e=>r.status(e.status&&e.status<600?e.status:500).json({error:e.message}));
const app=express(),up=multer({storage:multer.memoryStorage(),limits:{fileSize:25*1024*1024}}),db=new Database(process.env.DB_PATH||'./data/proper.db');
db.pragma('journal_mode=WAL');db.pragma('foreign_keys=ON');db.pragma('synchronous=NORMAL');
db.exec(fs.readFileSync(path.join(__dirname,'schema.sql'),'utf8'));
const UP=path.join(path.dirname(path.resolve(process.env.DB_PATH||'./data/proper.db')),'uploads');fs.mkdirSync(UP,{recursive:true});
const P=n=>fs.readFileSync(path.join(__dirname,'prompts',n+'.txt'),'utf8');
const D=require('docx');
const YEARS=[2027,2026,2025,2024,2023];
/* ---- pool (API key x model) bergilir + failover + cooldown per kuota ---- */
const KEYS=Object.keys(process.env).filter(k=>/^API_KEY_\d+$/.test(k)&&process.env[k]).sort().map(k=>({v:process.env[k]}));
const L=n=>(process.env[n]||'').split(',').map(s=>s.trim()).filter(Boolean);
const MODELS={hi:L('MODELS_HI').length?L('MODELS_HI'):['gemini-3.8-flash','gemini-3.5-flash-lite','gemini-3.1-flash-lite'],lo:L('MODELS_LO').length?L('MODELS_LO'):['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-3.8-flash']};
const cool=new Map();let rr=0;
const toMidnightPT=()=>{const p=new Date(new Date().toLocaleString('en-US',{timeZone:'America/Los_Angeles'}));return 864e5-(p.getHours()*36e5+p.getMinutes()*6e4+p.getSeconds()*1e3)};
const post=async(url,h,b)=>{const r=await fetch(url,{method:'POST',headers:{'content-type':'application/json',...h},body:JSON.stringify(b)});const d=await r.json().catch(()=>({}));if(!r.ok){const e=Error(d.error?.message||r.statusText);e.status=r.status;e.detail=JSON.stringify(d.error||'');throw e}return d};
const PROV={
 gemini:(key,sys,ms,parts,model,json)=>post(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,{'x-goog-api-key':key},{system_instruction:{parts:[{text:sys}]},...(json?{generationConfig:{responseMimeType:'application/json'}}:{}),contents:ms.map((m,i)=>({role:m.role=='user'?'user':'model',parts:[{text:m.text},...(i==ms.length-1?parts.map(p=>p.text?{text:p.text}:{inline_data:{mime_type:p.mime,data:p.data}}):[])]}))}).then(d=>(d.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('')),
 anthropic:(key,sys,ms,parts,model)=>post('https://api.anthropic.com/v1/messages',{'x-api-key':key,'anthropic-version':'2023-06-01'},{model,max_tokens:8000,system:sys,messages:ms.map((m,i)=>({role:m.role,content:i==ms.length-1&&parts.length?[...parts.map(p=>p.text?{type:'text',text:p.text}:{type:p.mime=='application/pdf'?'document':'image',source:{type:'base64',media_type:p.mime,data:p.data}}),{type:'text',text:m.text}]:m.text}))}).then(d=>d.content.map(c=>c.text||'').join(''))};
/* o.tier: 'hi' = kualitas dulu (3.8 flash, kuota kecil), 'lo' = hemat dulu (flash-lite, kuota besar); o.json = paksa keluaran JSON */
async function ai(sys,ms,parts=[],o={}){
 if(!KEYS.length)throw Error('API key belum diisi di file .env');
 const prov=process.env.PROVIDER||'gemini',models=prov=='gemini'?MODELS[o.tier||'lo']:[process.env.MODEL||'claude-sonnet-5-5'];let err;
 for(const m of models)for(let i=0;i<KEYS.length;i++){const ki=(rr+i)%KEYS.length,id=ki+'|'+m;if((cool.get(id)||0)>Date.now())continue;
  try{const out=await PROV[prov](KEYS[ki].v,sys,ms,parts,m,o.json);rr=ki+1;return out}
  catch(e){err=e;const t=Date.now();
   if(e.status==429)cool.set(id,t+(/per ?day|daily/i.test(e.message+(e.detail||''))?toMidnightPT():65000));
   else if(e.status==404||(e.status==400&&/model/i.test(e.message)))cool.set(id,t+36e5);
   else if([403,500,503,529].includes(e.status))cool.set(id,t+15000);else throw e}}
 throw Error(err&&err.status==429?'Semua slot AI sedang kena limit. Limit per menit pulih sekitar 1 menit, limit harian reset sekitar pukul 15.00 WIB.':(err?err.message:'Semua slot AI sedang tidak tersedia, coba lagi sebentar'))}
const jp=s=>JSON.parse(s.slice(s.search(/[\[{]/),Math.max(s.lastIndexOf(']'),s.lastIndexOf('}'))+1));
/* ---- ekstraksi file; PDF scan dan gambar dibaca (OCR) langsung oleh model multimodal ---- */
async function toParts(files){const o=[];for(const f of files||[]){const n=f.originalname.toLowerCase(),m=f.mimetype;
 if(/\.(xlsx?|csv)$/.test(n)){const wb=XLSX.read(f.buffer);o.push({text:`[File ${f.originalname}]\n`+wb.SheetNames.map(s=>`## Sheet ${s}\n`+XLSX.utils.sheet_to_csv(wb.Sheets[s])).join('\n')})}
 else if(n.endsWith('.docx'))o.push({text:`[File ${f.originalname}]\n`+(await mammoth.extractRawText({buffer:f.buffer})).value});
 else if(m=='application/pdf'||m.startsWith('image/'))o.push({mime:m,data:f.buffer.toString('base64')});
 else o.push({text:`[File ${f.originalname}]\n`+f.buffer.toString('utf8')})}return o}
async function fullText(f){const n=f.originalname.toLowerCase();
 if(n.endsWith('.pdf')){let t=(await pdf(f.buffer)).text||'';if(t.trim().length<200)t=await ai('Transkripsikan seluruh isi dokumen apa adanya (OCR). Balas teks saja.',[{role:'user',text:'Transkripsikan.'}],await toParts([f]));return t}
 return(await toParts([f])).map(p=>p.text||'').join('\n')}
const A=(q,r,n)=>q.user&&q.user.role=='admin'?n():r.status(403).json({error:'Khusus admin'});
const U=(q,r,n)=>q.user?n():r.status(401).json({error:'Silakan masuk terlebih dahulu'});
/* ---- login: password di-hash scrypt, sesi = token acak (hash-nya disimpan di DB), cookie httpOnly ---- */
const sha=t=>crypto.createHash('sha256').update(t).digest('hex'),ck=q=>Object.fromEntries((q.headers.cookie||'').split(/;\s*/).filter(Boolean).map(x=>{const i=x.indexOf('=');return[x.slice(0,i),decodeURIComponent(x.slice(i+1))]}));
const hashPw=(p,salt)=>crypto.scryptSync(p,salt,64).toString('hex'),DAY=864e5;
app.use(express.json());
app.use((q,r,n)=>{q.user=null;const t=ck(q).sid;if(t){q.user=db.prepare('SELECT u.id,u.email,u.name,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?').get(sha(t),Date.now())||null}n()});
const startSession=(r,uid)=>{const t=crypto.randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at) VALUES(?,?,?)').run(sha(t),uid,Date.now()+30*DAY);r.setHeader('Set-Cookie',`sid=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${30*86400}${process.env.NODE_ENV=='production'?'; Secure':''}`)};
const fails=new Map();
app.post('/api/auth/register',W((q,r)=>{const {name,email,password}=q.body||{},e=String(email||'').trim().toLowerCase(),first=!db.prepare('SELECT 1 FROM users LIMIT 1').get();
 if(!first&&process.env.ALLOW_SIGNUP=='false')return r.status(403).json({error:'Pendaftaran akun baru ditutup'});
 if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e))return r.status(400).json({error:'Format email tidak valid'});
 if(String(password||'').length<8)return r.status(400).json({error:'Password minimal 8 karakter'});
 if(db.prepare('SELECT 1 FROM users WHERE email=?').get(e))return r.status(409).json({error:'Email sudah terdaftar'});
 const salt=crypto.randomBytes(16).toString('hex'),role=first||e==(process.env.ADMIN_EMAIL||'').toLowerCase()?'admin':'user',nm=String(name||'').trim().slice(0,60)||e.split('@')[0];
 const id=db.prepare('INSERT INTO users(email,name,pass_salt,pass_hash,role,created_at) VALUES(?,?,?,?,?,?)').run(e,nm,salt,hashPw(password,salt),role,Date.now()).lastInsertRowid;
 startSession(r,id);r.json({user:{id,email:e,name:nm,role}})}));
app.post('/api/auth/login',W((q,r)=>{const {email,password}=q.body||{},e=String(email||'').trim().toLowerCase(),k=q.ip+'|'+e,f=fails.get(k)||{n:0,t:0};
 if(f.n>=5&&Date.now()-f.t<600000)return r.status(429).json({error:'Terlalu banyak percobaan. Coba lagi 10 menit lagi.'});
 const u=db.prepare('SELECT * FROM users WHERE email=?').get(e),ok=u&&crypto.timingSafeEqual(Buffer.from(hashPw(String(password||''),u.pass_salt),'hex'),Buffer.from(u.pass_hash,'hex'));
 if(!ok){fails.set(k,{n:f.n+1,t:Date.now()});return r.status(401).json({error:'Email atau password salah'})}
 fails.delete(k);startSession(r,u.id);r.json({user:{id:u.id,email:u.email,name:u.name,role:u.role}})}));
app.post('/api/auth/logout',W((q,r)=>{const t=ck(q).sid;if(t)db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(t));r.setHeader('Set-Cookie','sid=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');r.json({ok:1})}));
app.get('/api/me',(q,r)=>r.json({user:q.user}));
setInterval(()=>db.prepare('DELETE FROM sessions WHERE expires_at<?').run(Date.now()),36e5);
/* ---- chat: disimpan per akun (chats, messages, attachments) ---- */
function sysFor(mode,aspek,last){let sys=P(mode=='eco'?'eco':mode=='reg'?'reg':'inov');
 if(mode=='reg'){const w=(last.match(/\p{L}{3,}/gu)||[]).slice(0,12).join(' OR ');const c=w?db.prepare('SELECT sumber,isi FROM regulasi_fts WHERE regulasi_fts MATCH ? ORDER BY rank LIMIT 8').all(w):[];return sys+'\n\n# REGULASI (kutipan database)\n'+(c.length?c.map((x,i)=>`[${i+1}] (${x.sumber}) ${x.isi}`).join('\n\n'):'(tidak ada kutipan yang cocok)')}
 const rows=aspek?db.prepare('SELECT * FROM best_practice WHERE aspek LIKE ?').all('%'+aspek+'%'):db.prepare('SELECT * FROM best_practice').all();
 return sys+'\n\n# DATABASE BEST PRACTICE'+(aspek?` (aspek ${aspek})`:' (semua aspek)')+`, ${rows.length} program\n`+(rows.map(x=>`- [${x.aspek} | ${x.perusahaan} | ${x.tahun}] ${x.program}: ${x.deskripsi}`).join('\n').slice(0,120000)||'(kosong)')}
const rmChat=id=>{db.prepare('SELECT path FROM attachments WHERE chat_id=?').all(id).forEach(a=>fs.rmSync(a.path,{force:true}));db.transaction(()=>{db.prepare('DELETE FROM attachments WHERE chat_id=?').run(id);db.prepare('DELETE FROM messages WHERE chat_id=?').run(id);db.prepare('DELETE FROM chats WHERE id=?').run(id)})()};
const own=(q,id)=>db.prepare('SELECT * FROM chats WHERE id=? AND user_id=?').get(+id,q.user.id);
app.get('/api/chats',U,W((q,r)=>r.json(db.prepare('SELECT id,mode,title,updated_at FROM chats WHERE user_id=? ORDER BY updated_at DESC LIMIT 200').all(q.user.id))));
app.get('/api/chats/:id',U,W((q,r)=>{const c=own(q,q.params.id);if(!c)return r.status(404).json({error:'Chat tidak ditemukan'});
 r.json({chat:c,messages:db.prepare('SELECT role,text,created_at FROM messages WHERE chat_id=? ORDER BY id').all(c.id),files:db.prepare('SELECT id,name,size FROM attachments WHERE chat_id=?').all(c.id)})}));
app.patch('/api/chats/:id',U,W((q,r)=>{const c=own(q,q.params.id);if(!c)return r.status(404).json({error:'Chat tidak ditemukan'});db.prepare('UPDATE chats SET title=? WHERE id=?').run(String(q.body.title||'').slice(0,80)||c.title,c.id);r.json({ok:1})}));
app.delete('/api/chats/:id',U,W((q,r)=>{const c=own(q,q.params.id);if(!c)return r.status(404).json({error:'Chat tidak ditemukan'});rmChat(c.id);r.json({ok:1})}));
app.post('/api/chat',U,up.array('files'),W(async(q,r)=>{const {chatId,mode,aspek,text}=JSON.parse(q.body.payload);if(!String(text||'').trim())throw Error('Pesan kosong');
 let chat=chatId?own(q,chatId):null,isNew=false;if(chatId&&!chat)return r.status(404).json({error:'Chat tidak ditemukan'});
 if(!chat&&!['inov','eco','reg'].includes(mode))throw Error('Mode chat tidak dikenal');
 let umid;const now=Date.now();
 db.transaction(()=>{if(!chat){const id=db.prepare('INSERT INTO chats(user_id,mode,title,aspek,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(q.user.id,mode,text.trim().slice(0,40),aspek||'',now,now).lastInsertRowid;chat=db.prepare('SELECT * FROM chats WHERE id=?').get(id);isNew=true}
  umid=db.prepare('INSERT INTO messages(chat_id,role,text,created_at) VALUES(?,?,?,?)').run(chat.id,'user',text,now).lastInsertRowid;
  for(const f of q.files||[]){const dir=path.join(UP,String(q.user.id),String(chat.id));fs.mkdirSync(dir,{recursive:true});const p=path.join(dir,crypto.randomUUID()+path.extname(f.originalname).slice(0,8));fs.writeFileSync(p,f.buffer);db.prepare('INSERT INTO attachments(chat_id,name,mime,size,path) VALUES(?,?,?,?,?)').run(chat.id,f.originalname,f.mimetype,f.size,p)}})();
 try{const hist=db.prepare('SELECT role,text FROM messages WHERE chat_id=? ORDER BY id DESC LIMIT 30').all(chat.id).reverse(),files=db.prepare('SELECT * FROM attachments WHERE chat_id=?').all(chat.id).map(a=>({originalname:a.name,mimetype:a.mime,buffer:fs.readFileSync(a.path)}));
  const reply=await ai(sysFor(chat.mode,aspek??chat.aspek,text),hist,await toParts(files),{tier:chat.mode=='reg'?'lo':'hi'});
  db.transaction(()=>{db.prepare('INSERT INTO messages(chat_id,role,text,created_at) VALUES(?,?,?,?)').run(chat.id,'assistant',reply,Date.now());db.prepare('UPDATE chats SET updated_at=?,aspek=? WHERE id=?').run(Date.now(),aspek??chat.aspek,chat.id)})();
  r.json({chatId:chat.id,title:chat.title,reply})}
 catch(e){if(isNew)rmChat(chat.id);else db.prepare('DELETE FROM messages WHERE id=?').run(umid);throw e}}));
/* ---- smart review ---- */
app.post('/api/review',U,up.array('files'),W(async(q,r)=>{const {aspek,point,hints}=JSON.parse(q.body.payload);
 const o=jp(await ai(P('review'),[{role:'user',text:`Aspek: ${aspek}\nPoin kriteria: ${point}\nPoin yang harus diperiksa:\n${(hints||[]).map(h=>'- '+h).join('\n')||'- (umum)'}`}],await toParts(q.files),{tier:'lo',json:1}));r.json({skor:null,ringkasan:o.ringkasan,temuan:o.temuan||[]})}));
/* ---- narasi simpel: tulis ulang isian, teks yang perlu diupdate berwarna merah (.docx) ---- */
function buildDocx(d){const tr=(t,m,b,z)=>new D.TextRun({text:String(t||''),color:m?'FF0000':undefined,bold:!!b,size:z||20}),pa=rs=>new D.Paragraph({children:rs}),W_=(n)=>({size:n,type:D.WidthType.PERCENTAGE}),cell=(ps,n)=>new D.TableCell({width:W_(n),children:ps});
 const ch=[pa([tr(d.perusahaan,0,1,26)]),pa([tr(d.periode,1,0,22)]),pa([tr(d.aspek,0,1,24)])];
 for(const s of d.sections||[]){ch.push(new D.Paragraph({heading:D.HeadingLevel.HEADING_2,spacing:{before:300},children:[tr(s.judul,0,1,24)]}));
  ch.push(new D.Table({width:W_(100),rows:[new D.TableRow({tableHeader:true,children:['#','Kriteria','Isian Perusahaan','Lampiran'].map((h,i)=>cell([pa([tr(h,0,1)])],[6,30,44,20][i]))}),...(s.rows||[]).map(r=>new D.TableRow({children:[cell([pa([tr(r.no)])],6),cell([pa([tr(r.kriteria)])],30),cell([pa((r.isian||[]).map(x=>tr(x.t,x.m)))],44),cell((r.lampiran||[]).length?r.lampiran.map(l=>pa([tr('- '+l)])):[pa([])],20)]}))]}))}
 return D.Packer.toBuffer(new D.Document({sections:[{children:ch}]}))}
app.post('/api/narasi',U,up.array('files'),W(async(q,r)=>{const d=jp(await ai(P('narasi'),[{role:'user',text:'Proses Matriks Submisi terlampir.'}],await toParts(q.files),{tier:'lo',json:1}));
 r.set({'content-type':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','content-disposition':'attachment; filename="narasi-simpel-2027.docx"'}).send(await buildDocx(d))}));
/* ---- hasil absolut -> excel template ---- */
app.post('/api/absolut',U,up.array('files'),W(async(q,r)=>{const aspek=q.body.aspek||'',kh=/kehati/i.test(aspek);
 const d=jp(await ai(P('absolut'),[{role:'user',text:`Aspek: ${aspek}${kh?' (gunakan index)':''}`}],await toParts(q.files),{tier:'lo',json:1}));
 const head=['Nama Program'];YEARS.forEach(y=>head.push(...(kh?['Index '+y]:['Absolut '+y,'Anggaran '+y,'Penghematan '+y])));
 const rows=(d.programs||[]).map(p=>[p.nama,...YEARS.flatMap(y=>{const v=p.tahun?.[y]||{};return kh?[+v.index||0]:[+v.absolut||0,+v.anggaran||0,+v.penghematan||0]})]);
 const ws=XLSX.utils.aoa_to_sheet([['Aspek '+aspek],head,...rows]),wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,ws,'Hasil Absolut');
 r.set({'content-type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','content-disposition':'attachment; filename="hasil-absolut.xlsx"'}).send(XLSX.write(wb,{type:'buffer',bookType:'xlsx'}))}));
/* ---- admin: best practice & regulasi (drag and drop) ---- */
const ins=db.prepare('INSERT OR IGNORE INTO best_practice(aspek,perusahaan,program,deskripsi,tahun) VALUES(?,?,?,?,?)');
const nk=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k.toLowerCase().replace(/[^a-z]/g,''),v]));
app.post('/api/admin/bestpractice',A,up.array('files'),W(async(q,r)=>{let n=0;
 for(const f of q.files){let rows=[];const x=/\.(xlsx?|csv)$/i.test(f.originalname);
  if(x){const wb=XLSX.read(f.buffer);for(const s of wb.SheetNames){const js=XLSX.utils.sheet_to_json(wb.Sheets[s],{defval:''}).map(nk);if(js[0]&&'aspek' in js[0]&&('program' in js[0]||'namaprogram' in js[0]))rows.push(...js.map(o=>[o.aspek,o.perusahaan||o.namaperusahaan,o.program||o.namaprogram,o.deskripsi||o.deskripsiprogram,+o.tahun||null]))}}
  if(!rows.length){const t=await fullText(f);for(let i=0;i<t.length;i+=14000){const a=jp(await ai(P('parse_bp'),[{role:'user',text:t.slice(i,i+14000)}],[],{tier:'lo',json:1}));rows.push(...a.map(o=>[o.aspek,o.perusahaan,o.program,o.deskripsi,+o.tahun||null]))}}
  db.transaction(()=>rows.forEach(v=>{if(v[2])n+=ins.run(...v.map(z=>z??'')).changes}))()}
 r.json({msg:`${n} program baru masuk ke database`})}));
app.post('/api/admin/regulasi',A,up.array('files'),W(async(q,r)=>{let n=0;const a=db.prepare('INSERT INTO regulasi(sumber,isi) VALUES(?,?)'),b=db.prepare('INSERT INTO regulasi_fts(rowid,isi,sumber) VALUES(?,?,?)');
 for(const f of q.files){const t=(await fullText(f)).replace(/\s+/g,' ');db.transaction(()=>{for(let i=0;i<t.length;i+=1100){const c=t.slice(i,i+1300),id=a.run(f.originalname,c).lastInsertRowid;b.run(id,c,f.originalname);n++}})()}
 r.json({msg:`${n} potongan regulasi tersimpan`})}));
app.get('/api/admin/stats',A,W((q,r)=>r.json({bp:db.prepare('SELECT aspek,COUNT(*) n FROM best_practice GROUP BY aspek').all(),reg:db.prepare('SELECT sumber,COUNT(*) n FROM regulasi GROUP BY sumber').all()})));
app.delete('/api/admin/:t',A,W((q,r)=>{db.exec(q.params.t=='regulasi'?'DELETE FROM regulasi;DELETE FROM regulasi_fts':'DELETE FROM best_practice');r.json({ok:1})}));
/* ---- backup database otomatis (tiap 24 jam, simpan 7 terakhir) ---- */
const bk=async()=>{try{const d=path.join(path.dirname(path.resolve(process.env.DB_PATH||'./data/proper.db')),'backups');fs.mkdirSync(d,{recursive:true});await db.backup(path.join(d,'proper-'+new Date().toISOString().slice(0,10)+'.db'));fs.readdirSync(d).sort().slice(0,-7).forEach(f=>fs.rmSync(path.join(d,f)))}catch(e){console.error('backup gagal',e.message)}};
bk();setInterval(bk,DAY);
app.use(express.static(path.join(__dirname,'public')));
app.listen(process.env.PORT||3000,()=>console.log('PROPER Hub jalan di http://localhost:'+(process.env.PORT||3000)+' | API key terbaca: '+KEYS.length));
