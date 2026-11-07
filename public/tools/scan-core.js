/* dialihbahasakan dari scanEngine.ts, types.ts, pageRange.ts */
                                                     

                                        

                                                                      

                               
                                          
                
                                            
                 
                                                          
                   
                                                      
               
                                              
                 
                                                                
                  
                                                             
                    
                       
                                                                                                      
                         
                                                                               
                     
                                                     
                      
                                          
                      
                   
 

                                                                        

const PRESETS                                   = {
  rapi: {
    noise: 6,
    darken: 4,
    contrast: 8,
    blur: 0,
    warmth: 6,
    skewDeg: 0.3,
    vignette: false,
    colorMode: "color",
    marginSide: "none",
    marginSize: 0,
    renderScale: 2.2,
    jpegQuality: 0.85,
    pageFit: "original",
  },
  klasik: {
    noise: 16,
    darken: 10,
    contrast: 14,
    blur: 0.3,
    warmth: 22,
    skewDeg: 1.1,
    vignette: true,
    colorMode: "grayscale",
    marginSide: "none",
    marginSize: 0,
    renderScale: 2.0,
    jpegQuality: 0.78,
    pageFit: "original",
  },
  hemat: {
    noise: 8,
    darken: 6,
    contrast: 10,
    blur: 0.2,
    warmth: 4,
    skewDeg: 0,
    vignette: false,
    colorMode: "grayscale",
    marginSide: "none",
    marginSize: 0,
    renderScale: 1.5,
    jpegQuality: 0.6,
    pageFit: "original",
  },
  superRealistis: {
    noise: 13,
    darken: 8,
    contrast: 22,
    blur: 0.5,
    warmth: 14,
    skewDeg: 0.8,
    vignette: true,
    colorMode: "grayscale",
    marginSide: "left",
    marginSize: 4,
    renderScale: 2.0,
    jpegQuality: 0.72,
    pageFit: "original",
  },
};

                        
              
               
             
           
                 

                                          

                             
             
             
                                                                                
                     
                                                                                                
                          
                     
                            
                       
                      
                    
                      
                      
                        
 

/**
 * Helper untuk membaca & menulis rentang halaman, misal "1-3, 5, 8-10".
 */

/** Mengubah teks rentang jadi daftar halaman unik yang terurut. Token tidak valid diabaikan. */
function parsePageRanges(input        , maxPage        )           {
  const pages = new Set        ();

  input
    .split(/[,;\s]+/)
    .map((t) => t.trim())
    .filter(Boolean)
    .forEach((token) => {
      const range = token.match(/^(\d+)\s*[-–]\s*(\d+)$/);
      if (range) {
        let from = parseInt(range[1], 10);
        let to = parseInt(range[2], 10);
        if (from > to) [from, to] = [to, from];
        for (let n = Math.max(1, from); n <= Math.min(maxPage, to); n++) {
          pages.add(n);
        }
        return;
      }
      if (/^\d+$/.test(token)) {
        const n = parseInt(token, 10);
        if (n >= 1 && n <= maxPage) pages.add(n);
      }
    });

  return Array.from(pages).sort((a, b) => a - b);
}

/** Mengubah daftar halaman jadi teks ringkas, misal [1,2,3,5] -> "1-3, 5". */
function formatPageRanges(pages          )         {
  const sorted = Array.from(new Set(pages)).sort((a, b) => a - b);
  const parts           = [];
  let i = 0;

  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j++;
    parts.push(j > i ? `${sorted[i]}-${sorted[j]}` : `${sorted[i]}`);
    i = j + 1;
  }

  return parts.join(", ");
}



                                                   
                                            

// pdf.js dan jsPDF hanya boleh jalan di browser (butuh Canvas/DOM),
// jadi selalu di-import secara dinamis dari komponen client, dan
// worker-nya kita arahkan ke CDN supaya tidak perlu konfigurasi
// webpack tambahan untuk ikut membundel worker file.
const PDFJS_VERSION = "3.11.174";

