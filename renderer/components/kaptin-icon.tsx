import React from 'react';

// The Kaptin app icon, drawn inline so it never depends on a file path (pages load from file://,
// where "/static/..." doesn't resolve to the app's own files). Same geometry as
// design/kaptin/final/icon-dark.svg: an ink squircle with the mark in 12-unit blocks on a 14 pitch.

const GRID = ['##...##', '#.....#', '..R.R..', '...#...', '..R.R..', '#.....#', '##...##'];
const UNIT = 520 / 96;
const OFFSET = (1024 - (96 * UNIT)) / 2;

const blocks = GRID.flatMap((line, row) => [...line].flatMap((ch, col) => ch === '.' ? [] : [{row, col, red: ch === 'R'}]));

const KaptinIcon = ({size = 72}: {size?: number}) => (
  <svg width={size} height={size} viewBox="0 0 1024 1024" aria-label="Kaptin">
    <defs>
      <linearGradient id="kaptin-icon-ink" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2A2A2C"/>
        <stop offset="1" stopColor="#111112"/>
      </linearGradient>
    </defs>
    <rect x="100" y="100" width="824" height="824" rx="185" fill="url(#kaptin-icon-ink)"/>
    {blocks.map(({row, col, red}) => (
      <rect
        key={`${row}-${col}`}
        x={OFFSET + (col * 14 * UNIT)}
        y={OFFSET + (row * 14 * UNIT)}
        width={12 * UNIT}
        height={12 * UNIT}
        rx={3 * UNIT}
        fill={red ? '#FF3B30' : '#FFFFFF'}
      />
    ))}
  </svg>
);

export default KaptinIcon;
