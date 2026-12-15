'use strict';

const { esc, truncate, mulberry32, hashString, wrapSvg } = require('../lib/themes');
const { textToMatrix } = require('../lib/pixel-font');

function splitDisplayName(name) {
  const clean = String(name || 'DEVELOPER').trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2 && clean.length > 9) {
    const mid = Math.ceil(parts.length / 2);
    return [parts.slice(0, mid).join(' '), parts.slice(mid).join(' ')];
  }
  return [clean];
}

function generateHeader(theme, data) {
  const width = 840;
  const height = 260;
  const { config, avatarGrid } = data;
  const rng = mulberry32(hashString((config.displayName || '') + theme.name));

  // 1. 40x40 Avatar grid on the left
  const avX = 24;
  const avY = 30;
  const avCell = 4;
  const avPitch = 5; // 40 * 5 - 1 = 199px

  const avatarRects = [];
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const level = avatarGrid[r]?.[c] ?? 0;
      const x = avX + c * avPitch;
      const y = avY + r * avPitch;
      const wave = (r + c) % 10;
      avatarRects.push(
        `<rect x="${x}" y="${y}" width="${avCell}" height="${avCell}" rx="1" fill="${(theme.avatarRamp || theme.greens)[level]}" class="av av-w${wave}"/>`
      );
    }
  }

  // 2. Name matrix on the right: starts as random contribution graph, then lights up to spell name
  const nameLines = splitDisplayName(config.displayName);
  const { cols, rows, grid } = textToMatrix(nameLines, 43, nameLines.length > 1 ? 18 : 11);

  const areaX = 248;
  const areaY = 26;
  const areaW = 566;
  const areaH = 156;
  const pitchX = Math.floor(areaW / cols);
  const pitchY = Math.floor(areaH / rows);
  const pitch = Math.max(6, Math.min(13, Math.min(pitchX, pitchY)));
  const cell = Math.max(4, pitch - 2);
  const matrixW = cols * pitch - 2;
  const matrixH = rows * pitch - 2;
  const startX = areaX + Math.floor((areaW - matrixW) / 2);
  const startY = areaY + Math.floor((areaH - matrixH) / 2);

  const nameRects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isLetter = grid[r][c];
      // Random starting contribution level (biased toward active green squares)
      const randRoll = rng();
      const startLevel = randRoll < 0.22 ? 0 : randRoll < 0.52 ? 1 : randRoll < 0.80 ? 2 : 3;
      const delayGroup = Math.min(11, Math.floor((c / cols) * 12));
      const x = startX + c * pitch;
      const y = startY + r * pitch;
      const cls = isLetter ? `nm-on-${startLevel} nd-${delayGroup}` : `nm-off-${startLevel} nd-${delayGroup}`;
      nameRects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="1.5" class="nm ${cls}"/>`);
    }
  }

  const delayRules = Array.from({ length: 12 }, (_, i) => {
    const delay = (i * 0.08).toFixed(2);
    return `.nd-${i} { animation-delay: ${delay}s; }`;
  }).join('\n    ');

  const waveRules = Array.from({ length: 10 }, (_, i) => {
    const delay = (i * 0.09).toFixed(2);
    return `.av-w${i} { animation-delay: ${delay}s; }`;
  }).join('\n    ');

  const css = `
    .av {
      transform-box: fill-box;
      transform-origin: center;
      animation: avReveal 12s ease-in-out infinite;
    }
    @keyframes avReveal {
      0% { opacity: 0.15; transform: scale(0.4); }
      10% { opacity: 1; transform: scale(1); }
      90% { opacity: 1; transform: scale(1); }
      100% { opacity: 0.15; transform: scale(0.4); }
    }
    ${waveRules}

    .nm {
      transform-box: fill-box;
      transform-origin: center;
    }
    ${[0, 1, 2, 3]
      .map(
        (lvl) => `
    .nm-on-${lvl} {
      fill: ${theme.greens[lvl]};
      animation: spellOn${lvl} 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
    }
    @keyframes spellOn${lvl} {
      0%, 10% { fill: ${theme.greens[lvl]}; transform: scale(0.95); }
      22% { fill: ${theme.greens[4]}; transform: scale(1.14); }
      28%, 88% { fill: ${theme.greens[4]}; transform: scale(1); }
      96%, 100% { fill: ${theme.greens[lvl]}; transform: scale(0.95); }
    }
    .nm-off-${lvl} {
      fill: ${theme.greens[lvl]};
      animation: spellOff${lvl} 12s ease-in-out infinite;
    }
    @keyframes spellOff${lvl} {
      0%, 10% { fill: ${theme.greens[lvl]}; opacity: 0.95; }
      24%, 88% { fill: ${theme.emptyCell}; opacity: 0.45; }
      96%, 100% { fill: ${theme.greens[lvl]}; opacity: 0.95; }
    }`
      )
      .join('')}
    ${delayRules}

    .cursor-blink {
      animation: blink 1.1s steps(2, start) infinite;
    }
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0; }
    }
  `;

  // Quote starts after the monospace handle + a fixed gap so the two never
  // touch (standard mono advance = 0.6em; Consolas is ~0.54em, so this is safe).
  // Tagline is truncated to whatever fits before the card's inner right edge.
  const subtitle = (() => {
    const handle = config.handle || '@' + (config.username || '');
    const usernameX = 274;
    const GAP = 14;
    const quoteX = Math.round(usernameX + handle.length * 13 * 0.6 + GAP);
    const cardRightInner = width - 20; // borderless: keep clear of the right edge
    const maxQuoteChars = Math.max(10, Math.floor((cardRightInner - quoteX) / (12.5 * 0.55)));
    // Second borderless line: mono subtitle + accent dot + location.
    const subText = config.subtitle || '';
    const location = config.location || '';
    const subCharW = 12 * 0.6; // 12px monospace advance (conservative)
    const locTextW = location.length * 11 * 0.6;
    const locGap = location ? 20 : 0;
    const maxSubChars = Math.max(
      10,
      Math.floor((cardRightInner - usernameX - locGap - locTextW - 14) / subCharW)
    );
    const subShown =
      subText.length > maxSubChars ? subText.slice(0, Math.max(0, maxSubChars - 3)) + '...' : subText;
    const locX = Math.round(usernameX + subShown.length * subCharW + locGap);
    return { handle, usernameX, quoteX, maxQuoteChars, subText, location, locX, maxSubChars };
  })();

  const body = `
  <!-- 40x40 Avatar Photo Grid (borderless) -->
  <g class="avatar-grid">
    ${avatarRects.join('\n    ')}
  </g>
  <text x="123" y="249" font-size="10" text-anchor="middle" fill="${theme.muted}" class="mono">40×40 PIXEL MATRIX</text>

  <!-- Name Contribution Matrix (borderless) -->
  <g class="name-matrix">
    ${nameRects.join('\n    ')}
  </g>

  <!-- Profile Subtitle & Status (borderless monospace lines) -->
  <rect x="256" y="204" width="10" height="10" rx="2" fill="${theme.greens[4]}" class="cursor-blink"/>
  <text x="${subtitle.usernameX}" y="214" font-size="13" font-weight="700" fill="${theme.accent}" class="mono">${esc(subtitle.handle)}</text>
  <text x="${subtitle.quoteX}" y="214" font-size="12.5" fill="${theme.muted}">${esc(truncate(config.tagline, subtitle.maxQuoteChars))}</text>
  <text x="${subtitle.usernameX}" y="238" font-size="12" fill="${theme.muted}" class="mono">${esc(truncate(subtitle.subText, subtitle.maxSubChars))}</text>
  ${subtitle.location ? `<rect x="${subtitle.locX}" y="228" width="7" height="7" rx="1.5" fill="${theme.accent}"/><text x="${subtitle.locX + 13}" y="236" font-size="11" fill="${theme.muted}" class="mono">${esc(subtitle.location)}</text>` : ''}
  `;

  return wrapSvg({
    width,
    height,
    title: `${config.displayName} - Profile Header`,
    css,
    body,
    theme,
  });
}

module.exports = { generateHeader };
