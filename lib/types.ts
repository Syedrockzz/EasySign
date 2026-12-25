export type Recipient = { name: string; email: string; role: 'signer' | 'cc' };
export type Draft = {
  id: string;
  title: string;
  filename: string;
  size: number;
  status: 'draft' | 'sent' | 'completed';
  recipients: Recipient[];
  createdAt: string;
  updatedAt: string;
};
