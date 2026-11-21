/* Ekspor jawaban chat (Markdown) ke Word (.docx) atau Excel (.xlsx, dari tabel). */
const D=require('docx');
const {Book}=require('./xlsx-lite');
const strip=t=>String(t).replace(/\*\*([^*\n]+?)\*\*/g,'$1').replace(/(^|[\s(])\*([^*\s][^*\n]*?[^*\s]|[^*\s])\*(?=$|[\s.,;:!?)])/g,'$1$2').replace(/`([^`\n]+)`/g,'$1').replace(/\[([^\]\n]+)\]\([^)\s]+\)/g,'$1').trim();
const runs=(t,base={})=>{const out=[],re=/(\*\*[^*\n]+?\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)|(?:^|(?<=[\s(]))\*[^*\s][^*\n]*?[^*\s]\*(?=$|[\s.,;:!?)]))/g;let last=0,m;
 while((m=re.exec(t))){if(m.index>last)out.push(new D.TextRun({text:t.slice(last,m.index),...base}));const x=m[0];
  if(x.startsWith('**'))out.push(new D.TextRun({text:x.slice(2,-2),...base,bold:true}));
  else if(x[0]=='`')out.push(new D.TextRun({text:x.slice(1,-1),...base,font:'Consolas'}));
  else if(x[0]=='[')out.push(new D.TextRun({text:x.match(/^\[([^\]]+)\]/)[1],...base}));
  else out.push(new D.TextRun({text:x.slice(1,-1),...base,italics:true}));last=re.lastIndex}
 if(last<t.length)out.push(new D.TextRun({text:t.slice(last),...base}));return out.length?out:[new D.TextRun({text:t,...base})]};
const li=x=>x.match(/^(\s*)([-*•·▪+]|\d{1,3}[.)])\s+(.*)$/),blank=x=>!x.trim(),
 sep=x=>/^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?\s*$/.test(x),cells=x=>x.trim().replace(/^\||\|$/g,'').split('|').map(c=>c.trim());
