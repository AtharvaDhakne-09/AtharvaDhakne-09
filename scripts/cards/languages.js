'use strict';

const { esc, truncate, wrapSvg, cardHeader } = require('../lib/themes');

function normalize100(langs) {
  const list = (langs && langs.length ? langs : [{ name: 'Code', percent: 100, color: '#39d353' }]).map((l) => ({
    name: l.name,
    percent: Math.max(0, Math.round(Number(l.percent) || 0)),
    color: l.color || '#8b949e',
  }));
  const sum = list.reduce((s, l) => s + l.percent, 0);
  if (sum !== 100 && list.length > 0) {
    list[0].percent = Math.max(0, list[0].percent + (100 - sum));
  }
  return list;
}

function generateLanguages(theme, data) {
  const width = 840;
  const height = 262;
  const langs = normalize100(data.languages);

  // Build 100-square array (each square = 1% of code)
  const cells = [];
  for (const lang of langs) {
    for (let i = 0; i < lang.percent && cells.length < 100; i++) {
      cells.push({ name: lang.name, color: lang.color });
    }
  }
  while (cells.length < 100) {
    cells.push({ name: 'Other', color: theme.muted });
  }

  // 20 columns x 5 rows = 100 squares on the left/center, Legend on the right
  const gridX = 32;
  const gridY = 66;
  const cols = 20;
  const rows = 5;
  const sq = 22;
  const gap = 4;
  const pitch = sq + gap; // 20*26 - 4 = 516px

  const squaresSvg = [];
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / cols);
    const c = i % cols;
    const x = gridX + c * pitch;
    const y = gridY + r * pitch;
    const delayGroup = Math.floor(i / 2); // 50 staggered steps (0..49)
    squaresSvg.push(
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${theme.emptyCell}" opacity="0.45"/>` +
      `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${cells[i].color}" class="lang-sq ls-${delayGroup}"/>`
    );
  }

  // Right-side legend
  const legX = 576;
  const legY = 66;
  const legendSvg = langs.slice(0, 6).map((lang, idx) => {
    const y = legY + idx * 30;
    return `
    <g class="leg-item li-${idx}">
      <rect x="${legX}" y="${y}" width="14" height="14" rx="3" fill="${lang.color}"/>
      <text x="${legX + 24}" y="${y + 12}" font-size="13" font-weight="600" fill="${theme.text}">${esc(truncate(lang.name, 16))}</text>
      <text x="${width - 32}" y="${y + 12}" font-size="13" font-weight="700" text-anchor="end" fill="${theme.muted}" class="mono">${lang.percent}%</text>
    </g>`;
  });

  const delayRules = Array.from({ length: 50 }, (_, g) => {
    const d = (g * 0.055).toFixed(3);
    return `.ls-${g} { animation-delay: ${d}s; }`;
  }).join('\n    ');

  const css = `
    .lang-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: fillSquare 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes fillSquare {
      0%, 2% { opacity: 0; transform: scale(0.25); }
      10% { opacity: 1; transform: scale(1.1); }
      15%, 88% { opacity: 1; transform: scale(1); }
      96%, 100% { opacity: 0; transform: scale(0.25); }
    }
    ${delayRules}
  `;

  const body = `
  ${cardHeader(theme, 'languages.matrix --grid 20x5', '1 SQUARE = 1% OF CODE', width)}
  <rect x="20" y="52" width="540" height="156" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  ${squaresSvg.join('\n  ')}
  <rect x="568" y="52" width="252" height="188" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  ${legendSvg.join('\n  ')}
  <text x="32" y="232" font-size="11.5" fill="${theme.muted}" class="mono">100 squares filling sequentially across top languages</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Languages Breakdown (100 Squares)',
    css,
    body,
    theme,
  });
}

module.exports = { generateLanguages };
