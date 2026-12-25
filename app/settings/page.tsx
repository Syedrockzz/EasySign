import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { requireAccount } from '@/lib/auth';
import { OrganizationSettings } from '@/components/organization-settings';

export default async function SettingsPage() {
  const account = await requireAccount();
  return <AuthenticatedWorkspace active="settings"><OrganizationSettings account={account}/></AuthenticatedWorkspace>;
}