async function getPdfjs(){await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";return pdfjsLib}

                                   
                                                                     
                                                                               
                               
 

/**
 * Menerapkan efek "hasil scan" ke satu canvas: noise sensor, penggelapan
 * ringan, tint kehangatan kertas, opsi grayscale/B&W, dan vignette tepi.
 */
function applyScanEffect(
  canvas                   ,
  settings              
)       {
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return;

  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;

  const noiseAmp = settings.noise;
  const darken = settings.darken;
  const warmth = settings.warmth;
  const mode = settings.colorMode;

  // formula kontras standar: memetakan nilai piksel di sekitar titik
  // tengah (128) supaya area terang/gelap makin terpisah jelas
  const contrastFactor =
    (259 * (settings.contrast + 255)) / (255 * (259 - settings.contrast));

  for (let i = 0; i < data.length; i += 4) {
    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    if (mode === "grayscale" || mode === "bw") {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = g = b = gray;
    }

    if (mode === "bw") {
      const threshold = 150;
      const v = r > threshold ? 255 : 0;
      r = g = b = v;
    } else {
      // noise sensor acak per piksel
      if (noiseAmp > 0) {
        const noise = (Math.random() - 0.5) * noiseAmp;
        r += noise;
        g += noise;
        b += noise;
      }

      // tint kehangatan kertas lama: menambah merah/kuning, mengurangi biru
      if (warmth > 0) {
        r += warmth * 0.5;
        g += warmth * 0.28;
        b -= warmth * 0.35;
      }

      r -= darken;
      g -= darken;
      b -= darken;

      if (settings.contrast !== 0) {
        r = contrastFactor * (r - 128) + 128;
        g = contrastFactor * (g - 128) + 128;
        b = contrastFactor * (b - 128) + 128;
      }
    }

    data[i] = clamp(r);
    data[i + 1] = clamp(g);
    data[i + 2] = clamp(b);
  }

  ctx.putImageData(imageData, 0, 0);

  if (settings.vignette && mode !== "bw") {
    const gradient = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.35,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.72
    );
    gradient.addColorStop(0, "rgba(0,0,0,0)");
    gradient.addColorStop(1, "rgba(0,0,0,0.16)");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
}

/**
 * Memberi blur sangat halus untuk meniru ketidaktajaman optik lensa/sensor
 * scanner asli (dokumen digital biasanya terlalu tajam untuk terlihat
 * seperti hasil scan fisik).
 */
function applyLensBlur(canvas                   , blurPx        )       {
  const temp = document.createElement("canvas");
  temp.width = canvas.width;
  temp.height = canvas.height;
  const tempCtx = temp.getContext("2d");
  const ctx = canvas.getContext("2d");
  if (!tempCtx || !ctx) return;

  tempCtx.drawImage(canvas, 0, 0);
  ctx.filter = `blur(${blurPx}px)`;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(temp, 0, 0);
  ctx.filter = "none";
}

function clamp(v        )         {
  return Math.min(255, Math.max(0, v));
}

/**
 * Menggambar sebuah canvas sumber ke canvas tujuan dengan kemiringan
 * acak ringan, mengisi latar dengan warna kertas supaya sudut yang
 * terekspos akibat rotasi tidak transparan/hitam.
 */
/**
 * Mengecat "alas scanner" di area yang terekspos saat halaman dimiringkan —
 * bukan putih rata, tapi gradasi lembut ala cahaya lid scanner yang tidak
 * merata, plus sedikit noise supaya tidak terlihat digital/flat.
 */
function paintScannerBed(
  ctx                          ,
  width        ,
  height        
)       {
  const gradient = ctx.createLinearGradient(0, 0, width, height);
  gradient.addColorStop(0, "#f6f3ea");
  gradient.addColorStop(0.5, "#efece1");
  gradient.addColorStop(1, "#e6e2d5");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);

  // noise dibuat di kanvas kecil lalu di-scale ke ukuran penuh, supaya
  // tidak perlu loop piksel di resolusi tinggi (berat untuk PDF besar)
  const noiseSize = 48;
  const noiseCanvas = document.createElement("canvas");
  noiseCanvas.width = noiseSize;
  noiseCanvas.height = noiseSize;
  const nctx = noiseCanvas.getContext("2d");
  if (nctx) {
    const imgData = nctx.createImageData(noiseSize, noiseSize);
    for (let i = 0; i < imgData.data.length; i += 4) {
      const v = 128 + (Math.random() - 0.5) * 60;
      imgData.data[i] = v;
      imgData.data[i + 1] = v;
      imgData.data[i + 2] = v;
      imgData.data[i + 3] = 16;
    }
    nctx.putImageData(imgData, 0, 0);
    ctx.drawImage(noiseCanvas, 0, 0, width, height);
  }
}

