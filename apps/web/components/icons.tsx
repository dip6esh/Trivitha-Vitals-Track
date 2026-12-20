const PATHS = {
  plus: 'M12 5v14M5 12h14',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  del: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13',
  arch: 'M4 8h16v12H4zM3 4h18v4H3zM10 12h4',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zm10-3a3 3 0 100 6 3 3 0 000-6z',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20 14A8 8 0 0110 4a8 8 0 1010 10z',
  bp: 'M12 20s-8-5-8-11a4 4 0 018-2 4 4 0 018 2c0 6-8 11-8 11z',
  sugar: 'M12 3s6 7 6 11a6 6 0 01-12 0c0-4 6-11 6-11z',
  spo2: 'M12 4v9m0 0l-4 3m4-3l4 3M8 8c-3 1-5 6-4 11 2 1 4 0 4-3zm8 0c3 1 5 6 4 11-2 1-4 0-4-3z',
  pulse: 'M3 12h4l3-7 4 14 3-7h4',
  temperature: 'M14 14V5a2 2 0 00-4 0v9a4 4 0 104 0z',
  weight: 'M5 4h14l1 16H4zM9 9a4 4 0 016 0l-3 3',
  note: 'M6 3h9l4 4v14H6zM9 12h7M9 16h5',
  cal: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  filter: 'M4 5h16l-6 8v6l-4-2v-4z',
  sort: 'M8 4v16m-4-4l4 4 4-4M16 20V4m-4 4l4-4 4 4',
  x: 'M6 6l12 12M18 6L6 18',
  down: 'M12 4v11m-5-5l5 5 5-5M5 20h14',
  people: 'M9 11a4 4 0 100-8 4 4 0 000 8zm-7 10c0-4 3-7 7-7s7 3 7 7M16 4a4 4 0 010 7m2 3c3 1 4 4 4 7',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg className="ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
