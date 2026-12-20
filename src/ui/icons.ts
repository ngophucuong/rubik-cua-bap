import { svg } from './dom';

const S = (d: string, opts: { fill?: boolean; sw?: number; color?: string; vb?: string } = {}) =>
  `<svg viewBox="${opts.vb ?? '0 0 24 24'}" fill="${opts.fill ? opts.color ?? 'currentColor' : 'none'}" stroke="${opts.fill ? 'none' : opts.color ?? 'currentColor'}" stroke-width="${opts.sw ?? 2.4}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const ICON = {
  back: S('<path d="M15 5l-7 7 7 7"/>', { sw: 2.8 }),
  home: S('<path d="M3 11.5L12 4l9 7.5"/><path d="M5.5 10v10h13V10"/>'),
  check: S('<path d="M4.5 12.5l5 5L19.5 7"/>', { sw: 3.2 }),
  cross: S('<path d="M6 6l12 12M18 6L6 18"/>', { sw: 3.2 }),
  undo: S('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>'),
  replay: S('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4h4"/>'),
  pause: S('<rect x="6" y="5" width="4" height="14" rx="1.5"/><rect x="14" y="5" width="4" height="14" rx="1.5"/>', { fill: true }),
  play: S('<path d="M7 4.5v15l12.5-7.5z"/>', { fill: true }),
  speaker: S('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/><path d="M19 6a8.5 8.5 0 0 1 0 12"/>', { sw: 2.2 }),
  mute: S('<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>', { sw: 2.2 }),
  lost: S('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14"/><path d="M12 17.5h.01"/>'),
  camera: S('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>', { sw: 2.2 }),
  lock: S('<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>', { sw: 2.2 }),
  star: S('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>', { fill: true, color: '#FFC21A' }),
  starOutline: S('<path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/>', { sw: 1.8 }),
  turtle: S('<ellipse cx="12" cy="13" rx="7" ry="5"/><circle cx="20.5" cy="12" r="1.8"/><path d="M7 17.5l-1 2M17 17.5l1 2M5 13H3"/>', { sw: 2 }),
  rabbit: S('<ellipse cx="11" cy="15" rx="6" ry="4.5"/><circle cx="17.5" cy="11" r="2.6"/><path d="M17 8.5c-.5-2.5 0-5 1-5.5s1.6 2.4 1 5.8"/><path d="M15.5 8.7c-1.5-2-2-4.3-1.3-5s2 1.6 2.4 4.4"/>', { sw: 1.8 }),
  foot: S('<ellipse cx="12" cy="15" rx="4.2" ry="5.5"/><circle cx="8.6" cy="6.5" r="1.4"/><circle cx="11.6" cy="5" r="1.4"/><circle cx="14.8" cy="5.8" r="1.4"/>', { fill: true }),
  feet: S('<ellipse cx="6.5" cy="15" rx="3" ry="4.2"/><ellipse cx="17.5" cy="11" rx="3" ry="4.2"/><circle cx="5" cy="8.5" r="1"/><circle cx="7.5" cy="8" r="1"/><circle cx="16" cy="4.5" r="1"/><circle cx="18.5" cy="4" r="1"/>', { fill: true }),
  route: S('<circle cx="5" cy="18" r="2.5"/><path d="M7.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/><path d="M14 2l3 2-3 2"/>', { sw: 2.2 }),
  eye: S('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', { sw: 2.2 }),
  flip: S('<path d="M4 9a8 8 0 0 1 14-3l2 2"/><path d="M20 4v4h-4"/><path d="M20 15a8 8 0 0 1-14 3l-2-2"/><path d="M4 20v-4h4"/>', { sw: 2.2 }),
  shuffle: S('<path d="M3 7h3c4 0 6 10 10 10h5"/><path d="M3 17h3c1.6 0 2.8-1.5 3.8-3.4M14 9c.8-1.2 1.6-2 3-2h4"/><path d="M18 4l3 3-3 3M18 14l3 3-3 3"/>', { sw: 2.2 }),
  book: S('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>', { sw: 2.2 }),
  gear: S('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>', { sw: 2.2 }),
  trash: S('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', { sw: 2.2 }),
  download: S('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', { sw: 2.2 }),
  upload: S('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>', { sw: 2.2 }),
  palette: S('<path d="M12 3a9 9 0 1 0 0 18c1.2 0 2-.8 2-2 0-1.4-1.2-1.6-1.2-3 0-1.2 1-2 2.2-2H18a3 3 0 0 0 3-3c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1.3"/><circle cx="10" cy="7" r="1.3"/><circle cx="15" cy="7" r="1.3"/>', { sw: 2 }),
};

export const icon = (k: keyof typeof ICON, cls = 'ic') => svg(ICON[k], cls);
