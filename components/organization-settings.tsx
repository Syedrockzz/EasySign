'use client';

import { useEffect, useState } from 'react';
import type { Account, Member, Role } from '@/lib/account-types';

export function OrganizationSettings({ account }: { account: Account }) {
  const admin = account.organization.role === 'admin';
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('sender');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function load() {
    const res = await fetch('/api/organization/members', { cache: 'no-store' });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Could not load members.');
    setMembers(body);
  }
  useEffect(() => {
    if (admin) load().catch(err => setError(err.message || 'Could not load members.'));
  }, [admin]);
  async function change(path: string, method: string, body: object) {
    setBusy(true); setError('');
    try {
      const res = await fetch(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Request failed.');
      return true;
    } catch (err) { setError(err instanceof Error ? err.message : 'Request failed.'); return false; }
    finally { setBusy(false); }
  }
  async function add(event: React.FormEvent) {
    event.preventDefault();
    if (await change('/api/organization/members', 'POST', { email, role })) {
      setEmail(''); try { await load(); } catch { setError('Could not refresh members.'); }
    }
  }
  async function remove(id: string) {
    if (await change('/api/organization/members', 'DELETE', { id })) {
      try { await load(); } catch { setError('Could not refresh members.'); }
    }
  }
  async function switchTo(id: string) {
    if (id === account.organization.id) return;
    if (await change('/api/organization/switch', 'POST', { id })) window.location.assign('/');
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow">WORKSPACE SETTINGS</div><h1>Organization</h1><p>Manage your workspace and its members.</p></div></div>
    <section className="panel settings-panel org-panel">
      <div className="panel-heading"><div><div className="eyebrow">CURRENT WORKSPACE</div><h2>{account.organization.name}</h2></div></div>
      <div className="org-body"><p><strong>Your role:</strong> {account.organization.role}</p>
        <p className="input-hint">Workspace ID: {account.organization.id}</p>
        {account.organizations.length > 1 && <label className="field-label">Switch workspace
          <select value={account.organization.id} disabled={busy} onChange={e => switchTo(e.target.value)}>
            {account.organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}
          </select></label>}
      </div>
    </section>
    {admin && <section className="panel org-panel">
      <div className="panel-heading"><div><div className="eyebrow">ACCESS</div><h2>Members</h2></div></div>
      <div className="org-body">
        {members.map(member => <div className="member-row" key={member.id}><div><strong>{member.name}</strong><small>{member.email} · {member.role}</small></div>
          {member.id !== account.user.id && <button className="secondary" disabled={busy} onClick={() => remove(member.id)}>Remove</button>}</div>)}
        <form onSubmit={add} className="member-form">
          <label className="field-label">Existing account email<input type="email" value={email} onChange={e => setEmail(e.target.value)} required/></label>
          <label className="field-label">Role<select value={role} onChange={e => setRole(e.target.value as Role)}><option value="sender">Sender</option><option value="admin">Admin</option></select></label>
          <button className="primary" disabled={busy}>Add member</button>
        </form>
        <p className="input-hint">The person must create an EasySign account first.</p>
      </div>
    </section>}
    {error && <p className="error" role="alert">{error}</p>}
  </>;
}
