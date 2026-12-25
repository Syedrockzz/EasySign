import { requireAccount } from '@/lib/auth';
import { Workspace } from './workspace';

export async function AuthenticatedWorkspace({ children, active = 'overview' }: {
  children: React.ReactNode; active?: 'overview' | 'documents' | 'settings' | 'templates' | 'delivery';
}) {
  const account = await requireAccount();
  return <Workspace account={account} active={active}>{children}</Workspace>;
}
