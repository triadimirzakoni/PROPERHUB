"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// ../mahal/claude-mahal/lib/docx-engine.ts
var docx_engine_exports = {};
__export(docx_engine_exports, {
  editDocx: () => editDocx,
  outlineDocx: () => outlineDocx
});
module.exports = __toCommonJS(docx_engine_exports);
var import_jszip = __toESM(require("jszip"));

// ../mahal/claude-mahal/lib/xml-mini.ts
var decodeMap = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
var decodeXml = (s) => s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g, (m, e) => {
  if (e[0] !== "#") return decodeMap[e];
  const code = e[1] === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
  try {
    return String.fromCodePoint(code);
  } catch {
    return m;
  }
});
var escText = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
var escAttr = (s) => escText(s).replace(/"/g, "&quot;");
var XElement = class _XElement {
  constructor(name, attrs = []) {
    this.name = name;
    this.attrs = attrs;
  }
  name;
  attrs;
  kind = "el";
  parent = null;
  children = [];
  attr(n) {
    return this.attrs.find((a) => a[0] === n)?.[1];
  }
  setAttr(n, v) {
    const a = this.attrs.find((x) => x[0] === n);
    if (a) a[1] = v;
    else this.attrs.push([n, v]);
    return this;
  }
  removeAttr(n) {
    this.attrs = this.attrs.filter((a) => a[0] !== n);
    return this;
  }
  kids(name) {
    return this.children.filter((c) => c.kind === "el" && (!name || c.name === name));
  }
  get(name) {
    return this.kids(name)[0];
  }
  descendants(name) {
    const out = [];
    const walk = (e) => {
      for (const c of e.children) if (c.kind === "el") {
        if (c.name === name) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  text() {
    return this.children.map((c) => c.kind === "text" ? c.text : "").join("");
  }
  setText(s) {
    this.children.forEach((c) => {
      c.parent = null;
    });
    this.children = s === "" ? [] : [{ kind: "text", text: s, parent: this }];
    return this;
  }
  place(n, index) {
    if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
    n.parent = this;
    this.children.splice(Math.min(index, this.children.length), 0, n);
    return n;
  }
  append(n) {
    this.place(n, this.children.length);
    return n;
  }
  prepend(n) {
    this.place(n, 0);
    return n;
  }
  insertBefore(ref, n) {
    if (ref === n) return n;
    if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
    this.place(n, this.children.indexOf(ref));
    return n;
  }
  insertAfter(ref, n) {
    if (ref === n) return n;
    if (n.parent) n.parent.children = n.parent.children.filter((c) => c !== n);
    this.place(n, this.children.indexOf(ref) + 1);
    return n;
  }
  remove() {
    if (this.parent) {
      this.parent.children = this.parent.children.filter((c) => c !== this);
      this.parent = null;
    }
    return this;
  }
  clone() {
    const copy = new _XElement(this.name, this.attrs.map((a) => [a[0], a[1]]));
    for (const c of this.children) {
      if (c.kind === "el") copy.append(c.clone());
      else if (c.kind === "text") copy.append({ kind: "text", text: c.text, parent: null });
      else copy.append({ kind: "raw", raw: c.raw, parent: null });
    }
    return copy;
  }
  cloneShallow() {
    return new _XElement(this.name, this.attrs.map((a) => [a[0], a[1]]));
  }
};
function el(name, attrs = {}, kids = []) {
  const e = new XElement(name, Object.entries(attrs));
  kids.forEach((k) => e.append(k));
  return e;
}
function parseXml(xml) {
  const root = new XElement("#root");
  let cur = root;
  const re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<\/([^\s>]+)\s*>|<([^\s/>!?]+)((?:\s+[^\s=/>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g;
  let m;
  let last = 0;
  while (m = re.exec(xml)) {
    if (m.index !== last) throw new Error("XML tidak valid.");
    last = re.lastIndex;
    const [full, cdata, closeName, openName, attrStr, selfClose, text] = m;
    if (text !== void 0) cur.append({ kind: "text", text: decodeXml(text), parent: null });
    else if (cdata !== void 0) cur.append({ kind: "text", text: cdata, parent: null });
    else if (closeName !== void 0) {
      if (cur.name !== closeName || !cur.parent) throw new Error("XML tidak valid (tag penutup tidak cocok).");
      cur = cur.parent;
    } else if (openName !== void 0) {
      const e = new XElement(openName);
      const ar = /([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
      let a;
      while (a = ar.exec(attrStr ?? "")) e.attrs.push([a[1], decodeXml(a[2] ?? a[3] ?? "")]);
      cur.append(e);
      if (!selfClose) cur = e;
    } else cur.append({ kind: "raw", raw: full, parent: null });
  }
  if (last !== xml.length || cur !== root) throw new Error("XML tidak valid.");
  return root;
}
function serializeXml(n) {
  if (n.kind === "text") return escText(n.text);
  if (n.kind === "raw") return n.raw;
  const inner = n.children.map(serializeXml).join("");
  if (n.name === "#root") return inner;
  const attrs = n.attrs.map(([k, v]) => ` ${k}="${escAttr(v)}"`).join("");
  return n.children.length ? `<${n.name}${attrs}>${inner}</${n.name}>` : `<${n.name}${attrs}/>`;
}
function walkAll(root, fn) {
  const walk = (e) => {
    for (const c of e.children) if (c.kind === "el") {
      fn(c);
      walk(c);
    }
  };
  walk(root);
}

// ../mahal/claude-mahal/lib/docx-engine.ts
var RPR_ORDER = ["rStyle", "rFonts", "b", "bCs", "i", "iCs", "caps", "smallCaps", "strike", "dstrike", "outline", "shadow", "emboss", "imprint", "noProof", "snapToGrid", "vanish", "webHidden", "color", "spacing", "w", "kern", "position", "sz", "szCs", "highlight", "u", "effect", "bdr", "shd", "fitText", "vertAlign", "rtl", "cs", "em", "lang", "eastAsianLayout", "specVanish", "oMath"].map((n) => `w:${n}`);
var PPR_ORDER = ["pStyle", "keepNext", "keepLines", "pageBreakBefore", "framePr", "widowControl", "numPr", "suppressLineNumbers", "pBdr", "shd", "tabs", "suppressAutoHyphens", "kinsoku", "wordWrap", "overflowPunct", "topLinePunct", "autoSpaceDE", "autoSpaceDN", "bidi", "adjustRightInd", "snapToGrid", "spacing", "ind", "contextualSpacing", "mirrorIndents", "suppressOverlap", "jc", "textDirection", "textAlignment", "textboxTightWrap", "outlineLvl", "divId", "cnfStyle", "rPr", "sectPr", "pPrChange"].map((n) => `w:${n}`);
var WRAPPERS = /* @__PURE__ */ new Set(["w:hyperlink", "w:ins", "w:smartTag", "w:sdt", "w:sdtContent", "w:fldSimple", "w:customXml", "w:dir", "w:bdo"]);
var TEXTISH = /* @__PURE__ */ new Set(["w:t", "w:tab", "w:br", "w:cr", "w:noBreakHyphen"]);
var snip = (s, n = 160) => s.length > n ? `${s.slice(0, n)}\u2026` : s;
var twips = (pt) => String(Math.round(pt * 20));
async function open(buf) {
  const zip = await import_jszip.default.loadAsync(buf);
  const file = zip.file("word/document.xml");
  if (!file) throw new Error("Bukan file .docx yang valid (word/document.xml tidak ada).");
  const root = parseXml(await file.async("string"));
  const docEl = root.kids("w:document")[0];
  const body = docEl?.get("w:body");
  if (!body) throw new Error("Struktur dokumen tidak dikenali.");
  const inTextBox = (p) => {
    for (let n = p.parent; n; n = n.parent) if (n.name === "w:txbxContent") return true;
    return false;
  };
  const paras = body.descendants("w:p").filter((p) => !inTextBox(p));
  const tables = body.descendants("w:tbl");
  const cellLabel = /* @__PURE__ */ new Map();
  tables.forEach((tbl, t) => tbl.kids("w:tr").forEach((tr, r) => tr.kids("w:tc").forEach((tc, c) => {
    for (const p of tc.kids("w:p")) cellLabel.set(p, `T${t + 1} R${r + 1}C${c + 1}`);
  })));
  const styleById = /* @__PURE__ */ new Map();
  const styleByName = /* @__PURE__ */ new Map();
  const sf = zip.file("word/styles.xml");
  if (sf) {
    const sroot = parseXml(await sf.async("string"));
    for (const s of sroot.descendants("w:style")) {
      if (s.attr("w:type") !== "paragraph") continue;
      const id = s.attr("w:styleId");
      const name = s.get("w:name")?.attr("w:val");
      if (!id) continue;
      styleById.set(id, name ?? id);
      styleByName.set(id.toLowerCase(), id);
      if (name) styleByName.set(name.toLowerCase(), id);
    }
  }
  let maxId = 0;
  walkAll(root, (e) => {
    const v = Number(e.attr("w:id"));
    if (Number.isFinite(v)) maxId = Math.max(maxId, v);
  });
  return { zip, root, body, paras, tables, cellLabel, styleById, styleByName, maxId };
}
var runItems = (run) => run.kids().filter((k) => k.name !== "w:rPr");
function itemText(it) {
  switch (it.name) {
    case "w:t":
      return it.text();
    case "w:tab":
      return "	";
    case "w:br":
    case "w:cr":
      return "\n";
    case "w:noBreakHyphen":
      return "-";
    default:
      return "";
  }
}
var runText = (run) => runItems(run).map(itemText).join("");
function ownRuns(p) {
  const out = [];
  const walk = (n) => {
    for (const c of n.kids()) {
      if (c.name === "w:r") out.push(c);
      else if (WRAPPERS.has(c.name)) walk(c);
    }
  };
  walk(p);
  return out;
}
function spansOf(p) {
  let pos = 0;
  return ownRuns(p).map((run) => {
    const len = runText(run).length;
    const s = { run, start: pos, end: pos + len };
    pos += len;
    return s;
  });
}
var paraText = (p) => ownRuns(p).map(runText).join("");
function makeT(text, name = "w:t") {
  const t = el(name, { "xml:space": "preserve" });
  t.setText(text);
  return t;
}
function makeTextItems(text) {
  return text.split(/(\n|\t)/).filter((s) => s !== "").map((s) => s === "\n" ? el("w:br") : s === "	" ? el("w:tab") : makeT(s));
}
function splitRun(run, k) {
  const right = run.cloneShallow();
  const rpr = run.get("w:rPr");
  if (rpr) right.append(rpr.clone());
  let acc = 0;
  for (const it of runItems(run)) {
    const len = itemText(it).length;
    if (acc >= k) right.append(it);
    else if (acc + len > k) {
      const s = it.text();
      it.setText(s.slice(0, k - acc));
      it.setAttr("xml:space", "preserve");
      right.append(makeT(s.slice(k - acc)));
    }
    acc += len;
  }
  run.parent.insertAfter(run, right);
  return right;
}
function ensureBoundary(p, offset) {
  for (const s of spansOf(p)) if (s.start < offset && offset < s.end) {
    splitRun(s.run, offset - s.start);
    return;
  }
}
function setChild(parent, order, name, attrs = {}) {
  const node = el(name, attrs);
  const existing = parent.get(name);
  if (existing) {
    parent.insertBefore(existing, node);
    existing.remove();
    return node;
  }
  const idx = order.indexOf(name);
  const next = parent.kids().find((k) => {
    const i = order.indexOf(k.name);
    return i !== -1 && i > idx;
  });
  if (next) parent.insertBefore(next, node);
  else parent.append(node);
  return node;
}
function ensureRPr(run) {
  let r = run.get("w:rPr");
  if (!r) {
    r = el("w:rPr");
    run.prepend(r);
  }
  return r;
}
function ensurePPr(p) {
  let r = p.get("w:pPr");
  if (!r) {
    r = el("w:pPr");
    p.prepend(r);
  }
  return r;
}
function trackEl(c, name) {
  return el(name, { "w:id": String(c.nextId++), "w:author": c.author, "w:date": c.date });
}
function markParagraph(c, p, kind) {
  const rpr = ensurePPr(p).get("w:rPr") ?? setChild(ensurePPr(p), PPR_ORDER, "w:rPr");
  rpr.append(trackEl(c, kind));
}
function climbOutOfIns(run, p) {
  let ref = run;
  while (ref.parent && ref.parent !== p && ref.parent.name === "w:ins") ref = ref.parent;
  return ref;
}
function insertAt(p, node, spans, start, anchor) {
  if (anchor) {
    anchor.parent.insertAfter(anchor, node);
    return;
  }
  const withText = spans.filter((s) => s.end > s.start);
  const prev = withText.filter((s) => s.end <= start).pop();
  const next = withText.find((s) => s.start >= start);
  if (prev) {
    const ref = climbOutOfIns(prev.run, p);
    ref.parent.insertAfter(ref, node);
  } else if (next) {
    const ref = climbOutOfIns(next.run, p);
    ref.parent.insertBefore(ref, node);
  } else p.append(node);
}
function replaceRange(c, p, start, end, text) {
  ensureBoundary(p, start);
  if (end !== start) ensureBoundary(p, end);
  const spans = spansOf(p);
  const target = spans.filter((s) => s.end > s.start && s.start >= start && s.end <= end);
  const withText = spans.filter((s) => s.end > s.start);
  const fmt = target[0]?.run ?? withText.filter((s) => s.end <= start).pop()?.run ?? withText.find((s) => s.start >= end)?.run;
  const newRun = () => {
    const r = el("w:r");
    const rp = fmt?.get("w:rPr")?.clone();
    if (rp) r.append(rp);
    makeTextItems(text).forEach((i) => r.append(i));
    return r;
  };
  if (c.track) {
    let anchor = null;
    for (const s of target) {
      const del = trackEl(c, "w:del");
      s.run.parent.insertBefore(s.run, del);
      del.append(s.run);
      s.run.kids().filter((k) => k.name === "w:t").forEach((t) => {
        t.name = "w:delText";
        t.setAttr("xml:space", "preserve");
      });
      anchor = del;
    }
    if (text) {
      const ins = trackEl(c, "w:ins");
      ins.append(newRun());
      insertAt(p, ins, spans, start, anchor);
    }
    return;
  }
  if (target.length) {
    const [first, ...rest] = target;
    runItems(first.run).filter((i) => TEXTISH.has(i.name)).forEach((i) => i.remove());
    makeTextItems(text).forEach((i) => first.run.append(i));
    if (!text && runItems(first.run).length === 0) first.run.remove();
    for (const s of rest) {
      runItems(s.run).filter((i) => TEXTISH.has(i.name)).forEach((i) => i.remove());
      if (runItems(s.run).length === 0) s.run.remove();
    }
  } else if (text) insertAt(p, newRun(), spans, start, null);
}
function applyRunProps(run, o) {
  const rpr = ensureRPr(run);
  const toggle = (name, on, extra) => {
    if (on === void 0) return;
    setChild(rpr, RPR_ORDER, name, on ? {} : { "w:val": "0" });
    if (extra) setChild(rpr, RPR_ORDER, extra, on ? {} : { "w:val": "0" });
  };
  toggle("w:b", o.bold, "w:bCs");
  toggle("w:i", o.italic, "w:iCs");
  toggle("w:strike", o.strike);
  if (o.underline !== void 0) setChild(rpr, RPR_ORDER, "w:u", { "w:val": o.underline ? "single" : "none" });
  if (o.color) setChild(rpr, RPR_ORDER, "w:color", { "w:val": o.color.replace("#", "").toUpperCase() });
  if (o.fontSize) {
    const hp = String(Math.round(o.fontSize * 2));
    setChild(rpr, RPR_ORDER, "w:sz", { "w:val": hp });
    setChild(rpr, RPR_ORDER, "w:szCs", { "w:val": hp });
  }
  if (o.highlight) setChild(rpr, RPR_ORDER, "w:highlight", { "w:val": o.highlight });
  if (o.fontName) setChild(rpr, RPR_ORDER, "w:rFonts", { "w:ascii": o.fontName, "w:hAnsi": o.fontName, "w:cs": o.fontName, "w:eastAsia": o.fontName });
}
var hasRunProps = (o) => [o.bold, o.italic, o.underline, o.strike, o.color, o.fontSize, o.highlight, o.fontName].some((v) => v !== void 0);
function applyParaProps(p, o) {
  const ppr = ensurePPr(p);
  if (o.align) {
    const map = { left: "left", center: "center", right: "right", justify: "both" };
    if (!map[o.align]) throw new Error(`align tidak dikenal: ${o.align}`);
    setChild(ppr, PPR_ORDER, "w:jc", { "w:val": map[o.align] });
  }
  if (o.spacingBefore !== void 0 || o.spacingAfter !== void 0 || o.lineSpacing !== void 0) {
    const sp = ppr.get("w:spacing") ?? setChild(ppr, PPR_ORDER, "w:spacing");
    if (o.spacingBefore !== void 0) sp.setAttr("w:before", twips(o.spacingBefore));
    if (o.spacingAfter !== void 0) sp.setAttr("w:after", twips(o.spacingAfter));
    if (o.lineSpacing !== void 0) {
      sp.setAttr("w:line", String(Math.round(o.lineSpacing * 240)));
      sp.setAttr("w:lineRule", "auto");
    }
  }
  if (o.indentLeft !== void 0 || o.firstLine !== void 0) {
    const ind = ppr.get("w:ind") ?? setChild(ppr, PPR_ORDER, "w:ind");
    if (o.indentLeft !== void 0) {
      ind.setAttr("w:left", String(Math.round(o.indentLeft * 567)));
      ind.removeAttr("w:start");
    }
    if (o.firstLine !== void 0) {
      ind.setAttr("w:firstLine", String(Math.round(o.firstLine * 567)));
      ind.removeAttr("w:hanging");
    }
  }
}
var hasParaProps = (o) => [o.align, o.spacingBefore, o.spacingAfter, o.lineSpacing, o.indentLeft, o.firstLine].some((v) => v !== void 0);
function resolveStyle(c, style) {
  const id = c.styleByName.get(style.trim().toLowerCase());
  if (id) return id;
  const names = [...new Set(c.styleById.values())].slice(0, 30).join(", ");
  throw new Error(`Style "${style}" tidak ada di dokumen. Style paragraf yang tersedia: ${names || "(tidak ada)"}`);
}
function setParaStyle(c, p, style) {
  const id = resolveStyle(c, style);
  setChild(ensurePPr(p), PPR_ORDER, "w:pStyle", { "w:val": id });
}
var label = (c, i, p) => `P${i}${c.cellLabel.get(p) ? ` (${c.cellLabel.get(p)})` : ""}`;
function P(c, i) {
  if (i === void 0 || !Number.isInteger(i)) throw new Error("index paragraf wajib diisi.");
  const p = c.paras[i];
  if (!p) throw new Error(`Paragraf P${i} tidak ada (rentang 0..${c.paras.length - 1}).`);
  if (c.deleted.has(p)) throw new Error(`P${i} sudah dihapus pada operasi sebelumnya.`);
  return p;
}
function T(c, o) {
  const tbl = c.tables[(o.table ?? 0) - 1];
  if (!tbl) throw new Error(`Tabel T${o.table} tidak ada (jumlah tabel: ${c.tables.length}).`);
  return tbl;
}
function findHits(text, find, matchCase) {
  const hay = matchCase ? text : text.toLowerCase();
  const needle = matchCase ? find : find.toLowerCase();
  const hits = [];
  let from = 0;
  while (needle && (from = hay.indexOf(needle, from)) !== -1) {
    hits.push(from);
    from += needle.length;
  }
  return hits;
}
function replaceInPara(c, p, o) {
  if (!o.find) throw new Error("find wajib diisi.");
  const hits = findHits(paraText(p), o.find, o.matchCase !== false);
  const chosen = o.occurrence ? hits.slice(o.occurrence - 1, o.occurrence) : hits;
  for (const h of [...chosen].reverse()) replaceRange(c, p, h, h + o.find.length, o.replace ?? "");
  return chosen.length;
}
function guardRewrite(p) {
  const hasDrawing = p.descendants("w:drawing").length + p.descendants("w:pict").length + p.descendants("w:object").length > 0;
  const hasField = p.descendants("w:fldChar").length + p.descendants("w:fldSimple").length > 0;
  if (hasDrawing) throw new Error("Paragraf ini berisi gambar/objek. Pakai replaceText agar gambar tidak hilang.");
  if (hasField) throw new Error("Paragraf ini berisi field (mis. daftar isi/nomor halaman). Pakai replaceText.");
}
function blankParagraphLike(tpl, text) {
  const np = el("w:p");
  const tpr = tpl?.get("w:pPr");
  if (tpr) {
    const pr = tpr.clone();
    pr.get("w:sectPr")?.remove();
    pr.get("w:pPrChange")?.remove();
    pr.get("w:rPr")?.kids().filter((k) => k.name === "w:ins" || k.name === "w:del").forEach((k) => k.remove());
    np.append(pr);
  }
  const run = el("w:r");
  const rp = tpl && ownRuns(tpl)[0]?.get("w:rPr")?.clone();
  if (rp) run.append(rp);
  makeTextItems(text).forEach((i) => run.append(i));
  np.append(run);
  return np;
}
function setCellText(c, tc, text) {
  const ps = tc.kids("w:p");
  const p = ps[0];
  if (!p) {
    tc.append(blankParagraphLike(void 0, text));
    return;
  }
  guardRewrite(p);
  replaceRange(c, p, 0, paraText(p).length, text);
  if (!c.track) ps.slice(1).forEach((x) => x.remove());
}
function clearParagraph(p, text) {
  const rpr = ownRuns(p)[0]?.get("w:rPr")?.clone();
  p.kids().filter((k) => k.name !== "w:pPr").forEach((k) => k.remove());
  if (!text) return;
  const r = el("w:r");
  if (rpr) r.append(rpr);
  makeTextItems(text).forEach((i) => r.append(i));
  p.append(r);
}
function apply(c, o) {
  switch (o.op) {
    case "replaceText": {
      const p = P(c, o.index);
      const n = replaceInPara(c, p, o);
      if (!n) throw new Error(`"${o.find}" tidak ditemukan di P${o.index}. Isi P${o.index} sekarang: "${snip(paraText(p), 200)}"`);
      c.changes.push({ where: label(c, o.index, p), before: n > 1 ? `${o.find} (\xD7${n})` : o.find, after: o.replace ?? "" });
      return;
    }
    case "replaceAll": {
      if (!o.find) throw new Error("find wajib diisi.");
      let total = 0;
      c.paras.forEach((p, i) => {
        if (c.deleted.has(p)) return;
        const n = replaceInPara(c, p, { ...o, occurrence: void 0 });
        if (n) {
          total += n;
          c.changes.push({ where: label(c, i, p), before: n > 1 ? `${o.find} (\xD7${n})` : o.find, after: o.replace ?? "" });
        }
      });
      if (!total) throw new Error(`"${o.find}" tidak ditemukan di dokumen.`);
      return;
    }
    case "setParagraphText": {
      const p = P(c, o.index);
      if (o.text === void 0) throw new Error("text wajib diisi.");
      guardRewrite(p);
      const before = paraText(p);
      replaceRange(c, p, 0, before.length, o.text);
      c.changes.push({ where: label(c, o.index, p), before: snip(before, 200), after: snip(o.text, 200) });
      return;
    }
    case "insertParagraph": {
      if (o.afterIndex === void 0 || o.text === void 0) throw new Error("afterIndex dan text wajib diisi (afterIndex -1 = awal dokumen).");
      const anchor = o.afterIndex === -1 ? null : P(c, o.afterIndex);
      const tpl = P(c, o.likeIndex ?? (o.afterIndex === -1 ? 0 : o.afterIndex));
      const np = blankParagraphLike(tpl, o.text);
      if (o.style) setParaStyle(c, np, o.style);
      if (c.track) {
        const run = np.kids("w:r")[0];
        const ins = trackEl(c, "w:ins");
        np.insertBefore(run, ins);
        ins.append(run);
        markParagraph(c, np, "w:ins");
      }
      const key = anchor ?? "start";
      const ref = c.cursors.get(key) ?? anchor;
      if (ref) ref.parent.insertAfter(ref, np);
      else {
        const first = c.body.kids().find((k) => k.name === "w:p" || k.name === "w:tbl");
        if (first) c.body.insertBefore(first, np);
        else c.body.prepend(np);
      }
      c.cursors.set(key, np);
      c.changes.push({ where: o.afterIndex === -1 ? "awal dokumen" : `setelah ${label(c, o.afterIndex, anchor)}`, before: "(baru)", after: snip(o.text, 200) });
      return;
    }
    case "deleteParagraph": {
      const p = P(c, o.index);
      const before = paraText(p);
      if (p.get("w:pPr")?.get("w:sectPr")) throw new Error("Paragraf ini membawa pengaturan section/halaman; tidak aman dihapus.");
      const cell = p.parent?.name === "w:tc" ? p.parent : null;
      if (cell && cell.kids("w:p").length === 1) {
        replaceRange(c, p, 0, before.length, "");
      } else if (c.track) {
        for (const s of spansOf(p)) {
          const del = trackEl(c, "w:del");
          s.run.parent.insertBefore(s.run, del);
          del.append(s.run);
          s.run.kids().filter((k) => k.name === "w:t").forEach((t) => {
            t.name = "w:delText";
          });
        }
        markParagraph(c, p, "w:del");
      } else {
        p.remove();
        c.deleted.add(p);
      }
      c.changes.push({ where: label(c, o.index, p), before: snip(before, 200), after: "(dihapus)" });
      return;
    }
    case "setStyle": {
      const p = P(c, o.index);
      if (!o.style) throw new Error("style wajib diisi.");
      setParaStyle(c, p, o.style);
      c.changes.push({ where: label(c, o.index, p), before: "(style lama)", after: `style: ${o.style}` });
      return;
    }
    case "formatText": {
      const p = P(c, o.index);
      if (!hasRunProps(o)) throw new Error("Tidak ada properti format (bold, italic, underline, strike, color, fontSize, highlight, fontName).");
      const text = paraText(p);
      if (!text) throw new Error("Paragraf kosong.");
      let ranges = [[0, text.length]];
      if (o.find) {
        const hits = findHits(text, o.find, o.matchCase !== false);
        const chosen = o.occurrence ? hits.slice(o.occurrence - 1, o.occurrence) : hits;
        if (!chosen.length) throw new Error(`"${o.find}" tidak ditemukan di P${o.index}. Isi P${o.index} sekarang: "${snip(text, 200)}"`);
        ranges = chosen.map((h) => [h, h + o.find.length]);
      }
      for (const [s, e] of [...ranges].reverse()) {
        ensureBoundary(p, s);
        ensureBoundary(p, e);
        spansOf(p).filter((x) => x.end > x.start && x.start >= s && x.end <= e).forEach((x) => applyRunProps(x.run, o));
      }
      const desc = ["bold", "italic", "underline", "strike", "color", "fontSize", "highlight", "fontName"].filter((k) => o[k] !== void 0).map((k) => `${k}=${o[k]}`).join(", ");
      c.changes.push({ where: label(c, o.index, p), before: o.find ?? "(seluruh paragraf)", after: `format: ${desc}` });
      return;
    }
    case "setParagraphFormat": {
      const p = P(c, o.index);
      if (!hasParaProps(o)) throw new Error("Tidak ada properti paragraf (align, spacingBefore, spacingAfter, lineSpacing, indentLeft, firstLine).");
      applyParaProps(p, o);
      c.changes.push({ where: label(c, o.index, p), before: "(format paragraf)", after: ["align", "spacingBefore", "spacingAfter", "lineSpacing", "indentLeft", "firstLine"].filter((k) => o[k] !== void 0).map((k) => `${k}=${o[k]}`).join(", ") });
      return;
    }
    case "setCell": {
      const tbl = T(c, o);
      const tr = tbl.kids("w:tr")[(o.row ?? 0) - 1];
      const tc = tr?.kids("w:tc")[(o.col ?? 0) - 1];
      if (!tc) throw new Error(`Sel T${o.table} R${o.row}C${o.col} tidak ada.`);
      if (o.text === void 0) throw new Error("text wajib diisi.");
      const before = tc.kids("w:p").map(paraText).join(" ");
      setCellText(c, tc, o.text);
      c.changes.push({ where: `T${o.table} R${o.row}C${o.col}`, before: snip(before), after: snip(o.text) });
      return;
    }
    case "addTableRow": {
      const tbl = T(c, o);
      const rows = tbl.kids("w:tr");
      const at = o.afterRow ?? rows.length;
      const src = rows[at - 1];
      if (!src) throw new Error(`Baris ${at} tidak ada di T${o.table}.`);
      const copy = src.clone();
      copy.get("w:trPr")?.kids().filter((k) => k.name === "w:tblHeader").forEach((k) => k.remove());
      copy.kids("w:tc").forEach((tc, i) => {
        const ps = tc.kids("w:p");
        ps.slice(1).forEach((x) => x.remove());
        if (ps[0]) clearParagraph(ps[0], o.cells?.[i] ?? "");
        else tc.append(blankParagraphLike(void 0, o.cells?.[i] ?? ""));
      });
      src.parent.insertAfter(src, copy);
      c.changes.push({ where: `T${o.table} setelah baris ${at}`, before: "(baru)", after: snip((o.cells ?? []).join(" | ")) || "(baris kosong)" });
      return;
    }
    case "deleteTableRow": {
      const tbl = T(c, o);
      const rows = tbl.kids("w:tr");
      const tr = rows[(o.row ?? 0) - 1];
      if (!tr) throw new Error(`Baris ${o.row} tidak ada di T${o.table}.`);
      if (rows.length === 1) throw new Error("Tidak bisa menghapus satu-satunya baris tabel.");
      const before = tr.kids("w:tc").map((tc) => tc.kids("w:p").map(paraText).join(" ")).join(" | ");
      tr.descendants("w:p").forEach((p) => c.deleted.add(p));
      tr.remove();
      c.changes.push({ where: `T${o.table} baris ${o.row}`, before: snip(before), after: "(dihapus)" });
      return;
    }
    case "insertTable": {
      if (o.afterIndex === void 0 || !o.rows?.length) throw new Error("afterIndex dan rows wajib diisi.");
      const anchor = P(c, o.afterIndex);
      const cols = Math.max(...o.rows.map((r) => r.length));
      const w = Math.floor(9e3 / cols);
      const border = (n) => el(n, { "w:val": "single", "w:sz": "4", "w:space": "0", "w:color": "808080" });
      const tbl = el("w:tbl", {}, [
        el("w:tblPr", {}, [el("w:tblW", { "w:w": "5000", "w:type": "pct" }), el("w:tblBorders", {}, ["w:top", "w:left", "w:bottom", "w:right", "w:insideH", "w:insideV"].map(border))]),
        el("w:tblGrid", {}, Array.from({ length: cols }, () => el("w:gridCol", { "w:w": String(w) })))
      ]);
      o.rows.forEach((row, r) => {
        const tr = el("w:tr");
        for (let i = 0; i < cols; i++) {
          const p = el("w:p");
          const run = el("w:r");
          if (r === 0 && o.header !== false) run.append(el("w:rPr", {}, [el("w:b")]));
          makeTextItems(row[i] ?? "").forEach((x) => run.append(x));
          p.append(run);
          tr.append(el("w:tc", {}, [el("w:tcPr", {}, [el("w:tcW", { "w:w": String(w), "w:type": "dxa" })]), p]));
        }
        tbl.append(tr);
      });
      const ref = c.cursors.get(anchor) ?? anchor;
      anchor.parent.insertAfter(ref, tbl);
      anchor.parent.insertAfter(tbl, el("w:p"));
      c.changes.push({ where: `setelah ${label(c, o.afterIndex, anchor)}`, before: "(baru)", after: `tabel ${o.rows.length}\xD7${cols}` });
      return;
    }
    default:
      throw new Error(`Operasi tidak dikenal: ${o.op}`);
  }
}
async function editDocx(buf, ops, opts = {}) {
  const d = await open(buf);
  const c = {
    zip: d.zip,
    root: d.root,
    body: d.body,
    paras: d.paras,
    tables: d.tables,
    cellLabel: d.cellLabel,
    styleById: d.styleById,
    styleByName: d.styleByName,
    track: Boolean(opts.track),
    author: opts.author || "Claude Mahal",
    date: (/* @__PURE__ */ new Date()).toISOString().replace(/\.\d{3}Z$/, "Z"),
    nextId: d.maxId + 1e3,
    deleted: /* @__PURE__ */ new Set(),
    cursors: /* @__PURE__ */ new Map(),
    changes: []
  };
  const failed = [];
  let applied = 0;
  for (const o of ops) {
    try {
      apply(c, o);
      applied++;
    } catch (e) {
      failed.push({ op: `${o.op}${o.index !== void 0 ? ` P${o.index}` : ""}`, reason: e instanceof Error ? e.message : String(e) });
    }
  }
  const warnings = [];
  if (c.track && ops.some((o) => ["addTableRow", "deleteTableRow", "insertTable", "setStyle", "formatText", "setParagraphFormat"].includes(o.op))) {
    warnings.push("Operasi tabel, style, dan format tidak dicatat sebagai tracked changes (hanya perubahan teks dan paragraf).");
  }
  const xml = serializeXml(d.root);
  parseXml(xml);
  d.zip.file("word/document.xml", xml);
  const buffer = await d.zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  return { buffer, applied, failed, changes: c.changes, warnings };
}
async function outlineDocx(buf, range = {}, maxChars = 1e5) {
  const d = await open(buf);
  const lines = [];
  const tdesc = d.tables.map((t, i) => `T${i + 1}: ${t.kids("w:tr").length} baris \xD7 ${Math.max(0, ...t.kids("w:tr").map((r) => r.kids("w:tc").length))} kolom`);
  lines.push(`Dokumen Word: ${d.paras.length} paragraf (P0..P${d.paras.length - 1}), ${d.tables.length} tabel${tdesc.length ? ` (${tdesc.join("; ")})` : ""}. Paragraf kosong tidak ditampilkan.`);
  const from = range.from ?? 0;
  const to = range.to ?? d.paras.length - 1;
  let size = 0;
  for (let i = from; i <= Math.min(to, d.paras.length - 1); i++) {
    const p = d.paras[i];
    const text = paraText(p);
    const flags = [p.descendants("w:drawing").length + p.descendants("w:pict").length ? "\u27E6gambar\u27E7" : "", p.descendants("w:fldChar").length + p.descendants("w:fldSimple").length ? "\u27E6field\u27E7" : ""].filter(Boolean).join(" ");
    if (!text && !flags) continue;
    const sid = p.get("w:pPr")?.get("w:pStyle")?.attr("w:val");
    const sname = sid ? d.styleById.get(sid) ?? sid : "";
    const meta = [`P${i}`, d.cellLabel.get(p), sname && sname !== "Normal" ? sname : ""].filter(Boolean).join(" \xB7 ");
    const line = `[${meta}] ${text}${flags ? ` ${flags}` : ""}`;
    size += line.length;
    if (size > maxChars) {
      lines.push(`\u2026[dipotong di P${i}; panggil inspectFile dengan from/to untuk bagian berikutnya]`);
      break;
    }
    lines.push(line);
  }
  return lines.join("\n");
}
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  editDocx,
  outlineDocx
});
