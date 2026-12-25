import { Workspace } from '@/components/workspace';
import { DraftDetail } from '@/components/draft-detail';

export default async function DocumentPage({ params }: { params: Promise<{ id: string }> }) {
  return <Workspace active="documents"><DraftDetail id={(await params).id}/></Workspace>;
}
