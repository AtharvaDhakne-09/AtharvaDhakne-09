'use strict';

const { esc, truncate, wrapSvg, cardHeader } = require('../lib/themes');

function generateAbout(theme, data) {
  const { config } = data;
  const commits = (config.about || []).slice(0, 5);
  const width = 840;
  const rowH = 52;
  const startY = 58;
  const height = startY + commits.length * rowH + 26;

  const mainLineX = 48;
  const branchLineX = 76;
  const totalRailLen = Math.max(40, (commits.length - 1) * rowH + 16);

  const commitSvg = commits.map((item, idx) => {
    const cy = startY + idx * rowH + 18;
    const isSideBranch = idx > 0 && idx < commits.length - 1 && idx % 2 === 1;
    const nodeX = isSideBranch ? branchLineX : mainLineX;
    const color = theme.accents[item.color] || theme.accent;
    const segStart = idx * rowH;

    let branchPath = '';
    if (isSideBranch) {
      branchPath = `<path d="M ${mainLineX} ${cy - 22} C ${mainLineX} ${cy - 8}, ${branchLineX} ${cy - 14}, ${branchLineX} ${cy} L ${branchLineX} ${cy + 14} C ${branchLineX} ${cy + 26}, ${mainLineX} ${cy + 20}, ${mainLineX} ${cy + 34}" fill="none" stroke="${color}" stroke-width="2" stroke-dasharray="140" class="branch-seg bs-${idx}"/>`;
    }

    return `
    ${branchPath}
    <g class="commit-row cr-${idx}">
      <!-- Commit square marker -->
      <rect x="${nodeX - 6}" y="${cy - 6}" width="12" height="12" rx="3" fill="${color}" stroke="${theme.bg}" stroke-width="2"/>
      <!-- Hash badge -->
      <rect x="100" y="${cy - 11}" width="64" height="20" rx="4" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      <text x="132" y="${cy + 3}" font-size="11" text-anchor="middle" fill="${color}" class="mono">${esc(item.hash || 'a1b2c3d')}</text>
      <!-- Branch tag -->
      <rect x="172" y="${cy - 11}" width="110" height="20" rx="4" fill="${theme.cardBg}" stroke="${color}" stroke-opacity="0.5" stroke-width="1"/>
      <text x="227" y="${cy + 3}" font-size="10.5" text-anchor="middle" fill="${theme.text}" class="mono">${esc(truncate(item.branch || 'main', 14))}</text>
      <!-- Commit message -->
      <text x="296" y="${cy + 3}" font-size="13" font-weight="600" fill="${theme.text}">${esc(truncate(item.title, 58))}</text>
      <text x="100" y="${cy + 21}" font-size="11.5" fill="${theme.muted}" class="mono">${esc(truncate(item.detail, 86))}</text>
    </g>`;
  });

  const stepRules = commits
    .map((_, idx) => {
      const pStart = 8 + idx * 12;
      const pEnd = pStart + 10;
      return `
    .cr-${idx} { animation: commitIn${idx} 13s ease-out infinite; }
    @keyframes commitIn${idx} {
      0%, ${pStart}% { opacity: 0; transform: translateY(-6px); }
      ${pEnd}%, 90% { opacity: 1; transform: translateY(0); }
      97%, 100% { opacity: 0; transform: translateY(-6px); }
    }
    .bs-${idx} { animation: branchDraw${idx} 13s ease-out infinite; }
    @keyframes branchDraw${idx} {
      0%, ${pStart}% { stroke-dashoffset: 140; opacity: 0; }
      ${pEnd}%, 90% { stroke-dashoffset: 0; opacity: 0.9; }
      97%, 100% { stroke-dashoffset: 140; opacity: 0; }
    }`;
    })
    .join('\n');

  const css = `
    .main-rail {
      stroke-dasharray: ${totalRailLen};
      animation: railGrow 13s ease-in-out infinite;
    }
    @keyframes railGrow {
      0%, 4% { stroke-dashoffset: ${totalRailLen}; }
      55%, 90% { stroke-dashoffset: 0; }
      98%, 100% { stroke-dashoffset: ${totalRailLen}; }
    }
    ${stepRules}
  `;

  const body = `
  ${cardHeader(theme, 'git log --graph --oneline --all', 'ABOUT', width)}
  <!-- Main trunk line -->
  <line x1="${mainLineX}" y1="${startY + 12}" x2="${mainLineX}" y2="${startY + 12 + totalRailLen}" stroke="${theme.greens[3]}" stroke-width="2.5" stroke-linecap="round" class="main-rail"/>
  ${commitSvg.join('\n')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'About - Git Log',
    css,
    body,
    theme,
  });
}

module.exports = { generateAbout };
