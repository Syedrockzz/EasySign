import Link from 'next/link';
import { getAccount } from '@/lib/auth';
import { AuthenticatedWorkspace } from '@/components/authenticated-workspace';
import { Dashboard } from '@/components/dashboard';

export default async function Home() {
  const account=await getAccount();
  if (account) return <AuthenticatedWorkspace><Dashboard/></AuthenticatedWorkspace>;
  return <main className="public-home">
    <header className="self-sign-header"><Link href="/" className="brand">EasySign<span className="brand-dot">.</span></Link>
      <Link href="/login" className="secondary">Sign in</Link></header>
    <section className="public-hero">
      <div className="eyebrow">ELECTRONIC SIGNATURES</div>
      <h1>Sign your own PDF.</h1>
      <p>Open a PDF, place your signature, and download a signed copy. No account needed.</p>
      <div className="editor-controls"><Link className="primary" href="/sign-pdf">Sign your own PDF →</Link>
        <Link className="secondary" href="/login">Open workspace</Link></div>
      <p className="input-hint">Your file stays in your browser unless you choose to save it to a workspace.</p>
    </section>
  </main>;
}
