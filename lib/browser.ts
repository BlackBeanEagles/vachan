import type {Case} from "./domain";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
export async function readDocument(file:File):Promise<string>{
  let value="";
  if(/\.pdf$/i.test(file.name)){
    const pdfjs=await import("pdfjs-dist/legacy/build/pdf.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc=workerUrl;
    const doc=await pdfjs.getDocument({data:await file.arrayBuffer(),enableXfa:false}).promise;
    try{
      if(doc.numPages>15)throw new Error("Import a PDF of up to 15 pages, or paste a shorter excerpt.");
      for(let i=1;i<=doc.numPages;i++){const content=await(await doc.getPage(i)).getTextContent();value+=content.items.map(item=>"str"in item?item.str:"").join(" ")+"\n";}
    }finally{await doc.destroy();}
    if(!value.trim())throw new Error("This PDF has no selectable text. Scanned-PDF OCR is not connected yet; paste a transcription instead.");
  }else if(/\.(txt|md)$/i.test(file.name)){value=await file.text();}
  else throw new Error("Import a text PDF, TXT, Markdown, or supported audio file. Image OCR is not connected yet.");
  if(value.length>18000)throw new Error("Use a document excerpt under 18,000 characters.");
  return value;
}
export async function encodeWav(blob:Blob){
  const context=new AudioContext();
  try{
    const original=await context.decodeAudioData(await blob.arrayBuffer());
    if(original.duration>=30)throw new Error("Use an audio clip shorter than 30 seconds.");
    const mono=new OfflineAudioContext(1,Math.max(1,Math.ceil(original.duration*24000)),24000);
    const source=mono.createBufferSource();source.buffer=original;source.connect(mono.destination);source.start();
    const audio=await mono.startRendering();
    const length=audio.length,buffer=new ArrayBuffer(44+length*2),v=new DataView(buffer);
    const str=(offset:number,s:string)=>{for(let i=0;i<s.length;i++)v.setUint8(offset+i,s.charCodeAt(i));};
    str(0,"RIFF");v.setUint32(4,36+length*2,true);str(8,"WAVE");str(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,audio.sampleRate,true);v.setUint32(28,audio.sampleRate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);str(36,"data");v.setUint32(40,length*2,true);const channel=audio.getChannelData(0);for(let i=0;i<length;i++){const sample=Math.max(-1,Math.min(1,channel[i]));v.setInt16(44+i*2,sample<0?sample*32768:sample*32767,true);}return buffer;
  }finally{await context.close();}
}
export function exportCalendar(item:Case){const esc=(v:string)=>v.replace(/\\/g,"\\\\").replace(/\n/g,"\\n").replace(/,/g,"\\,").replace(/;/g,"\\;");return ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Vachan//Action Plan//EN",...item.tasks.filter(t=>t.due).flatMap(t=>["BEGIN:VEVENT",`UID:${t.id}@vachan`,`DTSTAMP:${new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z/,"Z")}`,`DTSTART;VALUE=DATE:${t.due!.replaceAll("-","")}`,`SUMMARY:${esc(t.title)}`,`DESCRIPTION:${esc(`${item.title}\n${t.details}\nSource: ${t.quote}`)}`,"END:VEVENT"]),"END:VCALENDAR"].join("\r\n");}
