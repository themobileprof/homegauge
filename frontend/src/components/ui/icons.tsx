import type { SVGProps } from "react";

/** Line icons drawn on a 24px grid. Stroke follows currentColor so they take text colour. */
const paths = {
  home: "M3 10.5 12 3l9 7.5M5 9v11h5v-6h4v6h5V9",
  key: "M15.5 7.5a3.5 3.5 0 1 1-4.9 3.2L4 17.3V20h2.7l.8-.8V18h1.2l.8-.8V16h1.2l1.3-1.3a3.5 3.5 0 0 1 3.5-7.2Zm1 0h.01",
  wallet: "M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7Zm0 0 11-3v3m1 7h2",
  piggy: "M4.5 11c0-3.3 3.4-6 7.5-6s7.5 2.7 7.5 6c0 1.9-1.1 3.6-2.9 4.7V19h-2.6v-1.8a9.6 9.6 0 0 1-4 0V19H7.4v-3.3C5.6 14.6 4.5 12.9 4.5 11Zm5-6.4h5M16 10h.01M19.5 11H21",
  briefcase: "M4 8h16v11H4V8Zm5 0V5h6v3M4 13h16",
  calendar: "M5 5h14v15H5V5Zm0 5h14M9 3v4m6-4v4",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-13v4l3 2",
  doc: "M7 3h7l5 5v13H7V3Zm7 0v5h5M10 13h6m-6 4h6",
  upload: "M12 16V4m0 0-4 4m4-4 4 4M5 16v4h14v-4",
  check: "m5 12.5 4.5 4.5L19 7.5",
  checkCircle: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm-4-9 2.8 2.8L16.5 9",
  x: "M6 6l12 12M18 6 6 18",
  alert: "M12 3 2 20h20L12 3Zm0 6v5m0 3h.01",
  lock: "M6 11h12v9H6v-9Zm2 0V8a4 4 0 1 1 8 0v3",
  arrowRight: "M5 12h14m-6-6 6 6-6 6",
  arrowLeft: "M19 12H5m6-6-6 6 6 6",
  chevronRight: "m9 6 6 6-6 6",
  chevronDown: "m6 9 6 6 6-6",
  user: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8a7 7 0 0 1 14 0",
  chat: "M4 5h16v11H9l-5 4V5Z",
  mail: "M3 6h18v12H3V6Zm0 0 9 7 9-7",
  shield: "M12 3 5 6v5c0 5 3 8.5 7 10 4-1.5 7-5 7-10V6l-7-3Zm-3 9 2 2 4-4",
  sparkle: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5m7 7L18 18M6 18l2.5-2.5m7-7L18 6",
  bank: "M3 9 12 4l9 5M5 9v9m4.7-9v9m4.6-9v9M19 9v9M3 20h18",
  calculator: "M6 3h12v18H6V3Zm2 3h8v3H8V6Zm0 6h.01M12 12h.01M16 12h.01M8 15h.01M12 15h.01M16 15h.01M8 18h.01M12 18h.01M16 18h.01",
  book: "M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5Zm0 15a2 2 0 0 0 2 2h13v-4",
  coins: "M9 8a5 2.5 0 1 0 10 0A5 2.5 0 1 0 9 8Zm0 0v4c0 1.4 2.2 2.5 5 2.5s5-1.1 5-2.5V8M5 12a5 2.5 0 0 0 4 2.4M5 12v4c0 1.4 2.2 2.5 5 2.5 1.5 0 2.8-.3 3.7-.8",
  trendUp: "m3 17 6-6 4 4 8-8m0 0h-5m5 0v5",
  phone: "M8 3h8v18H8V3Zm3.5 15h1",
  copy: "M9 9h11v11H9V9ZM5 15H4V4h11v1",
  map: "M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21Zm0-9a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
  info: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-10v6m0-9h.01",
  heart: "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z",
  flag: "M5 21V4m0 0h11l-2 4 2 4H5",
  menu: "M4 7h16M4 12h16M4 17h16",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4m-4-4h11",
  pencil: "M4 20h4L19 9l-4-4L4 16v4Zm10-14 4 4",
} as const;

export type IconName = keyof typeof paths;

export function Icon({
  name,
  size = 20,
  strokeWidth = 1.8,
  className = "",
  ...rest
}: { name: IconName; size?: number; strokeWidth?: number } & Omit<SVGProps<SVGSVGElement>, "name">) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      {...rest}
    >
      <path d={paths[name]} />
    </svg>
  );
}
