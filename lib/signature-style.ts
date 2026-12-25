export const signatureStyles = ['classic','modern','typewriter','dancing','vibes','allura','sacramento','parisienne'] as const;
export type SignatureStyle = typeof signatureStyles[number];
export const signatureLabels:Record<SignatureStyle,string> = {
  classic:'Classic',modern:'Modern',typewriter:'Typewriter',dancing:'Dancing Script',
  vibes:'Great Vibes',allura:'Allura',sacramento:'Sacramento',parisienne:'Parisienne'
};
export const scriptStyles:readonly SignatureStyle[]=['dancing','vibes','allura','sacramento','parisienne'];
export function signatureFont(style:SignatureStyle) {
  if (scriptStyles.includes(style)) return '"EasySign '+signatureLabels[style]+'", cursive';
  return style==='classic'?'italic Georgia, serif':style==='typewriter'?'italic monospace':'italic Arial, sans-serif';
}
export function typedSignature(name:string, style:SignatureStyle) {
  return 'typed-signature:' + JSON.stringify({name,style});
}
export function parseSignature(value:string): {name:string;style:SignatureStyle}|null {
  if (!value.startsWith('typed-signature:')) return null;
  try {
    const v=JSON.parse(value.slice(16));
    if(typeof v.name!=='string' || !v.name.trim() || v.name.length>120 || !signatureStyles.includes(v.style)) throw Error();
    return {name:v.name.trim(),style:v.style};
  } catch {throw new Error('Invalid typed signature.');}
}
