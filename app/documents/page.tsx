import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { Dashboard } from '@/components/dashboard';

export default function Documents() {
  return <AuthenticatedWorkspace active="documents"><Dashboard documentsOnly /></AuthenticatedWorkspace>;
}
