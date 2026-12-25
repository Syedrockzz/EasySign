import { getAccount } from '@/lib/auth';
import { SelfSign } from '@/components/self-sign';
export const runtime='nodejs';
export default async function Page(){
  const account=await getAccount();
  return <SelfSign signedIn={!!account}/>;
}
