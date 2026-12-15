'use strict';

const { esc, truncate, wrapSvg, cardHeader } = require('../lib/themes');

const LINK_META = {
  instagram: {
    color: '#e1306c',
    icon: (x, y, fg) => `
      <rect x="${x}" y="${y}" width="18" height="18" rx="5" fill="none" stroke="${fg}" stroke-width="1.8"/>
      <circle cx="${x + 9}" cy="${y + 9}" r="4" fill="none" stroke="${fg}" stroke-width="1.8"/>
      <circle cx="${x + 14}" cy="${y + 4}" r="1.2" fill="${fg}"/>`,
  },
  github: {
    color: '#39d353',
    icon: (x, y, fg) => `
      <path d="M ${x + 9} ${y + 1} C ${x + 4.5} ${y + 1} ${x + 1} ${y + 4.5} ${x + 1} ${y + 9} C ${x + 1} ${y + 12.6} ${x + 3.3} ${y + 15.6} ${x + 6.5} ${y + 16.7} C ${x + 6.9} ${y + 16.8} ${x + 7.1} ${y + 16.5} ${x + 7.1} ${y + 16.2} L ${x + 7.1} ${y + 14.5} C ${x + 4.8} ${y + 15} ${x + 4.3} ${y + 13.4} ${x + 4.3} ${y + 13.4} C ${x + 3.9} ${y + 12.5} ${x + 3.4} ${y + 12.2} ${x + 3.4} ${y + 12.2} C ${x + 2.7} ${y + 11.7} ${x + 3.5} ${y + 11.7} ${x + 3.5} ${y + 11.7} C ${x + 4.3} ${y + 11.8} ${x + 4.7} ${y + 12.6} ${x + 4.7} ${y + 12.6} C ${x + 5.4} ${y + 13.8} ${x + 6.6} ${y + 13.5} ${x + 7.1} ${y + 13.3} C ${x + 7.2} ${y + 12.7} ${x + 7.4} ${y + 12.3} ${x + 7.7} ${y + 12.1} C ${x + 5.9} ${y + 11.9} ${x + 4} ${y + 11.2} ${x + 4} ${y + 8.1} C ${x + 4} ${y + 7.2} ${x + 4.3} ${y + 6.5} ${x + 4.8} ${y + 5.9} C ${x + 4.7} ${y + 5.7} ${x + 4.4} ${y + 4.9} ${x + 4.9} ${y + 3.8} C ${x + 4.9} ${y + 3.8} ${x + 5.6} ${y + 3.6} ${x + 7.1} ${y + 4.6} C ${x + 7.7} ${y + 4.4} ${x + 8.4} ${y + 4.3} ${x + 9} ${y + 4.3} C ${x + 9.6} ${y + 4.3} ${x + 10.3} ${y + 4.4} ${x + 10.9} ${y + 4.6} C ${x + 12.4} ${y + 3.6} ${x + 13.1} ${y + 3.8} ${x + 13.1} ${y + 3.8} C ${x + 13.6} ${y + 4.9} ${x + 13.3} ${y + 5.7} ${x + 13.2} ${y + 5.9} C ${x + 13.7} ${y + 6.5} ${x + 14} ${y + 7.2} ${x + 14} ${y + 8.1} C ${x + 14} ${y + 11.2} ${x + 12.1} ${y + 11.9} ${x + 10.3} ${y + 12.1} C ${x + 10.6} ${y + 12.4} ${x + 10.9} ${y + 13} ${x + 10.9} ${y + 13.8} L ${x + 10.9} ${y + 16.2} C ${x + 10.9} ${y + 16.5} ${x + 11.1} ${y + 16.8} ${x + 11.5} ${y + 16.7} C ${x + 14.7} ${y + 15.6} ${x + 17} ${y + 12.6} ${x + 17} ${y + 9} C ${x + 17} ${y + 4.5} ${x + 13.5} ${y + 1} ${x + 9} ${y + 1} Z" fill="${fg}"/>`,
  },
  linkedin: {
    color: '#0a66c2',
    icon: (x, y, fg) => `
      <rect x="${x}" y="${y}" width="18" height="18" rx="3.5" fill="none" stroke="${fg}" stroke-width="1.8"/>
      <text x="${x + 9}" y="${y + 13.5}" font-size="11.5" font-weight="800" text-anchor="middle" fill="${fg}">in</text>`,
  },
  email: {
    color: '#d29922',
    icon: (x, y, fg) => `
      <rect x="${x}" y="${y + 2}" width="18" height="14" rx="2.5" fill="none" stroke="${fg}" stroke-width="1.8"/>
      <path d="M ${x + 1.5} ${y + 3.5} L ${x + 9} ${y + 10} L ${x + 16.5} ${y + 3.5}" fill="none" stroke="${fg}" stroke-width="1.8" stroke-linecap="round"/>`,
  },
};