/**
 * Menggambar bayangan lembut mengikuti bentuk halaman yang dimiringkan,
 * meniru bayangan tipis yang terbentuk karena dokumen fisik sedikit
 * terangkat dari alas scanner.
 */
function paintPageShadow(
  ctx                          ,
  centerX        ,
  centerY        ,
  angle        ,
  pageWidth        ,
  pageHeight        
)       {
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(angle);
  ctx.shadowColor = "rgba(30,28,22,0.30)";
  ctx.shadowBlur = 16;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 4;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-pageWidth / 2, -pageHeight / 2, pageWidth, pageHeight);
  ctx.restore();
}

/**
 * Menyusun halaman di atas "alas scanner": menambahkan margin ekstra di
 * satu sisi (kalau diaktifkan) dan/atau memiringkan halaman (kalau
 * skewDeg > 0), lengkap dengan bayangan lembut mengikuti posisi akhirnya.
 * `angleOverride` dipakai pratinjau real-time supaya sudutnya tidak acak
 * tiap kali slider lain digeser.
 */
function composePageBed(
  source                   ,
  settings              ,
  angleOverride         
)                    {
  const hasSkew = settings.skewDeg > 0;
  const hasMargin = settings.marginSide !== "none" && settings.marginSize > 0;
  if (!hasSkew && !hasMargin) return source;

  const angle =
    angleOverride !== undefined
      ? angleOverride
      : hasSkew
      ? (Math.random() * 2 - 1) * settings.skewDeg * (Math.PI / 180)
      : 0;

  const out = document.createElement("canvas");
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext("2d");
  if (!ctx) return source;

  paintScannerBed(ctx, out.width, out.height);

  // geser posisi dokumen supaya satu sisi menyisakan ruang kosong ala
  // dokumen yang diletakkan agak menepi di kaca scanner
  let dx = 0;
  let dy = 0;
  if (hasMargin) {
    const insetX = (settings.marginSize / 100) * source.width;
    const insetY = (settings.marginSize / 100) * source.height;
    if (settings.marginSide === "left") dx = insetX;
    if (settings.marginSide === "right") dx = -insetX;
    if (settings.marginSide === "top") dy = insetY;
    if (settings.marginSide === "bottom") dy = -insetY;
  }

  const centerX = out.width / 2 + dx;
  const centerY = out.height / 2 + dy;

  paintPageShadow(ctx, centerX, centerY, angle, source.width, source.height);

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(angle);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  ctx.restore();

  return out;
}

                                                

/** Membuka PDF lewat pdf.js, dipakai untuk pratinjau & pemilih halaman. */
async function openPdf(file      )                            {
  const pdfjsLib = await getPdfjs();
  const arrayBuffer = await file.arrayBuffer();
  return pdfjsLib.getDocument({ data: arrayBuffer }).promise;
}

/**
 * Merender SATU halaman PDF ke canvas mentah (belum diberi efek apa pun),
 * dibatasi lebar maksimum supaya cepat dipakai untuk pratinjau real-time
 * maupun thumbnail pemilih halaman.
 */
