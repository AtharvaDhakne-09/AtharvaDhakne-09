'use strict';

const THEMES = {
  dark: {
    name: 'dark',
    // Borderless raw-terminal palette: pure black bg, neon-red monochrome ramp.
    // (`greens` kept as the name for the 0..4 contribution ramp used everywhere.)
    bg: '#050505',
    cardBg: '#050505',
    surface: '#121212',
    border: '#050505',
    text: '#F5F5F5',
    muted: '#737373',
    subtle: '#3f3f3f',
    greens: ['#171717', '#3F0A0A', '#7F1D1D', '#B91C1C', '#FF1E1E'],
    avatarRamp: ['#050505', '#3F0A0A', '#7F1D1D', '#B91C1C', '#FF1E1E'],
    emptyCell: '#171717',
    accent: '#FF1E1E',
    accents: {
      green: '#FF1E1E',
      blue: '#FF1E1E',
      purple: '#B91C1C',
      amber: '#7F1D1D',
      red: '#FF1E1E',
      cyan: '#B91C1C',
    },
    monoFont: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    sansFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  },
  light: {
    name: 'light',
    // Borderless raw-terminal palette: clean white bg, crimson monochrome ramp.
    bg: '#FFFFFF',
    cardBg: '#FFFFFF',
    surface: '#F5F5F5',
    border: '#FFFFFF',
    text: '#171717',
    muted: '#737373',
    subtle: '#d4d4d4',
    greens: ['#EDEDED', '#FECACA', '#F87171', '#DC2626', '#991B1B'],
    // Photo luminance ramp on white: bright pixels -> pale pink, shadows -> dark crimson.
    avatarRamp: ['#991B1B', '#DC2626', '#F87171', '#FCA5A5', '#FECACA'],
    emptyCell: '#EDEDED',
    accent: '#DC2626',
    accents: {
      green: '#DC2626',
      blue: '#DC2626',
      purple: '#991B1B',
      amber: '#B91C1C',
      red: '#DC2626',
      cyan: '#991B1B',
    },
    monoFont: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    sansFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  },
};

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function truncate(str, maxLen) {
  const s = String(str ?? '');
  if (s.length <= maxLen) return s;
  return s.slice(0, Math.max(0, maxLen - 3)) + '...';
}

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function formatNumber(n) {
  const num = Number(n) || 0;
  if (num >= 1000000) return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  if (num >= 10000) return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
  return num.toLocaleString('en-US');
}

function wrapSvg({ width, height, title, css, body, theme }) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    * { box-sizing: border-box; }
    text { font-family: ${theme.sansFont}; }
    .mono { font-family: ${theme.monoFont}; }
    ${css || ''}
  </style>
  <rect x="0" y="0" width="${width}" height="${height}" fill="${theme.bg}"/>
  ${body}
</svg>
`;
}

function cardHeader(theme, title, rightLabel, width) {
  // Minimal borderless section header: tiny accent square + mono command text.
  return `
  <g class="card-header">
    <rect x="20" y="19" width="9" height="9" rx="1.5" fill="${theme.greens[4]}"/>
    <text x="38" y="28" font-size="12.5" font-weight="700" letter-spacing="0.4" fill="${theme.text}" class="mono">${esc(title)}</text>
    ${rightLabel ? `<text x="${width - 20}" y="28" font-size="11" text-anchor="end" fill="${theme.muted}" class="mono">${esc(rightLabel)}</text>` : ''}
  </g>`;
}

module.exports = {
  THEMES,
  esc,
  truncate,
  mulberry32,
  hashString,
  formatNumber,
  wrapSvg,
  cardHeader,
};
