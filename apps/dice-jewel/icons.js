const paths = {
  roll: 'M9 4 3 8v8l7 4 7-4V8L9 4Zm-6 4 7 4 7-4m-7 4v8m5-16 4 2 2 4M7 13v.1m6 2v.1',
  speaker: 'M3 9h4l5-4v14l-5-4H3Zm13 0a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12',
  muted: 'M3 9h4l5-4v14l-5-4H3Zm13 1 5 5m0-5-5 5',
  history: 'M4 11a8 8 0 1 1 1 5M4 5v6h6m2-4v5l3 2',
  help: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3v.12',
  minus: 'M6 12h12',
  plus: 'M5 12h14M12 5v14',
  next: 'M9 5l7 7-7 7',
  back: 'M20 12H4m7-7-7 7 7 7',
  close: 'M6 6l12 12M18 6 6 18',
  shelf: 'M4 4h12v16H4zM8 4v16m10-15 3 14',
  save: 'M6 3h12a1 1 0 0 1 1 1v17l-7-4.8L5 21V4a1 1 0 0 1 1-1Z',
  more: 'M5 12h.1m6.9 0h.1m6.9 0h.1',
  mark: 'M12 1 22 7v10l-10 6-10-6V7Zm0 0L6 15h12L12 1Zm0 22-6-8-4-8 10 4 10-4-4 8-6 8Z',
  undo: 'M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12',
  redo: 'M15 5l5 5-5 5m5-5H10a6 6 0 0 0 0 12',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  group: 'M12 2l5 3v6l-5 3-5-3V5Zm-5 9-5 3v6l5 3 5-3v-6l5-3 5 3v6l-5 3-5-3',
  split: 'm2 7 10-5 10 5-10 5zm0 5 10 5 10-5M2 17l10 5 10-5',
  link: 'M10 7H8a5 5 0 0 0 0 10h2m4-10h2a5 5 0 0 1 0 10h-2M8 12h8',
  down: 'm6 9 6 6 6-6',
  shuffle:
    'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.5-1.7 5-3.6M14 9c1.3-2 2.4-3 4-3h3m-3-3 3 3-3 3',
  trash: 'M4 6h16M9 6V3h6v3m3 0-1 15H7L6 6m4 4v7m4-7v7',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  check: 'm4 12 5 5L20 6',
}
export const icon = (name) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="' +
  (name === 'more' ? 3.4 : 1.65) +
  '" aria-hidden="true"><path d="' +
  paths[name] +
  '"/></svg>'
export const shapes = [
  'M18 2 32 10v16l-14 8-14-8V10Zm0 0L8 24h20L18 2ZM4 10l4 14 10 10 10-10 4-14M4 10l9 3m10 0 9-3',
  'M18 1 31 18 18 35 5 18Zm0 0-5 20 5 14 5-14-5-20ZM5 18l8 3h10l8-3',
  'M18 1 29 8v20l-11 7-11-7V8Zm0 0-5 9v16l5 9 5-9V10Zm-11 7 6 2h10l6-2M7 28l6-2h10l6 2',
  'M11 3h14l8 8v14l-8 8H11l-8-8V11Zm2 5h10l5 5v10l-5 5H13l-5-5V13ZM3 11l5 2m15-5 2-5m3 20 5 2m-20 3-2 5',
].map(
  (d) =>
    '<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linejoin="round" aria-hidden="true"><path d="' +
    d +
    '"/></svg>',
)
