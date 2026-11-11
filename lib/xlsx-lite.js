/* Penulis XLSX mini (tanpa dependensi selain jszip): gaya sel, merge, lebar kolom, angka/teks.
   Dipakai untuk tabel Hasil Absolut supaya format (header berwarna, border, merge) mengikuti template. */
const JSZip=require('jszip');
const esc=s=>String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const colName=n=>{let s='';while(n>0){const m=(n-1)%26;s=String.fromCharCode(65+m)+s;n=(n-m-1)/26|0}return s};
const ref=(r,c)=>colName(c)+r;
class Sheet{
 constructor(name){this.name=String(name).replace(/[\[\]:*?\/\\]/g,' ').slice(0,31)||'Sheet';this.cells=new Map();this.merges=[];this.widths={};this.heights={};this.textNums=false;this.landscape=true}
 set(r,c,v,s=0){this.cells.set(r+','+c,{v,s})}
 merge(r1,c1,r2,c2,s){if(r1==r2&&c1==c2)return;this.merges.push(ref(r1,c1)+':'+ref(r2,c2));if(s!=null)for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)if(!this.cells.has(r+','+c))this.set(r,c,null,s)}
 width(c,w){this.widths[c]=w}
 height(r,h){this.heights[r]=h}
 xml(){
  let maxR=1,maxC=1;for(const k of this.cells.keys()){const[r,c]=k.split(',').map(Number);if(r>maxR)maxR=r;if(c>maxC)maxC=c}
  const rows=new Map();for(const[k,cell]of this.cells){const[r,c]=k.split(',').map(Number);if(!rows.has(r))rows.set(r,[]);rows.get(r).push([c,cell])}
  let sd='';
  for(const r of[...rows.keys()].sort((a,b)=>a-b)){
   const ht=this.heights[r];sd+=`<row r="${r}"${ht?` ht="${ht}" customHeight="1"`:''}>`;
   for(const[c,{v,s}]of rows.get(r).sort((a,b)=>a[0]-b[0])){
    const a=ref(r,c);
    if(v===null||v===undefined||v==='')sd+=`<c r="${a}" s="${s}"/>`;
    else if(typeof v=='number'&&isFinite(v))sd+=`<c r="${a}" s="${s}"><v>${v}</v></c>`;
    else sd+=`<c r="${a}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(v)}</t></is></c>`}
   sd+='</row>'}
  const cols=Object.keys(this.widths).map(Number).sort((a,b)=>a-b).map(c=>`<col min="${c}" max="${c}" width="${this.widths[c]}" customWidth="1"/>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${ref(maxR,maxC)}"/><sheetViews><sheetView workbookViewId="0" showGridLines="0"/></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols?`<cols>${cols}</cols>`:''}<sheetData>${sd}</sheetData>${this.merges.length?`<mergeCells count="${this.merges.length}">${this.merges.map(m=>`<mergeCell ref="${m}"/>`).join('')}</mergeCells>`:''}<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="${this.landscape?'landscape':'portrait'}" fitToWidth="1" fitToHeight="0"/>${this.textNums?`<ignoredErrors><ignoredError sqref="A1:${ref(maxR,maxC)}" numberStoredAsText="1"/></ignoredErrors>`:''}</worksheet>`}
}
class Book{
 constructor(){this.fonts=['<font><sz val="11"/><name val="Calibri"/></font>'];this.fills=['<fill><patternFill patternType="none"/></fill>','<fill><patternFill patternType="gray125"/></fill>'];this.borders=['<border><left/><right/><top/><bottom/><diagonal/></border>'];this.fmts=[];this.xfs=['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];this.cache=new Map();this.sheets=[]}
 sheet(name){const s=new Sheet(name);this.sheets.push(s);return s}
 _idx(arr,x){let i=arr.indexOf(x);if(i<0){arr.push(x);i=arr.length-1}return i}
 /* d: {font,sz,b,i,color,fill,border,h,v,wrap,fmt} -> indeks gaya */
 style(d){const key=JSON.stringify(d);if(this.cache.has(key))return this.cache.get(key);
  const font=`<font>${d.b?'<b/>':''}${d.i?'<i/>':''}<sz val="${d.sz||11}"/><color rgb="${d.color||'FF000000'}"/><name val="${esc(d.font||'Calibri')}"/></font>`;
  const fill=d.fill?`<fill><patternFill patternType="solid"><fgColor rgb="FF${d.fill}"/><bgColor indexed="64"/></patternFill></fill>`:null;
  const bd=d.border?`<border>${['left','right','top','bottom'].map(k=>`<${k} style="thin"><color rgb="FF000000"/></${k}>`).join('')}<diagonal/></border>`:null;
  let nf=0;if(d.fmt){let i=this.fmts.indexOf(d.fmt);if(i<0){this.fmts.push(d.fmt);i=this.fmts.length-1}nf=164+i}
  const al=(d.h||d.v||d.wrap)?`<alignment${d.h?` horizontal="${d.h}"`:''}${d.v?` vertical="${d.v}"`:''}${d.wrap?' wrapText="1"':''}/>`:'';
  const attrs=`numFmtId="${nf}" fontId="${this._idx(this.fonts,font)}" fillId="${fill?this._idx(this.fills,fill):0}" borderId="${bd?this._idx(this.borders,bd):0}" xfId="0" applyFont="1"${fill?' applyFill="1"':''}${bd?' applyBorder="1"':''}${nf?' applyNumberFormat="1"':''}`;
  this.xfs.push(al?`<xf ${attrs} applyAlignment="1">${al}</xf>`:`<xf ${attrs}/>`);
  const i=this.xfs.length-1;this.cache.set(key,i);return i}
 async toBuffer(){
  const z=new JSZip(),H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  z.file('[Content_Types].xml',H+`<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${this.sheets.map((s,i)=>`<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`);
  z.file('_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>');
  z.file('xl/workbook.xml',H+`<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets>${this.sheets.map((s,i)=>`<sheet name="${esc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('')}</sheets></workbook>`);
  z.file('xl/_rels/workbook.xml.rels',H+`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${this.sheets.map((s,i)=>`<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('')}<Relationship Id="rId${this.sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  z.file('xl/styles.xml',H+`<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${this.fmts.length?`<numFmts count="${this.fmts.length}">${this.fmts.map((f,i)=>`<numFmt numFmtId="${164+i}" formatCode="${esc(f)}"/>`).join('')}</numFmts>`:''}<fonts count="${this.fonts.length}">${this.fonts.join('')}</fonts><fills count="${this.fills.length}">${this.fills.join('')}</fills><borders count="${this.borders.length}">${this.borders.join('')}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`);
  this.sheets.forEach((s,i)=>z.file(`xl/worksheets/sheet${i+1}.xml`,s.xml()));
  return z.generateAsync({type:'nodebuffer',compression:'DEFLATE'})}
}
module.exports={Book,Sheet,colName,ref};
