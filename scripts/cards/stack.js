'use strict';

const { esc, truncate, wrapSvg, cardHeader } = require('../lib/themes');

// Cyberpunk-neon badges for domain skills (zero external URLs): cyan /
// magenta / lime / violet accents from the global neon palette.
const TOOL_ICONS = {
  sec: { bg: '#00F0FF', fg: '#06202A', glyph: 'SEC' },
  cybersecurity: { bg: '#00F0FF', fg: '#06202A', glyph: 'SEC' },
  ai: { bg: '#FF2E93', fg: '#ffffff', glyph: 'AI' },
  'ai / ml': { bg: '#FF2E93', fg: '#ffffff', glyph: 'AI' },
  agt: { bg: '#39FF14', fg: '#0B1F05', glyph: 'AGT' },
  'agentic ai': { bg: '#39FF14', fg: '#0B1F05', glyph: 'AGT' },
  cld: { bg: '#0284C7', fg: '#ffffff', glyph: 'CLD' },
  cloud: { bg: '#0284C7', fg: '#ffffff', glyph: 'CLD' },
  py: { bg: '#00F0FF', fg: '#06202A', glyph: 'PY' },
  python: { bg: '#00F0FF', fg: '#06202A', glyph: 'PY' },
  cpp: { bg: '#00F0FF', fg: '#06202A', glyph: 'C++' },
  'c++': { bg: '#00F0FF', fg: '#06202A', glyph: 'C++' },
  ops: { bg: '#0284C7', fg: '#ffffff', glyph: 'OPS' },
  devops: { bg: '#0284C7', fg: '#ffffff', glyph: 'OPS' },
  lnx: { bg: '#39FF14', fg: '#0B1F05', glyph: 'LNX' },
  linux: { bg: '#39FF14', fg: '#0B1F05', glyph: 'LNX' },
  dkr: { bg: '#0284C7', fg: '#ffffff', glyph: 'DKR' },
  docker: { bg: '#0284C7', fg: '#ffffff', glyph: 'DKR' },
  net: { bg: '#FF2E93', fg: '#ffffff', glyph: 'NET' },
  networking: { bg: '#FF2E93', fg: '#ffffff', glyph: 'NET' },
};

function generateStack(theme, data) {
  const stack = (data.config.stack || []).slice(0, 12);
  const cols = 4;
  const rows = Math.ceil(stack.length / cols);
  const width = 840;
  const cardW = 190;
  const cardH = 62;
  const gapX = 12;
  const gapY = 12;
  const startX = 22;
  const startY = 54;
  const height = startY + rows * cardH + Math.max(0, rows - 1) * gapY + 24;

  const blocks = stack.map((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);

    const iconKey = String(tool.icon || tool.name || '').toLowerCase();
    const meta = TOOL_ICONS[iconKey] || {
      bg: tool.color || theme.greens[3],
      fg: '#ffffff',
      glyph: String(tool.badge || tool.name || 'DEV').slice(0, 3).toUpperCase(),
    };
    const badgeGlyph = String(tool.badge || meta.glyph);

    const level = Math.max(1, Math.min(5, Number(tool.level) || 4));
    const squares = Array.from({ length: 5 }, (_, s) => {
      const fill = s < level ? theme.greens[Math.min(4, s + 1)] : theme.emptyCell;
      return `<rect x="${x + 60 + s * 11}" y="${y + 39}" width="8" height="8" rx="1.5" fill="${fill}"/>`;
    }).join('');

    return `
    <g class="stack-tile st-${i}">
      <rect x="${x + 10}" y="${y + 11}" width="40" height="40" rx="7" fill="${meta.bg}"/>
      <text x="${x + 30}" y="${y + 36}" font-size="${badgeGlyph.length > 2 ? 12 : 15}" font-weight="800" text-anchor="middle" fill="${meta.fg}" class="mono">${esc(badgeGlyph)}</text>
      <text x="${x + 60}" y="${y + 27}" font-size="13" font-weight="600" fill="${theme.text}">${esc(truncate(tool.name, 14))}</text>
      ${squares}
    </g>`;
  });

  const tileRules = stack
    .map((_, i) => {
      const delay = (i * 0.14).toFixed(2);
      return `.st-${i} { animation-delay: ${delay}s; }`;
    })
    .join('\n    ');

  const css = `
    .stack-tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: flipIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes flipIn {
      0%, 2% { opacity: 0; transform: perspective(400px) rotateY(90deg) scale(0.82); }
      12% { opacity: 1; transform: perspective(400px) rotateY(-8deg) scale(1.03); }
      18%, 88% { opacity: 1; transform: perspective(400px) rotateY(0deg) scale(1); }
      96%, 100% { opacity: 0; transform: perspective(400px) rotateY(-90deg) scale(0.82); }
    }
    ${tileRules}
  `;

  const body = `
  ${cardHeader(theme, 'tech.stack --blocks', `${stack.length} SKILLS`, width)}
  ${blocks.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Tech Stack',
    css,
    body,
    theme,
  });
}

module.exports = { generateStack };
