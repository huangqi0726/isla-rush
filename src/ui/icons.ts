const paths: Record<string, string> = {
  walk: '<circle cx="14" cy="4" r="2"/><path d="m5 13 2-4 5-2 3 5 4 1m-7-6-2 8-5 6m5-7 5 3 1 5"/>',
  run: '<circle cx="16" cy="4" r="2" fill="currentColor" stroke="none"/><path d="m6 10 3-3 5 1 3 4 4-2m-7-2-4 6 5 2 2 5m-7-7-3 4H2M2 5h4M2 13h3"/>',
  jump: '<path d="M4 19h16M12 16V3m-5 5 5-5 5 5"/>',
  letter: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="m3 7 9 6 9-6m-18 11 6-7m12 7-6-7"/>',
  portrait:
    '<circle cx="12" cy="8" r="3.5"/><path d="M5.5 19a6.5 6.5 0 0 1 13 0M2 6V3h4m12 0h4v3M2 18v3h4m12 0h4v-3"/>',
  pelican:
    '<path fill="currentColor" stroke="none" d="M1 14 9 7 7 11 16 5 13 10Q17 13 20 9L18 7 23 9 20 12C18 18 12 19 7 17L2 20 6 15ZM7 13l4-2-2 3 3 1Z" fill-rule="evenodd"/>',
  talk: '<path d="M5 4h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-6 4v-4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/><path d="M7 10h.2m4.7 0h.2m4.7 0h.2" stroke-width="2.7"/>',
  fish: '<path d="M7 12Q13 3 22 12 13 21 7 12ZM7 12 2 8v8l5-4Zm5-4-2-3 6 2m-4 9-1 3 5-2"/><circle cx="17" cy="11" r=".75"/>',
  cloud: '<path d="M5.8 19C.6 18.4.9 10.6 6 10q1.3-6.8 7.1-5.2Q17 6 17.5 10q4.5 0 4.5 4.5T17.5 19Z"/>',
  sun: '<circle cx="12" cy="12" r="4.8"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>',
  moon: '<path d="M20.7 15.6A9.3 9.3 0 0 1 8.4 3.3a9.4 9.4 0 1 0 12.3 12.3Z"/>',
  snow: '<path d="M12 2v20M3.4 7l17.2 10M3.4 17l17.2-10M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3.8-1L7 5m10 14-.8-4 3.8-1m-13 5 .8-4-3.8-1M17 5l-.8 4 3.8 1"/>',
  rain: '<path d="M5.8 14A4.2 4.2 0 0 1 6 6q5.5-8.3 11 0a4.3 4.3 0 1 1 .8 8zM7 17l-1.4 3m7.6-3-1.6 4m7-4-1.4 3"/>',
  haze: '<path d="M3 6h12M7 10h14M2 14h16M6 18h15"/>',
  book: '<rect x="4" y="2.5" width="16" height="19" rx="2.5"/><path d="M8 3v18m4-14h5m-5 4h3m-3 6h5"/>',
  charm: '<path d="M5 21h14L21 8l-5 4-4-9-4 9-5-4zM6 17h12"/>',
  play: '<path d="M6.8 4c0-.9.8-1.3 1.6-.8l12.1 8a1 1 0 0 1 0 1.6l-12.1 8c-.8.5-1.6.1-1.6-.8z" fill="currentColor"/>',
  next: '<path d="m5 5 6 7-6 7m8-14 6 7-6 7" stroke-width="3"/>',
  arrow: '<path d="M4 12h16m-7-7 7 7-7 7" stroke-width="2.6"/>',
  left: '<path d="m14.7 4-8 8 8 8" stroke-width="3"/>',
  right: '<path d="m9.3 4 8 8-8 8" stroke-width="3"/>',
  pause: '<path d="M8 5v14m8-14v14" stroke-width="4.5"/>',
  close: '<path d="m5 5 14 14M19 5 5 19" stroke-width="2.8"/>',
  sound: '<path d="M11 3.9 5.7 8.5H2.6v7h3.1l5.3 4.6zM15 8q4 4 0 8m3-11q7 7 0 14"/>',
  mute: '<path d="M11 3.9 5.7 8.5H2.6v7h3.1l5.3 4.6zM15.4 9 21 15m0-6-5.6 6"/>',
  music:
    '<path d="M9 18V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="18.5" rx="3" ry="2.5"/><ellipse cx="18" cy="15.4" rx="3" ry="2.5"/>',
  settings:
    '<path d="m9.6 4 .6-2h3.6l.6 2 2 .9 2-.8 2.5 2.5-.8 2 .9 2 2 .6v2.7l-2 .6-.9 2 .8 2-2.5 2.4-2-.8-2 .9-.6 1.5h-3.6L9.6 21l-2-.9-2 .8-2.5-2.4.8-2-.9-2-2-.6v-2.7l2-.6.9-2-.8-2L5.6 4l2 .9z" transform="translate(1 0) scale(.92)"/><circle cx="12" cy="11.8" r="3.4"/>',
  map: '<path d="M2.7 5.7 9 3l6 2.7L21.3 3v15.3L15 21l-6-2.7L2.7 21zM9 3v15.3M15 5.7V21"/>',
  pin: '<path d="M19.5 10C19.5 15 12 22 12 22S4.5 15 4.5 10a7.5 7.5 0 1 1 15 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  camera:
    '<path d="M3 6.8h4L9 4h6l2 2.8h4q1 0 1 1.5v10.3q0 1.4-1.5 1.4h-17Q2 20 2 18.6V8.3Q2 6.8 3 6.8"/><circle cx="12" cy="13" r="4"/>',
  home: '<path d="m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9"/>',
  garage:
    '<path d="M3 11.5 5.5 6q.5-1.5 2-1.5h9q1.5 0 2 1.5l2.5 5.5M2 8.4l2.2.3m17.8-.3-2.2.3M2.5 13q0-2 2-2h15q2 0 2 2v4.4h-19zM4 18v2m16-2v2m-14-6h2m8 0h2"/>',
  flag: '<path d="M5 21V4q4-3 8-1t8 .2v10q-4 2-8 0t-8 1"/><path d="M6 4h3v4H6zm7 0h4v4h-4zm-4 4h4v4H9zm8 0h4v5h-4z" stroke="none" fill="currentColor"/>',
  reset: '<path d="M3.2 12a9 9 0 1 0 2.3-6M3 3v5h5"/>',
  rewind: '<path d="m11 5-9 7 9 7V5Zm10 0-9 7 9 7V5Z" fill="currentColor"/>',
  boost: '<path d="M14.1 1.8 4.7 13h6.1L9.5 22l10-12H13Z" fill="currentColor"/>',
  star: '<path d="m12 2 3.1 6.3 6.9 1-5 4.9 1.2 6.9-6.2-3.3-6.2 3.3L7 14.2l-5-4.9 6.9-1Z" fill="currentColor"/>',
  trophy: '<path d="M6 3h12v4q0 8-6 8T6 7zm0 2H2q0 7 6 7m10-7h4q0 7-6 7m-4 3v5m-5 1h10"/>',
  clock: '<circle cx="12" cy="13" r="8.5"/><path d="M12 8v5l4 2M10 1h4"/>',
  help: '<circle cx="12" cy="12" r="9.4"/><path d="M9 9a3 3 0 1 1 4 3c-.8.3-1 .9-1 2m0 3h.01"/>',
  keys: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5.9 9h.01m3.9 0h.01m4.1 0h.01m3.9 0h.01M6 12h.01m3.9 0h.01m4.1 0h.01m3.9 0h.01M8.5 15.5h7"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/>',
  brake:
    '<path d="M5 19a10 10 0 0 1 0-14m14 0a10 10 0 0 1 0 14"/><circle cx="12" cy="12" r="6.6"/><path d="M12 8.8v4.1m0 2.4v.01"/>',
  up: '<path d="m5 15 7-7 7 7" stroke-width="3"/>',
  down: '<path d="m5 9 7 7 7-7" stroke-width="3"/>',
  full: '<path d="M8 3H3v5m18 0V3h-5m0 18h5v-5M3 16v5h5"/>',
  save: '<path d="M12 2v13m-5-5 5 5 5-5M4 15v6h16v-6"/>',
  route: '<path d="M4 20 20 4l-6 17-3-8-8-3L20 4"/>',
  check: '<path d="m4 12 5 5L20 6" stroke-width="3"/>',
}
export const icon = (name: string) =>
  '<svg viewBox="0 0 24 24" class="i i-' +
  name +
  '" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  (paths[name] ?? '') +
  '</svg>'
export const ctl = (action: string, symbol: string, title: string, cls = 'dot') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '" title="' +
  title +
  '" aria-label="' +
  title +
  '">' +
  icon(symbol) +
  '</button>'
export const btn = (action: string, symbol: string, title: string, cls = 'action') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '">' +
  (symbol ? icon(symbol) : '') +
  '<span>' +
  title +
  '</span></button>'
export const stars = (count: number) =>
  '<span class="stars">' +
  [1, 2, 3].map(i => '<i class="' + (i <= count ? 'on' : '') + '">' + icon('star') + '</i>').join('') +
  '</span>'
