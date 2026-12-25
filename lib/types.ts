export type Recipient = { name: string; email: string; role: 'signer' | 'cc' };
export type Draft = {
  id: string;
  title: string;
  filename: string;
  size: number;
  status: 'draft';
  recipients: Recipient[];
  createdAt: string;
  updatedAt: string;
};
