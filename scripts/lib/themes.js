'use strict';

const THEMES = {
  dark: {
    name: 'dark',
    bg: '#0d1117',
    cardBg: '#161b22',
    surface: '#21262d',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#8b949e',
    subtle: '#484f58',
    greens: ['#1b222c', '#0e4429', '#006d32', '#26a641', '#39d353'],
    emptyCell: '#1b222c',
    accent: '#39d353',
    accents: {
      green: '#39d353',
      blue: '#58a6ff',
      purple: '#bc8cff',
      amber: '#d29922',
      red: '#f85149',
      cyan: '#39c5cf',
    },
    monoFont: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
    sansFont: '-apple-system, BlinkMacSystemFont, "Segoe UI", Helvetica, Arial, sans-serif',
  },
  light: {
    name: 'light',
    bg: '#ffffff',
    cardBg: '#f6f8fa',
    surface: '#eaeef2',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#656d76',
    subtle: '#afb8c1',
    greens: ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'],
    emptyCell: '#ebedf0',
    accent: '#2da44e',
    accents: {
      green: '#1a7f37',
      blue: '#0969da',
      purple: '#8250df',
      amber: '#9a6700',
      red: '#cf222e',
      cyan: '#1b7c83',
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
  <rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="12" fill="${theme.bg}" stroke="${theme.border}" stroke-width="1"/>
  ${body}
</svg>
`;
}

function cardHeader(theme, title, rightLabel, width) {
  return `
  <g class="card-header">
    <rect x="20" y="18" width="10" height="10" rx="2" fill="${theme.greens[4]}"/>
    <rect x="33" y="18" width="10" height="10" rx="2" fill="${theme.greens[2]}"/>
    <text x="52" y="27" font-size="13" font-weight="700" letter-spacing="0.4" fill="${theme.text}" class="mono">${esc(title)}</text>
    ${rightLabel ? `<text x="${width - 22}" y="27" font-size="11.5" text-anchor="end" fill="${theme.muted}" class="mono">${esc(rightLabel)}</text>` : ''}
    <line x1="20" y1="38" x2="${width - 20}" y2="38" stroke="${theme.border}" stroke-width="1"/>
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
