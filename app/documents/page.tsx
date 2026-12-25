import { Workspace } from '@/components/workspace';
import { Dashboard } from '@/components/dashboard';

export default function Documents() {
  return <Workspace active="documents"><Dashboard documentsOnly /></Workspace>;
}
