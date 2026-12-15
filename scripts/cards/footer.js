'use strict';

const { esc, wrapSvg } = require('../lib/themes');

function generateFooter(theme, data) {
  const width = 840;
  const height = 138;
  const segments = 24;
  const sq = 14;
  const gap = 4;
  const barX = 36;
  const barY = 58;

  const progressSquares = Array.from({ length: segments }, (_, i) => {
    const x = barX + i * (sq + gap);
    const shade = theme.greens[Math.min(4, 1 + Math.floor((i / (segments - 1)) * 3.2))];
    return (
      `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${theme.emptyCell}" opacity="0.5"/>` +
      `<rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="3" fill="${shade}" class="prog-sq psq-${i}"/>`
    );
  }).join('\n  ');

  const sqDelayRules = Array.from({ length: segments }, (_, i) => {
    const delay = (0.7 + i * 0.09).toFixed(2);
    return `.psq-${i} { animation-delay: ${delay}s; }`;
  }).join('\n    ');

  const css = `
    .cmd-line {
      animation: cmdAppear 11s ease-out infinite;
    }
    @keyframes cmdAppear {
      0% { opacity: 0; }
      6%, 90% { opacity: 1; }
      97%, 100% { opacity: 0; }
    }

    .prog-sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqLoad 11s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes sqLoad {
      0%, 8% { opacity: 0; transform: scale(0.3); }
      14% { opacity: 1; transform: scale(1.15); }
      18%, 88% { opacity: 1; transform: scale(1); }
      96%, 100% { opacity: 0; transform: scale(0.3); }
    }
    ${sqDelayRules}

    .done-msg {
      animation: doneReveal 11s ease-out infinite;
    }
    @keyframes doneReveal {
      0%, 33% { opacity: 0; transform: translateY(4px); }
      40%, 88% { opacity: 1; transform: translateY(0); }
      96%, 100% { opacity: 0; transform: translateY(4px); }
    }

    .term-cursor {
      animation: blink 1s steps(2, start) infinite;
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
  `;

  const barRightX = barX + segments * (sq + gap) + 12;
  const userHost = `${(data.config.username || 'dev').toLowerCase()}@github`;

  const body = `
  <rect x="18" y="16" width="${width - 36}" height="${height - 32}" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <!-- Command line -->
  <g class="cmd-line">
    <text x="36" y="42" font-size="13" font-weight="700" fill="${theme.accent}" class="mono">${esc(userHost)}</text>
    <text x="${36 + userHost.length * 8 + 4}" y="42" font-size="13" fill="${theme.muted}" class="mono">:~$ </text>
    <text x="${36 + userHost.length * 8 + 34}" y="42" font-size="13" font-weight="600" fill="${theme.text}" class="mono">git push origin main</text>
  </g>

  <!-- Square Progress Bar -->
  ${progressSquares}
  <text x="${barRightX}" y="${barY + 12}" font-size="12" font-weight="700" fill="${theme.muted}" class="mono done-msg">100% · main -> main</text>

  <!-- Result status -->
  <g class="done-msg">
    <rect x="36" y="88" width="12" height="12" rx="3" fill="${theme.greens[4]}"/>
    <path d="M 39 94 L 41.2 96.2 L 45.2 91.8" fill="none" stroke="${theme.bg}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    <text x="56" y="98" font-size="13.5" font-weight="700" fill="${theme.accent}" class="mono">Everything up-to-date</text>
    <rect x="236" y="87" width="8" height="13" rx="1.5" fill="${theme.text}" class="term-cursor"/>
  </g>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Footer - git push origin main',
    css,
    body,
    theme,
  });
}

module.exports = { generateFooter };
