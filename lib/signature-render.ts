import { signatureFont, type SignatureStyle } from './signature-style';

// Render the selected local font into the signature image sent to the PDF exporter.
export async function renderSignature(name:string,style:SignatureStyle) {
  const family=signatureFont(style);
  await document.fonts.load('48px '+family.replace(/^italic /,''),name);
  const canvas=document.createElement('canvas');canvas.width=900;canvas.height=200;
  const ctx=canvas.getContext('2d');if(!ctx)throw new Error('Canvas is unavailable.');
  let size=145;
  ctx.font=family.startsWith('italic ')?'italic '+size+'px '+family.slice(7):size+'px '+family;
  let metrics=ctx.measureText(name);
  const inkHeight=(metrics.actualBoundingBoxAscent || size*.8)+(metrics.actualBoundingBoxDescent || size*.2);
  const ratio=Math.min(1,840/Math.max(1,metrics.width),160/Math.max(1,inkHeight));
  size*=ratio;
  ctx.font=family.startsWith('italic ')?'italic '+size+'px '+family.slice(7):size+'px '+family;
  metrics=ctx.measureText(name);
  const ascent=metrics.actualBoundingBoxAscent||size*.8,descent=metrics.actualBoundingBoxDescent||size*.2;
  ctx.fillStyle='#18203c';ctx.textBaseline='alphabetic';
  ctx.fillText(name,Math.max(20,(900-metrics.width)/2),(200+ascent-descent)/2);
  return canvas.toDataURL('image/png');
}