async function renderPdfPageToCanvas(
  pdf                  ,
  pageNumber        ,
  maxWidth = 640
)                             {
  const page = await pdf.getPage(pageNumber);

  const baseViewport = page.getViewport({ scale: 1.0 });
  const scale = Math.min(2, maxWidth / baseViewport.width);
  const viewport = page.getViewport({ scale });

  const canvas = document.createElement("canvas");
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Canvas 2D context tidak tersedia");

  await page.render({ canvasContext: ctx, viewport }).promise;
  return canvas;
}

/**
 * Merender satu halaman tertentu (default halaman 1) dari sebuah file PDF.
 * Tidak menyentuh halaman lain sama sekali.
 */
async function renderPageCanvas(
  file      ,
  pageNumber = 1,
  maxWidth = 640
)                             {
  const pdf = await openPdf(file);
  const safePage = Math.min(Math.max(1, pageNumber), pdf.numPages);
  return renderPdfPageToCanvas(pdf, safePage, maxWidth);
}

/**
 * Menjalankan pipeline efek yang sama seperti hasil akhir (blur → noise/
 * kontras/warna → skew/margin), tapi terhadap SALINAN canvas dasar, dan
 * dengan sudut kemiringan deterministik. Dipakai untuk pratinjau
 * real-time saat slider digeser, tanpa memproses ulang seluruh PDF.
 */
function applyPreviewPipeline(
  baseCanvas                   ,
  settings              
)                    {
  const working = document.createElement("canvas");
  working.width = baseCanvas.width;
  working.height = baseCanvas.height;
  const ctx = working.getContext("2d");
  ctx?.drawImage(baseCanvas, 0, 0);

  if (settings.blur > 0) {
    applyLensBlur(working, settings.blur);
  }
  applyScanEffect(working, settings);
  return composePageBed(working, settings, settings.skewDeg * (Math.PI / 180));
}

                             
             
                    
                       
 

                              
     
                                                                           
                                                                       
                                                            
     
                   
 

const A4_PT                   = [595.28, 841.89];

                       
                      
                                              
                        
                         
                                                                   
                    
                     
                                        
 

/** Render + beri efek scan untuk satu halaman, hasilnya JPEG data URL. */
async function renderScannedPage(
  pdf                  ,
  pageNum        ,
  settings              
)                       {
  const page = await pdf.getPage(pageNum);
  const viewport = page.getViewport({ scale: settings.renderScale });
  const originalViewport = page.getViewport({ scale: 1.0 });

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  canvas.width = viewport.width;
  canvas.height = viewport.height;

  if (!ctx) throw new Error("Canvas 2D context tidak tersedia");

  await page.render({ canvasContext: ctx, viewport }).promise;

  if (settings.blur > 0) {
    applyLensBlur(canvas, settings.blur);
  }

  applyScanEffect(canvas, settings);
  const finalCanvas = composePageBed(canvas, settings);

  const jpegDataUrl = finalCanvas.toDataURL("image/jpeg", settings.jpegQuality);

  let pageWidth = originalViewport.width;
  let pageHeight = originalViewport.height;
  const orientation                           =
    pageWidth > pageHeight ? "landscape" : "portrait";

  if (settings.pageFit === "a4") {
    [pageWidth, pageHeight] =
      orientation === "landscape" ? [A4_PT[1], A4_PT[0]] : A4_PT;
  }

  return {
    jpegDataUrl,
    originalWidth: originalViewport.width,
    originalHeight: originalViewport.height,
    pageWidth,
    pageHeight,
    orientation,
  };
}

/** Ukuran & posisi gambar di dalam halaman (muat proporsional kalau A4). */
function fitImageInPage(p             ) {
  if (p.pageWidth === p.originalWidth && p.pageHeight === p.originalHeight) {
    return { x: 0, y: 0, w: p.pageWidth, h: p.pageHeight };
  }
  const scale = Math.min(
    p.pageWidth / p.originalWidth,
    p.pageHeight / p.originalHeight
  );
  const w = p.originalWidth * scale;
  const h = p.originalHeight * scale;
  return { x: (p.pageWidth - w) / 2, y: (p.pageHeight - h) / 2, w, h };
}

