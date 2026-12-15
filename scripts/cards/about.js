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

    // Borderless inline layout: hash, then (branch), then the message;
    // date right-aligned. Mono advance estimates keep inline items separated.
    const hashText = item.hash || 'a1b2c3d';
    const branchText = '(' + (item.branch || 'main') + ')';
    const hashX = 100;
    const branchX = Math.round(hashX + hashText.length * 11 * 0.6 + 10);
    const titleX = Math.round(branchX + branchText.length * 11 * 0.6 + 14);
    const maxTitleChars = Math.max(10, Math.floor((width - 104 - titleX) / (13 * 0.55)));

    return `
    ${branchPath}
    <g class="commit-row cr-${idx}">
      <!-- Commit square marker -->
      <rect x="${nodeX - 6}" y="${cy - 6}" width="12" height="12" rx="3" fill="${color}" stroke="${theme.bg}" stroke-width="2"/>
      <!-- Hash + branch, inline (no pills) -->
      <text x="${hashX}" y="${cy + 3}" font-size="11.5" font-weight="700" fill="${color}" class="mono">${esc(hashText)}</text>
      <text x="${branchX}" y="${cy + 3}" font-size="11" fill="${color}" class="mono">${esc(branchText)}</text>
      <!-- Commit message -->
      <text x="${titleX}" y="${cy + 3}" font-size="13" font-weight="600" fill="${theme.text}">${esc(truncate(item.title, maxTitleChars))}</text>
      ${item.date ? `<text x="${width - 20}" y="${cy + 3}" font-size="11" text-anchor="end" fill="${theme.muted}" class="mono">${esc(item.date)}</text>` : ''}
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
  ${cardHeader(theme, 'about  git log --graph --oneline --all', '', width)}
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
