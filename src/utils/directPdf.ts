// Offline text PDF. Uses the same physical pages and layout as the screenplay preview.
// The browser measures the text; PDFKit writes embedded glyphs, not screenshots.
import PDFDocument from "pdfkit/js/pdfkit.standalone.js";
import type { ExportOptions } from "./exportScreenplay";

type Script = "Latin" | "Kannada" | "Devanagari" | "Tamil" | "Telugu" | "Malayalam";
type Face = {key:string; script:Script; bold:boolean; italic:boolean; url:string; bytes:ArrayBuffer};
const names: Script[] = ["Latin","Kannada","Devanagari","Tamil","Telugu","Malayalam"];
let fontPromise: Promise<Face[]> | undefined;
const fontURL = (name: string) => new URL("fonts/" + name, document.baseURI).href;
function getFaces(): Promise<Face[]> {
  if (!fontPromise) {
    fontPromise = Promise.all(names.flatMap(script => [false,true].flatMap(bold =>
      (script === "Latin" ? [false,true] : [false]).map(async italic => {
        const path = script === "Latin"
          ? "pdf/courier-prime-latin-" + (bold ? "700" : "400") + "-" + (italic ? "italic" : "normal") + ".woff"
          : (script === "Malayalam" ? "" : "pdf/") + "NotoSans" + script + "-" + (bold ? "Bold" : "Regular") + ".ttf";
        const url = fontURL(path);
        const response = await fetch(url);
        if (!response.ok) throw new Error("Cannot load PDF font: " + script);
        return {script,bold,italic,url,bytes:await response.arrayBuffer(),key:script + (bold?"Bold":"Regular")+(italic?"Italic":"")};
      })
    ))).catch(error => { fontPromise = undefined; throw error; });
  }
  return fontPromise;
}
function scriptOf(text: string, fallback: Script): Script {
  if (/[\u0C80-\u0CFF]/u.test(text)) return "Kannada";
  if (/[\u0900-\u097F]/u.test(text)) return "Devanagari";
  if (/[\u0B80-\u0BFF]/u.test(text)) return "Tamil";
  if (/[\u0C00-\u0C7F]/u.test(text)) return "Telugu";
  if (/[\u0D00-\u0D7F]/u.test(text)) return "Malayalam";
  return fallback;
}
const ranges: Record<Script,string> = {
  Latin:"U+0000-024F,U+0300-036F,U+2000-206F,U+20A0-20CF",
  Kannada:"U+0C80-0CFF", Devanagari:"U+0900-097F", Tamil:"U+0B80-0BFF",
  Telugu:"U+0C00-0C7F", Malayalam:"U+0D00-0D7F",
};
export async function prepareDirectPdfFonts(frame: Document, options: ExportOptions) {
  const faces = await getFaces();
  const style = frame.createElement("style");
  style.textContent = faces.map(f =>
    '@font-face{font-family:"InkPdf'+f.script+'";src:url("'+f.url+'");font-weight:'+(f.bold?700:400)+';font-style:'+(f.italic?"italic":"normal")+';unicode-range:'+ranges[f.script]+(f.script==="Kannada"&&options.fontFamily==="Noto Sans Kannada"?",U+0000-024F,U+2000-206F,U+20A0-20CF":"")+';}'
  ).join("\n") + '\nbody,.to-preview-paper{font-family:'+ (options.fontFamily==="Noto Sans Kannada"?'"InkPdfKannada",':'')+names.map(s=>'"InkPdf'+s+'"').join(",")+' !important}';
  frame.head.appendChild(style);
  // Force the fonts used by measurement to be loaded before pagination.
  const samples: Record<Script,string>={Latin:"Screenplay",Kannada:"ಕನ್ನಡ",Devanagari:"हिन्दी",Tamil:"தமிழ்",Telugu:"తెలుగు",Malayalam:"മലയാളം"};
  await Promise.all(faces.map(f=>frame.fonts.load((f.italic?"italic ":"")+(f.bold?"700 ":"400 ")+'12pt "InkPdf'+f.script+'"',samples[f.script])));
  await frame.fonts.ready;
}
function graphemes(text: string): {segment:string;index:number}[] {
  const Segmenter = (Intl as any).Segmenter;
  if (Segmenter) return Array.from(new Segmenter(undefined,{granularity:"grapheme"}).segment(text));
  // Older WebKit: keep marks, viramas and joiners with their base; no split inside conjuncts.
  const all: {segment:string;index:number}[]=[];
  let i=0;
  for(const ch of text) {
    const prev=all[all.length-1];
    if(prev && (/^[\p{M}\u200c\u200d]$/u.test(ch)||/[\u094d\u0bcd\u0c4d\u0ccd\u0d4d\u200d]$/u.test(prev.segment))) prev.segment+=ch;
    else all.push({segment:ch,index:i});
    i+=ch.length;
  }
  return all;
}
type TextPiece = {text:string;script:Script;rect:DOMRect;size:number;bold:boolean;italic:boolean;underline:boolean;strike:boolean};
function getPieces(page: Element, options: ExportOptions): TextPiece[] {
  const frame=page.ownerDocument, win=frame.defaultView!;
  const walker=frame.createTreeWalker(page, 4);
  const range=frame.createRange(); const result:TextPiece[]=[];
  const primary:Script=options.fontFamily==="Noto Sans Kannada"?"Kannada":"Latin";
  let node:Node|null;
  while ((node=walker.nextNode())) {
    const text=node.textContent||"";
    if(!text.trim() || !node.parentElement) continue;
    const parent=node.parentElement;
    const css=win.getComputedStyle(parent);
    if(css.visibility==="hidden"||css.display==="none") continue;
    const size=parseFloat(css.fontSize)*0.75;
    const bold=Number(css.fontWeight)>=600||css.fontWeight==="bold",italic=css.fontStyle==="italic"||css.fontStyle==="oblique";
    let underline=false,strike=false;
    for(let p:Element|null=parent; p && page.contains(p);p=p.parentElement) {
      const decoration=win.getComputedStyle(p).textDecorationLine;
      underline ||= decoration.includes("underline"); strike ||= decoration.includes("line-through");
    }
    let start=-1,end=0,script:Script=primary,top=0;
    function flush() {
      if(start<0) return;
      range.setStart(node!,start); range.setEnd(node!,end);
      const rect=range.getBoundingClientRect();
      const value=text.slice(start,end);
      if(value.trim()&&rect.width>0&&rect.height>0) result.push({text:value,script,rect,size,bold,italic,underline,strike});
      start=-1;
    }
    for(const g of graphemes(text)) {
      if(/[\r\n]/.test(g.segment)){flush();continue;}
      const next=scriptOf(g.segment,/^[\s\p{P}]+$/u.test(g.segment)&&start!==-1?script:primary);
      range.setStart(node,g.index);range.setEnd(node,g.index+g.segment.length);
      const rect=range.getBoundingClientRect();
      if(start!==-1&&(next!==script||Math.abs(rect.top-top)>size*0.65)){flush();}
      if(start===-1){start=g.index;top=rect.top;script=next;}
      end=g.index+g.segment.length;
    }
    flush();
  }
  return result;
}
export async function buildDirectPdf(frame: Document, options: ExportOptions, title:string, author:string): Promise<Blob> {
  const faces=await getFaces();
  const pages=Array.from(frame.querySelectorAll(".cover, .to-paged-print-document > .to-preview-paper"));
  if(!pages.length) throw new Error("No screenplay pages to export.");
  const doc=new PDFDocument({autoFirstPage:false,margin:0,compress:true,info:{Title:title,Author:author,Creator:"InkKathe"}});
  const chunks:Uint8Array[]=[];
  const complete=new Promise<Blob>((resolve,reject)=>{
    doc.on("data",(chunk:Uint8Array)=>chunks.push(new Uint8Array(chunk)));
    doc.on("end",()=>resolve(new Blob(chunks.map(c=>c.buffer as ArrayBuffer),{type:"application/pdf"})));
    doc.on("error",reject);
  });
  // Attach error handler even if synchronous layout throws before doc.end().
  void complete.catch(()=>{});
  for(const face of faces) doc.registerFont(face.key,face.bytes);
  const setFace=(script:Script,bold:boolean,italic:boolean,size:number)=>{
    const face=faces.find(f=>f.script===script&&f.bold===bold&&f.italic===(script==="Latin"&&italic))!;
    doc.font(face.key).fontSize(size);
  };
  try {
    for(const page of pages) {
      const origin=page.getBoundingClientRect();
      const width=options.paperSize==="Letter"?612:595.2756,height=options.paperSize==="Letter"?792:841.8898;
      const sx=width/origin.width,sy=height/origin.height;
      doc.addPage({size:[width,height],margin:0});
      const image=page.querySelector<HTMLImageElement>(".print-cover-image");
      if(image && image.naturalWidth>0) {
        const box=image.getBoundingClientRect();
        doc.image(image.src,(box.left-origin.left)*sx,(box.top-origin.top)*sy,{fit:[box.width*sx,box.height*sy],align:"center",valign:"center"});
      }
      doc.fillColor("#111111");
      for(const piece of getPieces(page,options)){
        setFace(piece.script,piece.bold,piece.italic,piece.size);
        const x=(piece.rect.left-origin.left)*sx,y=(piece.rect.top-origin.top)*sy;
        // Match browser advances while retaining live text and HarfBuzz-style OpenType shaping.
        const actualWidth=doc.widthOfString(piece.text);
        const target=piece.rect.width*sx;
        const scaling=actualWidth>0?Math.max(75,Math.min(125,target/actualWidth*100)):100;
        if(piece.script!=="Latin") doc.markContent("Span",{actual:piece.text});
        doc.text(piece.text,x,y,{lineBreak:false,baseline:"top",horizontalScaling:scaling,oblique:piece.script!=="Latin"&&piece.italic?12: false});
        if(piece.script!=="Latin") doc.endMarkedContent();
        if(piece.underline||piece.strike) {
          doc.save().strokeColor("#111111").lineWidth(Math.max(0.5,piece.size/16));
          if(piece.underline) doc.moveTo(x,y+piece.size*1.04).lineTo(x+target,y+piece.size*1.04).stroke();
          if(piece.strike) doc.moveTo(x,y+piece.size*0.55).lineTo(x+target,y+piece.size*0.55).stroke();
          doc.restore();
        }
      }
      if(options.watermark.trim()) {
        const label=options.watermark.trim();
        doc.save().rotate(-35,{origin:[width/2,height/2]}).fillColor("#000000").fillOpacity(0.08);
        doc.markContent("Artifact");
        // Watermark supports mixed scripts using the same fonts.
        const segments:{text:string;script:Script}[]=[];
        for(const g of graphemes(label)){const s=scriptOf(g.segment,"Latin");const last=segments[segments.length-1];if(last?.script===s)last.text+=g.segment;else segments.push({script:s,text:g.segment});}
        let size=36;
        const measure=()=>segments.reduce((sum,s)=>{setFace(s.script,true,false,size);return sum+doc.widthOfString(s.text)},0);
        let total=measure();if(total>width*0.85){size*=width*0.85/total;total=measure();}
        let x=(width-total)/2;
        for(const s of segments){setFace(s.script,true,false,size);doc.text(s.text,x,height/2-size/2,{lineBreak:false,baseline:"top"});x+=doc.widthOfString(s.text);}
        doc.endMarkedContent();doc.restore();
      }
      // Yield so the UI can update between pages.
      await new Promise<void>(resolve=>setTimeout(resolve,0));
    }
    doc.end();
    return await complete;
  } catch(error) { doc.destroy();throw error; }
}
