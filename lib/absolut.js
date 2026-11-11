/* Tabel Hasil Absolut per aspek: struktur kolom, satuan Rupiah, kolom SDGs, dan format angka (teks titik / angka Excel). */
const {Book}=require('./xlsx-lite');
const SEC={a:'Hasil Absolut Proses Produksi',b:'Hasil Absolut Fasilitas Pendukung Berkaitan dengan Produksi',c:'Hasil Absolut Kegiatan Lain yang Tidak Berkaitan dengan Proses Produksi',d:'Hasil Absolut Berkontribusi ke Comdev'};
const SDG={
 energi:{t:'7.3 Pada tahun 2030, melakukan perbaikan efisiensi energi di tingkat global sebanyak dua kali lipat.',i:'7.3.1 Intensitas energi primer.'},
 emisi:{t:'9.4 Pada tahun 2030, meningkatkan infrastruktur dan retrofit industri agar dapat berkelanjutan, dengan peningkatan efisiensi penggunaan sumberdaya dan adopsi yang lebih baik dari teknologi dan proses industri bersih dan ramah lingkungan, di mana semua negara mengambil tindakan sesuai kemampuan masing-masing.',i:'9.4.1.a Penurunan emisi gas rumah kaca sektor industri.'},
 air:{t:'6.4 Pada tahun 2030, secara signifikan meningkatkan efisiensi penggunaan air di semua sektor, dan menjamin penggunaan dan pasokan air tawar yang berkelanjutan untuk mengatasi kelangkaan air, dan secara signifikan mengurangi jumlah orang yang menderita akibat kelangkaan air.',i:'6.4.1 Perubahan efisiensi penggunaan air dari waktu ke waktu.'},
 bpa:{t:'6.3 Pada tahun 2030, meningkatkan kualitas air dengan mengurangi polusi, menghilangkan pembuangan dan meminimalkan pelepasan material dan bahan kimia berbahaya, mengurangi setengah proporsi air limbah yang tidak diolah, dan secara signifikan meningkatkan daur ulang dan penggunaan kembali yang aman secara global.',i:'6.3.1 Proporsi air limbah yang diolah secara aman.'},
 lb3:{t:'12.4 Pada tahun 2020 mencapai pengelolaan bahan kimia dan semua jenis limbah yang ramah lingkungan, di sepanjang siklus hidupnya, sesuai kerangka kerja internasional yang disepakati dan secara signifikan mengurangi pencemaran bahan kimia dan limbah tersebut ke udara, air, dan tanah untuk meminimalkan dampak buruk terhadap kesehatan manusia dan lingkungan.',i:'12.4.2 (a) Limbah B3 yang dihasilkan per kapita; dan (b) Proporsi limbah B3 yang ditangani / diolah berdasarkan jenis penanganannya / pengolahannya.'},
 sampah:{t:'12.5 Pada tahun 2030, secara substansial mengurangi produksi limbah melalui pencegahan, pengurangan, daur ulang, dan penggunaan kembali.',i:'12.5.1.a Jumlah timbulan sampah yang didaur ulang.'}};
/* konfigurasi per jenis tabel; warna/font mengikuti template contoh */
const CFG={
 energi:{sheet:'Energi',fam:'Calibri',sz:11,hdr:'92CDDC',sec:'DAEEF3',tahun:1,cat:null,unit:'GJ',unitHdr:1,satuan:'GJ',sdg:SDG.energi,title:y=>[['TABEL HASIL ABSOLUT PROGRAM EFISIENSI ENERGI FUEL TERMINAL TEGAL '+y,18],['DATA TELAH DIVERIFIKASI PT SUCOFINDO (PERSERO)',12]]},
 emisi:{sheet:'Emisi',fam:'Times New Roman',sz:11,hdr:'C4D79B',sec:'D8E4BC',tahun:0,cat:'Kategori',unitHdr:0,kat:'GRK',satuan:'Ton CO2e',sdg:SDG.emisi,title:y=>[['Data Telah Diverifikasi PT SUCOFINDO (PERSERO)',11,0],['Tabel Hasil Absolut Kegiatan Penurunan Emisi',12]]},
 air:{sheet:'Air',fam:'Calibri',sz:11,hdr:'FABF8F',sec:'FCD5B4',tahun:1,cat:null,unit:'m3',unitHdr:1,satuan:'M3',sdg:SDG.air,title:y=>[]},
 bpa:{sheet:'BPA',fam:'Times New Roman',sz:11,hdr:'8DB3E2',sec:'DCE6F1',tahun:0,cat:null,unitHdr:0,satuan:'Ton',sdg:SDG.bpa,title:y=>[['Hasil Absolut & Penghematan Anggaran',12]]},
 lb3:{sheet:'LB3',fam:'Times New Roman',sz:11,hdr:'DA9694',sec:'F2DCDB',tahun:0,cat:'Jenis Limbah',unit:'Ton',unitHdr:1,satuan:'Ton',sdg:SDG.lb3,title:y=>[['Tabel Absolut Kegiatan Pengurangan Limbah B3',12]]},
 sampah:{sheet:'Sampah',fam:'Times New Roman',sz:12,hdr:'B2A1C7',sec:'CCC0D9',tahun:1,cat:'Jenis Sampah',unit:'Ton',unitHdr:1,satuan:'Ton',sdg:SDG.sampah,title:y=>[['DATA TELAH DIVERIFIKASI PT SUCOFINDO (PERSERO)',12,0],['TABEL HASIL ABSOLUT PROGRAM PENGURANGAN DAN PEMANFAATAN SAMPAH FUEL TERMINAL TEGAL '+y,12]]},
 nonb3:{sheet:'Non B3',fam:'Times New Roman',sz:11,hdr:'DA9694',sec:'F2DCDB',tahun:0,cat:'Jenis Limbah',unit:'Ton',unitHdr:1,satuan:'Ton',sdg:null,title:y=>[['Tabel Absolut Kegiatan Pengelolaan Limbah Non B3',12]]},
 kehati:{sheet:'Kehati',fam:'Calibri',sz:11,hdr:'C4D79B',sec:'D8E4BC',tahun:1,cat:null,index:1,sdg:null,title:y=>[['Tabel Index Kegiatan Perlindungan Keanekaragaman Hayati',12]]},
 generik:{sheet:'Hasil Absolut',fam:'Calibri',sz:11,hdr:'92CDDC',sec:'DAEEF3',tahun:1,cat:null,unitHdr:0,satuan:'',sdg:null,title:null}};
