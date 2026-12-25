import type { SVGProps } from 'react';

type IconName = 'logo' | 'grid' | 'files' | 'layers' | 'plus' | 'search' | 'clock' | 'check' | 'pen' | 'file' | 'upload' | 'chevron' | 'users' | 'close' | 'arrow' | 'shield' | 'download' | 'mail' | 'back' | 'spark' | 'menu';
const paths: Record<IconName, React.ReactNode> = {
  logo: <><path d="M4 17.5 14.8 6.7a2.1 2.1 0 0 1 3 3L7 20.5 3 21z"/><path d="m12.8 8.7 3 3M11 20h10"/></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,
  files: <><path d="M8 3h9l4 4v12a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M16 3v5h5M3 7v12a4 4 0 0 0 4 4"/></>,
  layers: <><path d="m12 3 9 5-9 5-9-5zM3 12l9 5 9-5M3 16l9 5 9-5"/></>,
  plus: <path d="M12 5v14M5 12h14"/>,
  search: <><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  pen: <><path d="m4 17 1-4L16 2l5 5L10 18l-5 2zM13 5l5 5M3 22h18"/></>,
  file: <><path d="M6 2h8l6 6v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2zM14 2v7h6"/><path d="M8 13h8M8 17h6"/></>,
  upload: <><path d="M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4"/></>,
  chevron: <path d="m9 5 7 7-7 7"/>,
  users: <><circle cx="9" cy="8" r="3"/><path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3a6 6 0 0 1 4 6"/></>,
  close: <path d="m6 6 12 12M18 6 6 18"/>,
  arrow: <path d="M3 12h17m-6-6 6 6-6 6"/>,
  shield: <><path d="m12 2 9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6z"/><path d="m8 12 3 3 5-6"/></>,
  download: <><path d="M12 3v13m-5-5 5 5 5-5M4 20h16"/></>,
  mail: <><rect x="2" y="5" width="20" height="15" rx="2"/><path d="m3 7 9 7 9-7"/></>,
  back: <path d="M21 12H4m6-6-6 6 6 6"/>,
  spark: <><path d="m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5z"/></>,
  menu: <path d="M3 6h18M3 12h18M3 18h18"/>,
};
export function Icon({ name, ...props }: SVGProps<SVGSVGElement> & { name: IconName }) {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
