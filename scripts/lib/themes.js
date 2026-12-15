'use strict';

const THEMES = {
  dark: {
    name: 'dark',
    // Cyberpunk Neon (dark): deep obsidian bg, electric cyan primary accent,
    // acid lime / hot magenta secondaries. `greens` is the 0..4 contribution
    // ramp (empty -> dim cyan -> cyan -> magenta -> lime) used everywhere.
    bg: '#0B0F19',
    cardBg: '#111827',
    surface: '#111827',
    border: '#2A3654',
    text: '#E6F1FF',
    muted: '#8B9BB4',
    subtle: '#3B4A63',
    greens: ['#1E2638', '#0E7490', '#00F0FF', '#FF2E93', '#39FF14'],
    avatarRamp: ['#1E2638', '#0E7490', '#00F0FF', '#FF2E93', '#39FF14'],
    emptyCell: '#1E2638',
    accent: '#00F0FF',
    accents: {
      green: '#00F0FF',
      blue: '#00F0FF',
      purple: '#FF2E93',
      amber: '#39FF14',
      red: '#FF2E93',
      cyan: '#00F0FF',
    },
    monoFont: "'JetBrains Mono', 'Fira Code', 'SF Mono', ui-monospace, 'Cascadia Code', Consolas, monospace",
    sansFont: "'Inter', 'JetBrains Mono', 'Fira Code', 'SF Mono', system-ui, -apple-system, sans-serif",
  },
  light: {
    name: 'light',
    // Cyberpunk Neon (light): pale blue-white bg, sky/cyan primary accent,
    // violet secondary, magenta tertiary. Ramp: empty -> sky -> blue -> violet -> magenta.
    bg: '#F4F7FB',
    cardBg: '#FFFFFF',
    surface: '#FFFFFF',
    border: '#D8E2F0',
    text: '#0F172A',
    muted: '#64748B',
    subtle: '#CBD5E1',
    greens: ['#E6EEF7', '#7DD3FC', '#0284C7', '#7C3AED', '#DB2777'],
    // Photo luminance ramp on white: bright pixels -> pale sky, shadows -> magenta.
    avatarRamp: ['#DB2777', '#7C3AED', '#0284C7', '#38BDF8', '#BAE6FD'],
    emptyCell: '#E6EEF7',
    accent: '#0284C7',
    accents: {
      green: '#0284C7',
      blue: '#0284C7',
      purple: '#7C3AED',
      amber: '#DB2777',
      red: '#DB2777',
      cyan: '#0284C7',
    },
    monoFont: "'JetBrains Mono', 'Fira Code', 'SF Mono', ui-monospace, 'Cascadia Code', Consolas, monospace",
    sansFont: "'Inter', 'JetBrains Mono', 'Fira Code', 'SF Mono', system-ui, -apple-system, sans-serif",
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
  // Borderless section header: 10px primary-accent square + large bold sans title.
  return `
  <g class="card-header">
    <rect x="20" y="20" width="10" height="10" rx="2" fill="${theme.accent}"/>
    <text x="40" y="34" font-size="19" font-weight="700" fill="${theme.text}">${esc(title)}</text>
    ${rightLabel ? `<text x="${width - 20}" y="32" font-size="12" text-anchor="end" fill="${theme.muted}">${esc(rightLabel)}</text>` : ''}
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