const kunci=(kode,nama)=>{const t=(kode+' '+nama).toLowerCase();
 if(/kehati|keanekaragaman/.test(t))return'kehati';if(/non[ -]?b3/.test(t))return'nonb3';if(/\blb3\b|limbah b3|pengurangan limbah b3/.test(t))return'lb3';
 if(/air|bpa|pencemar/.test(t))return'air';if(/emisi/.test(t))return'emisi';if(/energi/.test(t)&&!/audit/.test(t))return'energi';if(/sampah/.test(t))return'sampah';return'generik'};
const n0=v=>{if(typeof v=='number')return isFinite(v)?v:0;const s=String(v??'').trim().replace(/\s/g,'');if(!s)return 0;
 const c=s.includes(',')&&s.includes('.')?(s.lastIndexOf(',')>s.lastIndexOf('.')?s.replace(/\./g,'').replace(',','.'):s.replace(/,/g,'')):(/^-?\d{1,3}(\.\d{3}){2,}$/.test(s)?s.replace(/\./g,''):s.replace(',','.'));const x=parseFloat(c);return isFinite(x)?x:0};
const teks=(v,d)=>{if(v!==0&&Math.abs(v)<Math.pow(10,-d)/2){let t=v.toFixed(6).replace(/0+$/,'');const p=t.split('.')[1]||'';return p.length<d?v.toFixed(d):t}return v.toFixed(d)};
/* programs: [{nama,bagian,jenis,baris:[{kategori,satuan,t:{"2027":[abs,ang,hem]}}]}] */
function susunBaris(programs,k,cfg){const out={};
 (programs||[]).forEach(p=>{if(!p||!String(p.nama||'').trim())return;
  let baris=Array.isArray(p.baris)&&p.baris.length?p.baris:[{kategori:p.kategori,satuan:p.satuan,t:p.t||p.tahun}];
  let tipe=cfg===CFG.air?(/bpa|beban|pencemar|polutan|bod|cod|toc|m&l|minyak/i.test(String(p.jenis||''))?'bpa':'air'):'-';
  (out[tipe]=out[tipe]||[]).push({nama:String(p.nama).trim(),bagian:/^[abcd]/i.test(String(p.bagian||''))?String(p.bagian).trim()[0].toLowerCase():'a',baris})});
 return out}
async function buatAbsolut({kode,nama,programs,years,teksTitik=true}){
 const k=kunci(kode,nama),grup=susunBaris(programs,k,CFG[k]==CFG.air?CFG.air:null),book=new Book();
 const daftar=k=='air'?[['air',CFG.air],['bpa',CFG.bpa]]:[['-',{...CFG[k],sheet:k=='generik'?String(nama||'Hasil Absolut').slice(0,31):CFG[k].sheet}]];
 let total=0;
 for(const[tipe,cfg]of daftar){const rows=grup[tipe]||grup['-']||[];if(!rows.length)continue;total+=rows.length;tabel(book,cfg,rows,years,teksTitik,k,nama)}
 if(!total)throw Error('Tidak ada program yang terbaca dari file. Pastikan file berisi rekap absolut per program.');
 return book.toBuffer()}
