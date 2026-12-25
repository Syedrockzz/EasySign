import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'EasySign | Signing workspace',
  description: 'Prepare and manage electronic signing requests.',
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
