import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { Templates } from '@/components/templates';
export default async function Page(){return <AuthenticatedWorkspace active="templates"><Templates/></AuthenticatedWorkspace>;}
