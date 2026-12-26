// Tecknade ikoner för raden, rummen och korten. Egna former, inga externa filer.
import type { ReactNode } from 'react';

const SHAPES = {
  coin: <><ellipse cx="12" cy="7" rx="7" ry="3.4" /><path d="M5 7v5c0 1.9 3.1 3.4 7 3.4s7-1.5 7-3.4V7M5 12v5c0 1.9 3.1 3.4 7 3.4s7-1.5 7-3.4v-5" /></>,
  men: <><circle cx="9" cy="7.5" r="3.2" /><path d="M3 20c0-4 2.6-6.4 6-6.4s6 2.4 6 6.4M15.5 4.8a3.2 3.2 0 0 1 0 5.6M17.5 14.2c2.2.8 3.6 2.8 3.6 5.8" /></>,
  scales: <path d="M12 3v18M7 21h10M4 7h16M4 7l-2.4 6.5h4.8zM20 7l-2.4 6.5h4.8z" />,
  laurel: <path d="M12 21c-5 0-8-4-8-9 0-3 1-6 3-8M12 21c5 0 8-4 8-9 0-3-1-6-3-8M5 9l3 1M4.5 13.5l3.2-.6M6.5 17.5l2.6-1.8M19 9l-3 1M19.5 13.5l-3.2-.6M17.5 17.5l-2.6-1.8" />,
  quill: <path d="M20 3C12 4 7 9 6 17l-2 4M6 17c6 0 11-4 14-14M9 13l5-1" />,
  hands: <path d="M2 9l5-3 5 2 5-2 5 3M7 6l-2 8 6 5 2-1M17 6l2 8-6 5M9 11l3-3 5 5M11 19l2-2" />,
  swords: <path d="M4 4l13 13M20 4L7 17M4 4v3l11 11M20 4v3L9 18M14.5 19.5l4-4M5.500 15.500l4 4M17 17l3.500 3.500M7 17l-3.500 3.500" />,
  crown: <path d="M3 18h18M4 15L3 6l5 4 4-6 4 6 5-4-1 9z" />,
  scroll: <path d="M6 4h11a2 2 0 0 1 2 2v11M6 4a2 2 0 0 0-2 2v2h4M8 8v10a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-1h-9v1a2 2 0 0 1-2 2M11 8h5M11 12h5" />,
  star: <path d="M12 3l2.600 5.800 6.400.700-4.800 4.300 1.400 6.200L12 16.800 6.400 20l1.400-6.200L3 9.500l6.400-.700z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3.600 6 3.600 9S15 18 12 21c-3-3-3.600-6-3.600-9S9 6 12 3z" /></>,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof SHAPES;
export const Icon = ({ name }: { name: IconName }) => <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">{SHAPES[name]}</svg>;