const lines=md=>String(md).replace(/\r\n?/g,'\n').replace(/\t/g,'    ').split('\n');
/* semua tabel Markdown di teks -> [{rows:[[...]]}] */
function tables(md){const L=lines(md),out=[];for(let i=0;i<L.length;i++){if(L[i].trim().startsWith('|')&&i+1<L.length&&sep(L[i+1])){const r=[];while(i<L.length&&L[i].trim().startsWith('|')){if(!sep(L[i]))r.push(cells(L[i]).map(strip));i++}out.push(r);i--}}return out}
async function docx(md,title='Jawaban Asisten PROPER'){
 const L=lines(md),ch=[],num=[];let i=0,n=0;
 const P=(o)=>new D.Paragraph(o);
 ch.push(P({heading:D.HeadingLevel.TITLE,children:[new D.TextRun({text:title})],spacing:{after:200}}));
 while(i<L.length){const x=L[i];let m;
  if(blank(x)){i++;continue}
  if(/^\s*```/.test(x)){i++;while(i<L.length&&!/^\s*```/.test(L[i]))ch.push(P({children:[new D.TextRun({text:L[i++],font:'Consolas',size:20})],shading:{type:D.ShadingType.CLEAR,fill:'F1F1F4'}}));i++;continue}
  if(m=x.match(/^\s*(#{1,4})\s+(.*?)\s*#*\s*$/)){ch.push(P({heading:[null,D.HeadingLevel.HEADING_1,D.HeadingLevel.HEADING_2,D.HeadingLevel.HEADING_3,D.HeadingLevel.HEADING_4][m[1].length],children:runs(m[2]),spacing:{before:240,after:100}}));i++;continue}
  if(/^\s*([-*_])(\s*\1){2,}\s*$/.test(x)){ch.push(P({border:{bottom:{style:D.BorderStyle.SINGLE,size:6,color:'BBBBBB',space:1}},children:[]}));i++;continue}
  if(/^\s*>/.test(x)){while(i<L.length&&/^\s*>/.test(L[i]))ch.push(P({children:runs(L[i++].replace(/^\s*>\s?/,'')),indent:{left:360},border:{left:{style:D.BorderStyle.SINGLE,size:12,color:'8839EF',space:8}}}));continue}
  if(x.trim().startsWith('|')&&i+1<L.length&&sep(L[i+1])){const r=[];while(i<L.length&&L[i].trim().startsWith('|')){if(!sep(L[i]))r.push(cells(L[i]));i++}
   const w=Math.max(...r.map(a=>a.length));
   ch.push(new D.Table({width:{size:100,type:D.WidthType.PERCENTAGE},rows:r.map((a,k)=>new D.TableRow({tableHeader:k==0,children:Array.from({length:w},(_,c)=>new D.TableCell({shading:k==0?{type:D.ShadingType.CLEAR,fill:'E7E0F8'}:undefined,margins:{top:60,bottom:60,left:100,right:100},children:[P({children:runs(a[c]||'',k==0?{bold:true}:{})})]}))}))}));ch.push(P({children:[]}));continue}
  if(li(x)){const it=[];while(i<L.length){const y=L[i];if(blank(y)){let j=i;while(j<L.length&&blank(L[j]))j++;if(j<L.length&&li(L[j])){i=j;continue}break}
    const q=li(y);if(q){it.push({ind:q[1].length,ord:/\d/.test(q[2]),t:q[3]});i++;continue}
    if(/^\s{2,}\S/.test(y)&&it.length){it[it.length-1].t+=' '+y.trim();i++;continue}break}
   const st=[];let ref=null,prev=null;
   for(const z of it){while(st.length&&z.ind<st[st.length-1])st.pop();if(!st.length||z.ind>st[st.length-1])st.push(z.ind);const level=Math.min(st.length-1,3);
    if(z.ord){if(!ref||prev!=='o'){ref='n'+(n++);num.push({reference:ref,levels:[0,1,2,3].map(l=>({level:l,format:D.LevelFormat.DECIMAL,text:'%'+(l+1)+'.',alignment:D.AlignmentType.START,style:{paragraph:{indent:{left:540+l*360,hanging:300}}}}))})}ch.push(P({children:runs(z.t),numbering:{reference:ref,level}}));prev='o'}
    else{ch.push(P({children:runs(z.t),bullet:{level}}));prev='b'}}
   continue}
  const c=[];while(i<L.length&&!blank(L[i])&&!/^\s*(#{1,4}\s|```|>)/.test(L[i])&&!li(L[i])&&!(L[i].trim().startsWith('|')&&i+1<L.length&&sep(L[i+1])))c.push(L[i++]);
  if(!c.length)c.push(L[i++]);
  ch.push(P({children:c.flatMap((t,k)=>k?[new D.TextRun({text:'',break:1}),...runs(t)]:runs(t)),spacing:{after:140,line:300}}))}
 const doc=new D.Document({creator:'PROPER Hub',title,styles:{default:{document:{run:{font:'Calibri',size:22}}}},numbering:{config:num},sections:[{properties:{page:{margin:{top:1134,bottom:1134,left:1247,right:1247}}},children:ch}]});
 return D.Packer.toBuffer(doc)}
async function xlsx(md,title='Tabel Asisten PROPER'){
 const T=tables(md);if(!T.length)throw Object.assign(Error('Jawaban ini tidak berisi tabel untuk diekspor ke Excel.'),{status:400});
 const b=new Book(),H=b.style({b:1,fill:'E7E0F8',border:1,v:'center',wrap:1}),C=b.style({border:1,v:'top',wrap:1});
 T.forEach((r,k)=>{const s=b.sheet('Tabel '+(k+1)),w=Math.max(...r.map(a=>a.length));s.landscape=true;
  for(let c=1;c<=w;c++)s.width(c,Math.min(60,Math.max(12,...r.map(a=>String(a[c-1]||'').length+2))));
  r.forEach((a,ri)=>a.forEach((v,ci)=>{const num=/^-?\d+([.,]\d+)?$/.test(v)&&ri>0;s.set(ri+1,ci+1,num?parseFloat(v.replace(',','.')):v,ri==0?H:C)}))});
 return b.toBuffer()}
module.exports={docx,xlsx,tables};
