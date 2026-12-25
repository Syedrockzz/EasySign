import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { NewTemplate } from '@/components/new-template';
export default async function Page(){return <AuthenticatedWorkspace active="templates"><NewTemplate/></AuthenticatedWorkspace>;}
