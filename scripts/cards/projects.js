'use strict';

const { esc, truncate, formatNumber, wrapSvg, cardHeader } = require('../lib/themes');

function renderProjectCardContent(theme, project, x, y, w, h, idx) {
  const squares = Array.from({ length: 5 }, (_, s) => {
    const shade = theme.greens[Math.min(4, 1 + ((idx + s) % 4))];
    return `<rect x="${x + w - 76 + s * 11}" y="${y + 18}" width="8" height="8" rx="1.5" fill="${shade}" class="p-sq ps-${(idx + s) % 5}"/>`;
  }).join('');

  const desc = truncate(project.description || '', 54);
  const langColor = project.languageColor || theme.accent;

  return `
  <a href="${esc(project.url || 'https://github.com')}" target="_blank" rel="noopener noreferrer">
    <g class="proj-card pc-${idx}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="9" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
      <!-- Repo icon (pixel book/folder) -->
      <rect x="${x + 16}" y="${y + 16}" width="12" height="14" rx="2" fill="none" stroke="${theme.muted}" stroke-width="1.6"/>
      <line x1="${x + 20}" y1="${y + 20}" x2="${x + 24}" y2="${y + 20}" stroke="${theme.accent}" stroke-width="1.6"/>
      <text x="${x + 36}" y="${y + 27}" font-size="14" font-weight="700" fill="${theme.accents.blue}" class="mono">${esc(truncate(project.name, 26))}</text>
      ${squares}

      <text x="${x + 16}" y="${y + 54}" font-size="12" fill="${theme.muted}">${esc(desc)}</text>

      <!-- Bottom metadata -->
      <rect x="${x + 16}" y="${y + h - 28}" width="10" height="10" rx="2.5" fill="${langColor}"/>
      <text x="${x + 32}" y="${y + h - 19}" font-size="11.5" fill="${theme.text}" class="mono">${esc(truncate(project.language || 'Code', 14))}</text>

      <text x="${x + w - 92}" y="${y + h - 19}" font-size="11.5" fill="${theme.muted}" class="mono">★ ${esc(formatNumber(project.stars ?? 0))}</text>
      <text x="${x + w - 36}" y="${y + h - 19}" font-size="11.5" fill="${theme.muted}" class="mono">⑂ ${esc(formatNumber(project.forks ?? 0))}</text>
    </g>
  </a>`;
}

const SHARED_CSS = `
  .proj-card {
    transform-box: fill-box;
    transform-origin: center;
    animation: cardPop 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }
  @keyframes cardPop {
    0%, 2% { opacity: 0; transform: translateY(8px) scale(0.96); }
    14%, 88% { opacity: 1; transform: translateY(0) scale(1); }
    96%, 100% { opacity: 0; transform: translateY(4px) scale(0.96); }
  }
  .pc-0 { animation-delay: 0.05s; }
  .pc-1 { animation-delay: 0.22s; }
  .pc-2 { animation-delay: 0.39s; }
  .pc-3 { animation-delay: 0.56s; }

  .p-sq { animation: sqPulse 3.2s ease-in-out infinite; }
  @keyframes sqPulse {
    0%, 100% { opacity: 0.55; }
    50% { opacity: 1; }
  }
  .ps-0 { animation-delay: 0s; }
  .ps-1 { animation-delay: 0.3s; }
  .ps-2 { animation-delay: 0.6s; }
  .ps-3 { animation-delay: 0.9s; }
  .ps-4 { animation-delay: 1.2s; }
`;

const PROJECTS_PER_PAGE = 4;

function paginateProjects(projects, perPage = PROJECTS_PER_PAGE) {
  const pages = [];
  const list = projects || [];
  for (let i = 0; i < list.length; i += perPage) {
    pages.push(list.slice(i, i + perPage));
  }
  return pages.length ? pages : [[]];
}

function generateProjectsPage(theme, pageProjects, pageIndex, totalPages) {
  const width = 840;
  const cardW = 392;
  const cardH = 104;
  const gapX = 16;
  const gapY = 14;
  const startX = 20;
  const startY = 54;
  const rows = Math.max(1, Math.ceil(pageProjects.length / 2));
  const height = startY + rows * cardH + Math.max(0, rows - 1) * gapY + 20;

  const cards = pageProjects.map((p, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    return renderProjectCardContent(theme, p, x, y, cardW, cardH, idx);
  });

  const body = `
  ${cardHeader(theme, `featured.projects --page ${pageIndex + 1}/${totalPages}`, 'CLICK TO OPEN REPO', width)}
  ${cards.join('\n  ')}
  `;

  return wrapSvg({
    width,
    height,
    title: `Featured Projects (page ${pageIndex + 1} of ${totalPages})`,
    css: SHARED_CSS,
    body,
    theme,
  });
}

module.exports = { paginateProjects, generateProjectsPage, PROJECTS_PER_PAGE };
