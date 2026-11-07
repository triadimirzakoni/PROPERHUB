/* dipakai semua halaman alat: tema, tinggi iframe, util */
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const fmt=b=>b>1048576?(b/1048576).toFixed(2)+' MB':(b/1024).toFixed(1)+' KB';
const _ls={};const loadScript=u=>_ls[u]||(_ls[u]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>no(new Error('Gagal memuat pustaka dari CDN. Cek koneksi internet.'));document.head.append(s)}));
const setTheme=t=>{document.documentElement.dataset.theme=t};
setTheme(new URLSearchParams(location.search).get('t')||(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light'));
addEventListener('message',e=>{if(e.data&&e.data.theme)setTheme(e.data.theme)});
const rep=()=>parent.postMessage({tfh:Math.ceil(document.documentElement.getBoundingClientRect().height)+8},'*');
addEventListener('load',()=>{new ResizeObserver(rep).observe(document.body);rep()});
const dl=(blob,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000)};
async function zipAll(files,name){await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js');const z=new JSZip();files.forEach(f=>z.file(f.name,f.blob));dl(await z.generateAsync({type:'blob'}),name)}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
