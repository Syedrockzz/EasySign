'use client';
import { signatureLabels, signatureStyles, type SignatureStyle } from '@/lib/signature-style';
export function SignaturePicker({name,style,onChange}:{name:string;style:SignatureStyle;onChange:(s:SignatureStyle)=>void}) {
  return <div className="signature-picker">
    {signatureStyles.map(s=><button type="button" key={s} className="signature-tile" aria-pressed={s===style} onClick={()=>onChange(s)}>
      <span className={'signature-sample signature-'+s}>{name||'Your signature'}</span>
      <span className="signature-label">{signatureLabels[s]}</span>
    </button>)}
  </div>;
}