function renderLinkButton(theme, key, link, x, y, w, h, idx) {
  const meta = LINK_META[key] || { color: theme.accent, icon: () => '' };
  const accent = key === 'github' ? theme.greens[4] : meta.color;

  return `
  <a href="${esc(link.url)}" target="_blank" rel="noopener noreferrer">
    <g class="link-btn lb-${idx}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="${x}" y="${y}" width="4" height="${h}" rx="2" fill="${accent}"/>
      <rect x="${x + 14}" y="${y + 14}" width="32" height="32" rx="7" fill="${theme.surface}" stroke="${theme.border}" stroke-width="1"/>
      ${meta.icon(x + 21, y + 21, accent)}
      <text x="${x + 56}" y="${y + 27}" font-size="13" font-weight="700" fill="${theme.text}">${esc(link.label || key)}</text>
      <text x="${x + 56}" y="${y + 43}" font-size="10.5" fill="${theme.muted}" class="mono">${esc(truncate(link.handle || '', 17))}</text>
      <rect x="${x + w - 16}" y="${y + 14}" width="7" height="7" rx="1.5" fill="${theme.greens[4]}" class="btn-dot bd-${idx}"/>
    </g>
  </a>`;
}

const SHARED_CSS = `
  .link-btn {
    transform-box: fill-box;
    transform-origin: center;
    animation: btnRise 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
  }
  @keyframes btnRise {
    0%, 2% { opacity: 0; transform: translateY(8px) scale(0.95); }
    12%, 88% { opacity: 1; transform: translateY(0) scale(1); }
    96%, 100% { opacity: 0; transform: translateY(6px) scale(0.95); }
  }
  .lb-0 { animation-delay: 0.05s; }
  .lb-1 { animation-delay: 0.2s; }
  .lb-2 { animation-delay: 0.35s; }
  .lb-3 { animation-delay: 0.5s; }

  .btn-dot { animation: dotPulse 2.4s ease-in-out infinite; }
  @keyframes dotPulse {
    0%, 100% { opacity: 0.35; }
    50% { opacity: 1; }
  }
  .bd-0 { animation-delay: 0s; }
  .bd-1 { animation-delay: 0.4s; }
  .bd-2 { animation-delay: 0.8s; }
  .bd-3 { animation-delay: 1.2s; }
`;

function generateLinks(theme, data) {
  const width = 840;
  const height = 132;
  const links = data.config.links || {};
  const keys = ['instagram', 'github', 'linkedin', 'email'].filter((k) => links[k]);
  const btnW = 190;
  const gap = 12;
  const startX = 22;
  const startY = 52;

  const buttons = keys.map((k, idx) =>
    renderLinkButton(theme, k, links[k], startX + idx * (btnW + gap), startY, btnW, 60, idx)
  );

  const body = `
  ${cardHeader(theme, 'connect.links --social', 'INSTAGRAM · GITHUB · LINKEDIN · EMAIL', width)}
  ${buttons.join('\n  ')}
  `;

  return wrapSvg({
    width,
    height,
    title: 'Social Links',
    css: SHARED_CSS,
    body,
    theme,
  });
}

function generateSingleLink(theme, key, link, idx) {
  const width = 202;
  const height = 70;
  const body = renderLinkButton(theme, key, link, 5, 5, width - 10, height - 10, idx);

  return wrapSvg({
    width,
    height,
    title: `Link: ${link.label || key}`,
    css: SHARED_CSS,
    body,
    theme,
  });
}

module.exports = { generateLinks, generateSingleLink };
