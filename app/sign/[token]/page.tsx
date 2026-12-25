import { Signer } from '@/components/signer';
export default async function Page({params}:{params:Promise<{token:string}>}){return <Signer token={(await params).token}/>;}
