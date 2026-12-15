'use strict';

const { esc, formatNumber, wrapSvg, cardHeader } = require('../lib/themes');

function generateStats(theme, data) {
  const width = 840;
  const height = 266;
  const stats = data.stats || {};

  const items = [
    { key: 'commits', label: 'COMMITS', value: stats.commits ?? 0, maxRef: Math.max(500, stats.commits || 500) },
    { key: 'prs', label: 'PULL REQUESTS', value: stats.prs ?? 0, maxRef: Math.max(50, stats.prs || 50) },
    { key: 'issues', label: 'ISSUES', value: stats.issues ?? 0, maxRef: Math.max(40, stats.issues || 40) },
    { key: 'stars', label: 'STARS EARNED', value: stats.stars ?? 0, maxRef: Math.max(100, stats.stars || 100) },
    { key: 'repos', label: 'REPOSITORIES', value: stats.repos ?? 0, maxRef: Math.max(20, stats.repos || 20) },
  ];

  // Give each tower a balanced visual height between 3 and 7 rows (2 blocks per row = 6..14 blocks)
  const rawMax = Math.max(1, ...items.map((it) => Math.log10((it.value || 1) + 1)));
  const colW = 148;
  const gap = 14;
  const startX = 22;
  const baseY = 204;
  const blockSize = 14;
  const blockGap = 3;
  const pitch = blockSize + blockGap;

  const towers = [];
  const delayClasses = new Set();

  items.forEach((item, colIdx) => {
    const cx = startX + colIdx * (colW + gap);
    const midX = cx + colW / 2;
    const ratio = Math.log10((item.value || 0) + 1) / rawMax;
    const rows = Math.max(2, Math.min(7, Math.round(2 + ratio * 5)));

    // Card backdrop for column
    towers.push(
      `<rect x="${cx}" y="52" width="${colW}" height="196" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>`
    );

    // Ghost placeholder grid (7 rows x 2 cols)
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 2; c++) {
        const bx = midX - blockSize - blockGap / 2 + c * pitch;
        const by = baseY - (r + 1) * pitch;
        towers.push(
          `<rect x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="2.5" fill="${theme.emptyCell}" opacity="0.4"/>`
        );
      }
    }

    // Falling blocks (built bottom-to-top)
    let blockNum = 0;
    for (let r = 0; r < rows; r++) {
      const shadeIdx = Math.min(4, 1 + Math.floor((r / Math.max(1, rows - 1)) * 3));
      for (let c = 0; c < 2; c++) {
        const bx = midX - blockSize - blockGap / 2 + c * pitch;
        const by = baseY - (r + 1) * pitch;
        const stepIdx = colIdx * 3 + r * 2 + c;
        delayClasses.add(stepIdx);
        towers.push(
          `<rect x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="2.5" fill="${theme.greens[shadeIdx]}" class="fall-block fb-${stepIdx}"/>`
        );
        blockNum++;
      }
    }

    // Value & label
    towers.push(
      `<text x="${midX}" y="224" font-size="18" font-weight="800" text-anchor="middle" fill="${theme.text}" class="mono stat-val">${esc(formatNumber(item.value))}</text>`
    );
    towers.push(
      `<text x="${midX}" y="239" font-size="10" font-weight="600" letter-spacing="0.6" text-anchor="middle" fill="${theme.muted}" class="mono">${esc(item.label)}</text>`
    );
  });

  const delayRules = [...delayClasses]
    .map((idx) => `.fb-${idx} { animation-delay: ${(idx * 0.11).toFixed(2)}s; }`)
    .join('\n    ');

  const css = `
    .fall-block {
      transform-box: fill-box;
      transform-origin: center;
      animation: blockDrop 12s cubic-bezier(0.34, 1.35, 0.64, 1) infinite;
    }
    @keyframes blockDrop {
      0%, 2% { opacity: 0; transform: translateY(-95px) scale(0.85); }
      14% { opacity: 1; transform: translateY(2px) scale(1); }
      18%, 88% { opacity: 1; transform: translateY(0) scale(1); }
      96%, 100% { opacity: 0; transform: translateY(10px) scale(0.85); }
    }
    ${delayRules}
  `;

  const body = `
  ${cardHeader(theme, 'github.stats --towers', 'ALL TIME & YEARLY', width)}
  ${towers.join('\n  ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'GitHub Stats',
    css,
    body,
    theme,
  });
}

module.exports = { generateStats };
