import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { DraftDetail } from '@/components/draft-detail';

export default async function DocumentPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{template?:string}> }) {
  return <AuthenticatedWorkspace active="documents"><DraftDetail id={(await params).id} templateMode={(await searchParams).template}/></AuthenticatedWorkspace>;
}