/**
 * Memproses satu file PDF. Tanpa `options.pages` (atau kalau semua halaman
 * dipilih): semua halaman di-render, diberi efek scan, lalu disusun jadi
 * PDF berbasis gambar. Dengan `options.pages`: hanya halaman terpilih yang
 * di-scan, halaman lain disalin apa adanya dari PDF asli.
 */
async function scanPdfFile(
  file      ,
  settings              ,
  callbacks                   = {},
  options              = {}
)                      {
  const arrayBuffer = await file.arrayBuffer();
  const pdfjsLib = await getPdfjs();
  // pdf.js bisa "mengambil alih" buffer yang dikirim, jadi kita kasih salinan
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer.slice(0) }).promise;
  const totalPages = pdf.numPages;

  const selected = Array.from(
    new Set((options.pages ?? []).filter((n) => n >= 1 && n <= totalPages))
  ).sort((a, b) => a - b);
  const scanAll = selected.length === 0 || selected.length === totalPages;
  const selectedSet = new Set(selected);

  const checkCancel = () => {
    if (callbacks.shouldCancel?.()) {
      throw new DOMException("Dibatalkan pengguna", "AbortError");
    }
  };

  if (scanAll) {
    await loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js");const { jsPDF } = window.jspdf;
    let outPdf                                    = null;

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      checkCancel();
      const sp = await renderScannedPage(pdf, pageNum, settings);

      if (pageNum === 1) {
        outPdf = new jsPDF({
          orientation: sp.orientation,
          unit: "pt",
          format: [sp.pageWidth, sp.pageHeight],
        });
      } else {
        outPdf .addPage([sp.pageWidth, sp.pageHeight], sp.orientation);
      }

      const fit = fitImageInPage(sp);
      if (settings.pageFit === "a4") {
        outPdf .setFillColor(245, 242, 233);
        outPdf .rect(0, 0, sp.pageWidth, sp.pageHeight, "F");
      }
      outPdf .addImage(sp.jpegDataUrl, "JPEG", fit.x, fit.y, fit.w, fit.h);

      callbacks.onPageProgress?.(pageNum, totalPages);
    }

    if (!outPdf) throw new Error("PDF tidak memiliki halaman");
    return {
      blob: outPdf.output("blob"),
      pageCount: totalPages,
      scannedCount: totalPages,
    };
  }

  // Mode halaman terpilih: gabungkan halaman asli + halaman hasil scan
  await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js");const { PDFDocument, rgb } = PDFLib;
  const sourceDoc = await PDFDocument.load(arrayBuffer);
  const outDoc = await PDFDocument.create();

  for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
    checkCancel();

    if (selectedSet.has(pageNum)) {
      const sp = await renderScannedPage(pdf, pageNum, settings);
      const image = await outDoc.embedJpg(sp.jpegDataUrl);
      const page = outDoc.addPage([sp.pageWidth, sp.pageHeight]);
      const fit = fitImageInPage(sp);

      if (settings.pageFit === "a4") {
        page.drawRectangle({
          x: 0,
          y: 0,
          width: sp.pageWidth,
          height: sp.pageHeight,
          color: rgb(245 / 255, 242 / 255, 233 / 255),
        });
      }
      // pdf-lib memakai titik asal kiri-bawah; posisi dibuat simetris
      // sehingga y yang sama berlaku untuk atas maupun bawah
      page.drawImage(image, { x: fit.x, y: fit.y, width: fit.w, height: fit.h });
    } else {
      const [copied] = await outDoc.copyPages(sourceDoc, [pageNum - 1]);
      outDoc.addPage(copied);
    }

    callbacks.onPageProgress?.(pageNum, totalPages);
  }

  const bytes = await outDoc.save();
  const blob = new Blob([new Uint8Array(bytes)], { type: "application/pdf" });
  return { blob, pageCount: totalPages, scannedCount: selected.length };
}
