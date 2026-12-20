const paths = {
  studio:'M3 12h4l3-9 4 18 3-9h4',
  audit:'M3 3v18h18 M8 15v-4m5 4V5m5 10V8',
  book:'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  moon:'M20 14A9 9 0 0 1 10 3a9 9 0 1 0 10 11Z',
  sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  edit:'M4 16 17 3l4 4L8 20l-5 1ZM14 6l4 4',
  down:'m6 9 6 6 6-6',
  arrow:'M3 12h17m-6-6 6 6-6 6',
  verify:'M12 2 3 6v5q0 7 9 11 9-4 9-11V6ZM8 12l3 3 5-6',
  block:'M8 2h8l6 6v8l-6 6H8l-6-6V8ZM12 7v6m0 3v.5',
  chat:'M4 4h16q1 0 1 2v10q0 2-2 2H9l-5 4v-4q-2 0-2-2V6q0-2 2-2ZM7 9h9m-9 4h6',
  user:'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 6 0 0 1 16 0',
  copy:'M9 9h12v12H9ZM15 5V3H3v12h2',
  close:'M5 5l14 14M19 5 5 19',
  play:'M6 4v16l13-8Z',
  layers:'m12 3 10 5-10 5L2 8ZM2 12l10 5 10-5M2 16l10 5 10-5',
  check:'m4 12 5 5L20 6',
  expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
  target:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  rotate:'M3 10a9 9 0 1 1 2 8M3 4v6h6'
}
export const icon = (name,size=18)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[name]}"/></svg>`
