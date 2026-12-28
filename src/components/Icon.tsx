const P: Record<string, React.ReactNode> = {
  home: <><path d="m3.5 11 8.5-7 8.5 7" /><path d="M5.5 9.5V20h13V9.5M10 20v-5.5h4V20" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  polish: <><path d="M10 3h4v5h-4z" /><path d="M8.5 8h7l1.5 3v8a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2v-8z" /><path d="M10 14.5c.6-1 1.4-1 2 0s1.4 1 2 0" /></>,
  user: <><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c1-3.6 3.8-5.5 7-5.5s6 1.9 7 5.5" /></>,
  scan: <><path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" /><path d="M4 12h16" /></>,
  qr: <><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><path d="M13.5 13.5h2.5v2.5M20 13.5V16M13.5 20h2.5M20 19v1h-1" /></>,
  users: <><circle cx="9" cy="9" r="3.2" /><path d="M3 19.5c.8-3 3.2-4.7 6-4.7s5.2 1.7 6 4.7" /><path d="M15.5 6a3 3 0 0 1 0 6M17.5 14.9c1.8.6 3 2.2 3.5 4.6" /></>,
  chart: <><path d="M4 20h16" /><path d="M7 16v-4M12 16V7M17 16v-6" /></>,
  cake: <><path d="M4 20.5h16M5 20.5v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7" /><path d="M5 15.5c1.2 1 2.3 1 3.5 0s2.3-1 3.5 0 2.3 1 3.5 0 2.3-1 3.5 0M12 11.5V8" /><path d="M12 4.5c.8.9.8 1.8 0 2.5-.8-.7-.8-1.6 0-2.5z" /></>,
  gift: <><rect x="4" y="9" width="16" height="4" rx="1" /><path d="M5.5 13v7h13v-7M12 9v11M12 9c-4 0-5-2-4.2-3.6C8.7 3.6 11.3 4.5 12 9zM12 9c4 0 5-2 4.2-3.6C15.3 3.6 12.7 4.5 12 9z" /></>,
  wallet: <><rect x="3.5" y="6" width="17" height="13" rx="3" /><path d="M20.5 10.5H16a2 2 0 0 0 0 4h4.5" /></>,
  left: <path d="m14.5 6-6 6 6 6" />,
  right: <path d="m9.5 6 6 6-6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  gear: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
  search: <><circle cx="11" cy="11" r="6" /><path d="m15.5 15.5 4.5 4.5" /></>,
  chat: <path d="M4 20l1.3-4A8 8 0 1 1 8.3 19z" />,
  clock: <><circle cx="12" cy="12" r="8" /><path d="M12 7.5V12l3 2" /></>,
  bell: <><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 1.5h-15z" /><path d="M10 20.5h4" /></>,
  key: <><circle cx="8" cy="15.5" r="3.8" /><path d="m11 12.5 8-8M16 7.5l2.5 2.5" /></>,
  exit: <><path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M14.5 8l4 4-4 4M18 12H9.5" /></>,
  doc: <><path d="M6 3.5h8l4 4v13H6z" /><path d="M9 12h6M9 16h4" /></>,
  eye: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  eyeoff: <><path d="M4 4l16 16M9.5 5.8A9 9 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a17 17 0 0 1-3 3.7M6 7.7A16 16 0 0 0 2.5 12S6 18.5 12 18.5c1.5 0 2.9-.4 4-1" /></>,
  alert: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5v5.5M12 16.2v.1" /></>,
  pin: <><path d="M12 20.5s-6.5-5.6-6.5-10.4a6.5 6.5 0 0 1 13 0c0 4.8-6.5 10.4-6.5 10.4z" /><circle cx="12" cy="10" r="2.3" /></>,
  phone: <><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>,
};

export function Icon({ name, className }: { name: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {P[name]}
    </svg>
  );
}
