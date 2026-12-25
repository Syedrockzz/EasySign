import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { DeliveryInbox } from '@/components/delivery-inbox';
export default async function Page(){return <AuthenticatedWorkspace active="delivery"><DeliveryInbox/></AuthenticatedWorkspace>;}
