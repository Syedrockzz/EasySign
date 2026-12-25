import { redirect } from 'next/navigation';
import { getAccount } from '@/lib/auth';
import { AuthForm } from '@/components/auth-form';

export default async function LoginPage() {
  if (await getAccount()) redirect('/');
  return <AuthForm/>;
}