function tabel(book,cfg,rows,years,teksTitik,k,nama){
 const sh=book.sheet(cfg.sheet);sh.textNums=teksTitik;
 const F=cfg.fam,Z=cfg.sz,idx=!!cfg.index,y0=years[0],yN=years[years.length-1];
 const st=o=>book.style({font:F,sz:Z,...o});
 const H=st({b:1,fill:cfg.hdr,border:1,h:'center',v:'center',wrap:1}),S=st({b:1,fill:cfg.sec,border:1,v:'center'}),SX=st({fill:cfg.sec,border:1}),
  T=st({border:1,h:'left',v:'center',wrap:1}),C=st({border:1,h:'center',v:'center',wrap:1}),
  NA=teksTitik?st({border:1,h:'center',v:'center'}):st({border:1,h:'center',v:'center',fmt:'0.000'}),
  NR=teksTitik?st({border:1,h:'center',v:'center'}):st({border:1,h:'center',v:'center',fmt:'0.00'});
 const hasCat=!!cfg.cat,hasSdg=!!cfg.sdg,hasSat=!idx;
 let c=2;const col={no:c++,nama:c++};if(hasCat)col.cat=c++;if(hasSat)col.sat=c++;if(hasSdg){col.t=c++;col.i=c++}col.y=c;const per=idx?1:3,last=col.y+years.length*per-1;
 sh.width(1,2);sh.width(col.no,6);sh.width(col.nama,50);if(hasCat)sh.width(col.cat,32);if(hasSat)sh.width(col.sat,12);if(hasSdg){sh.width(col.t,48);sh.width(col.i,34)}
 for(let j=col.y;j<=last;j++)sh.width(j,idx?14:((j-col.y)%3==0?15:19));
 let r=2;
 const judul=cfg.title?cfg.title(yN+'-'+y0):[[ 'Tabel Hasil Absolut '+(nama||''),12]];
 judul.forEach(([tx,sz,b])=>{sh.set(r,2,tx,book.style({font:F,sz,b:b===0?0:1}));if(sz>=18)sh.height(r,28);r++});
 const hr=r,hh=cfg.tahun?3:2;
 const span=(key,label)=>{sh.set(hr,col[key],label,H);sh.merge(hr,col[key],hr+hh-1,col[key],H)};
 span('no','No');span('nama','Nama Program');if(hasCat)span('cat',cfg.cat);if(hasSat)span('sat','Satuan');if(hasSdg){span('t','Target SDGs');span('i','Indikator SDGs')}
 const yr=cfg.tahun?hr+1:hr,sr=yr+1;
 if(cfg.tahun){sh.set(hr,col.y,'Tahun',H);sh.merge(hr,col.y,hr,last,H)}
 years.forEach((y,n)=>{const j=col.y+n*per,lab=y+(n==0?'*':'');
  if(idx){sh.set(yr,j,lab,H);sh.set(sr,j,'Index',H)}
  else{sh.set(yr,j,lab,H);sh.merge(yr,j,yr,j+2,H);sh.set(sr,j,cfg.unitHdr&&cfg.unit?`Absolut (${cfg.unit})`:'Absolut',H);sh.set(sr,j+1,'Anggaran (Rp)',H);sh.set(sr,j+2,'Penghematan (Rp)',H)}});
 sh.height(sr,30);r=sr+1;
 let no=0;
 for(const bag of['a','b','c','d']){const rs=rows.filter(x=>x.bagian==bag);if(!rs.length)continue;
  sh.set(r,2,bag+'. '+SEC[bag],S);sh.merge(r,2,r,3,S);for(let j=4;j<=last;j++)sh.set(r,j,null,SX);r++;
  for(const p of rs){no++;const r0=r;
   for(const b of p.baris){
    sh.set(r,col.nama,p.nama,T);
    if(hasCat)sh.set(r,col.cat,String(b.kategori||'').trim()||cfg.kat||'',C);
    if(hasSat)sh.set(r,col.sat,String(b.satuan||'').trim()||cfg.satuan||'',C);
    if(hasSdg){sh.set(r,col.t,cfg.sdg.t,T);sh.set(r,col.i,cfg.sdg.i,T)}
    years.forEach((y,n)=>{const j=col.y+n*per,t=b.t||{},v=Array.isArray(t[y])?t[y]:(t[y]&&typeof t[y]=='object'?[t[y].absolut??t[y].index,t[y].anggaran,t[y].penghematan]:[t[y]]);
     const a=n0(v[0]);sh.set(r,j,teksTitik?teks(a,3):a,NA);
     if(!idx){const g=n0(v[1]),h=n0(v[2]);sh.set(r,j+1,teksTitik?teks(g,2):g,NR);sh.set(r,j+2,teksTitik?teks(h,2):h,NR)}});
    r++}
   sh.set(r0,col.no,no,C);sh.merge(r0,col.no,r-1,col.no,C)}}
 r++;sh.set(r,2,'* Data hingga bulan Juni '+y0+' (telah diverifikasi oleh PT Sucofindo Cabang Semarang)',book.style({font:F,sz:Z,h:'left'}));
 return sh}
module.exports={buatAbsolut,kunci,n0,teks,CFG};
