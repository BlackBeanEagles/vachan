import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('work',{recursive:true});
const lines=['FICTIONAL TEST NOTICE','School excursion: consent form due 15 December 2026.','Attach a copy of the student ID. The fee is INR 500.','A parent must sign before submission. Keep the receipt.'];
const content='BT /F1 14 Tf 50 780 Td '+lines.map((line,i)=>(i?'0 -25 Td ':'')+'('+line.replace(/[\\()]/g,'\\$&')+') Tj').join('\n')+' ET';
const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R] /Count 1 >>','<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>','<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',`<< /Length ${Buffer.byteLength(content)} >>\nstream\n${content}\nendstream`];
let pdf='%PDF-1.4\n',offsets=[0];for(let i=0;i<objects.length;i++){offsets.push(Buffer.byteLength(pdf));pdf+=`${i+1} 0 obj\n${objects[i]}\nendobj\n`;}
const xref=Buffer.byteLength(pdf);pdf+=`xref\n0 ${objects.length+1}\n0000000000 65535 f \n`+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+`trailer\n<< /Size ${objects.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
await writeFile('work/school-notice.pdf',pdf);await writeFile('work/school-notice.txt',lines.join('\n'));
console.log('Synthetic PDF and TXT fixtures created in work/.');
