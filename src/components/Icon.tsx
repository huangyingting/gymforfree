const paths = {
  search: 'M20 20l-5-5 M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
  close: 'M5 5l14 14M5 19L19 5',
  arrow: 'M4 12h16m-7-7 7 7-7 7',
  down: 'm6 9 6 6 6-6',
  reset: 'M4 10a8 8 0 1 1 1 7M4 4v6h6',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 1 1 16 0',
  check: 'm4 12 5 5L20 6',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  workout: 'm4 8 3-3 12 12-3 3zM2 12l10-10M12 22l10-10M3 6l3-3M18 21l3-3',
  plan: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 3v5m8-5v5M3 11h18M8 16h3',
  explore: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M16 8l-2.5 5.5L8 16l2.5-5.5z',
  rotate: 'M5 16c-2-1-3-2-3-4 0-3 4-5 10-5s10 2 10 5-4 5-10 5H9m3-3-3 3 3 3',
  alert: 'M12 8v5m0 3v.1M3 20h18L12 3z',
  play: 'M7 4v16l13-8z',
  pause: 'M8 5v14m8-14v14',
};

export function Icon({ name, size = 20 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"
      stroke="currentColor" strokeWidth={name === 'pause' ? 3.5 : 1.8}
      strokeLinecap="round" strokeLinejoin="round" fill={name === 'play' ? 'currentColor' : 'none'}>
      <path d={paths[name]} />
    </svg>
  );
}
