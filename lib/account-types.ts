export type Role = 'admin' | 'sender';
export type Organization = { id: string; name: string; role: Role };
export type Account = {
  user: { id: string; name: string; email: string };
  organization: Organization;
  organizations: Organization[];
};
export type Member = { id: string; name: string; email: string; role: Role };
