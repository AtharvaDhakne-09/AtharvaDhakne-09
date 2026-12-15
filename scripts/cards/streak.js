'use strict';

const { esc, formatNumber, wrapSvg, cardHeader } = require('../lib/themes');

function generateStreak(theme, data) {
  const width = 840;
  const height = 246;
  const cal = data.calendar || { days: [], totalContributions: 0, longestStreak: 0, longestStart: -1, longestEnd: -1, currentStreak: 0 };
  const days = cal.days || [];

  // 52 weeks x 7 days
  const weeks = 52;
  const cell = 12;
  const gap = 3;
  const pitch = cell + gap; // 52 * 15 - 3 = 777px
  const gridX = 32;
  const gridY = 66;

  const totalCells = weeks * 7;
  const paddedDays = days.slice(-totalCells);
  const padOffset = Math.max(0, totalCells - paddedDays.length);

  const squares = [];
  const streakDelays = new Set();

  const streakLen = Math.max(1, cal.longestEnd - cal.longestStart + 1);

  for (let idx = 0; idx < totalCells; idx++) {
    const col = Math.floor(idx / 7);
    const row = idx % 7;
    const x = gridX + col * pitch;
    const y = gridY + row * pitch;

    const dataIdx = idx - padOffset;
    const day = dataIdx >= 0 ? paddedDays[dataIdx] : { level: 0, count: 0 };
    const isStreakDay =
      dataIdx >= 0 &&
      cal.longestStart >= 0 &&
      dataIdx >= cal.longestStart &&
      dataIdx <= cal.longestEnd;

    if (isStreakDay) {
      const pos = dataIdx - cal.longestStart;
      // Quantize into 24 animation delay buckets so longest streak lights up smoothly day by day
      const bucket = Math.min(23, Math.floor((pos / streakLen) * 24));
      streakDelays.add(bucket);
      const baseFill = theme.greens[Math.max(1, day.level || 2)];
      squares.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${baseFill}" class="streak-day sd-${bucket}"/>`
      );
    } else {
      const fill = theme.greens[day.level ?? 0];
      squares.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}" opacity="0.82"/>`
      );
    }
  }

  const delayRules = [...streakDelays]
    .sort((a, b) => a - b)
    .map((b) => `.sd-${b} { animation-delay: ${(b * 0.12).toFixed(2)}s; }`)
    .join('\n    ');

  const streakRangeLabel =
    cal.longestStart >= 0 && cal.longestEnd >= 0 && paddedDays[cal.longestStart] && paddedDays[cal.longestEnd]
      ? `${paddedDays[cal.longestStart].date} -> ${paddedDays[cal.longestEnd].date}`
      : (data.config.fallbackStreak?.longestStreakRange || 'Past 12 months');

  const css = `
    .streak-day {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakIgnite 13s ease-in-out infinite;
    }
    @keyframes streakIgnite {
      0%, 8% {
        fill: ${theme.greens[1]};
        opacity: 0.65;
        transform: scale(0.92);
      }
      18% {
        fill: ${theme.greens[4]};
        opacity: 1;
        transform: scale(1.22);
      }
      25%, 88% {
        fill: ${theme.greens[4]};
        opacity: 1;
        transform: scale(1);
      }
      96%, 100% {
        fill: ${theme.greens[1]};
        opacity: 0.65;
        transform: scale(0.92);
      }
    }
    ${delayRules}
  `;

  const body = `
  ${cardHeader(theme, 'contributions.calendar --highlight-streak', `${formatNumber(cal.totalContributions)} CONTRIBUTIONS`, width)}
  <rect x="20" y="52" width="800" height="128" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  ${squares.join('\n  ')}

  <!-- Streak Summary Pills -->
  <rect x="20" y="190" width="256" height="40" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <text x="34" y="207" font-size="10" font-weight="600" fill="${theme.muted}" class="mono">YEAR CONTRIBUTIONS</text>
  <text x="34" y="223" font-size="14" font-weight="800" fill="${theme.text}" class="mono">${esc(formatNumber(cal.totalContributions))}</text>

  <rect x="292" y="190" width="256" height="40" rx="8" fill="${theme.cardBg}" stroke="${theme.greens[4]}" stroke-opacity="0.7" stroke-width="1"/>
  <text x="306" y="207" font-size="10" font-weight="600" fill="${theme.accent}" class="mono">LONGEST STREAK</text>
  <text x="306" y="223" font-size="14" font-weight="800" fill="${theme.text}" class="mono">${esc(String(cal.longestStreak))} days</text>
  <text x="536" y="222" font-size="10" text-anchor="end" fill="${theme.muted}" class="mono">${esc(streakRangeLabel)}</text>

  <rect x="564" y="190" width="256" height="40" rx="8" fill="${theme.cardBg}" stroke="${theme.border}" stroke-width="1"/>
  <text x="578" y="207" font-size="10" font-weight="600" fill="${theme.muted}" class="mono">CURRENT STREAK</text>
  <text x="578" y="223" font-size="14" font-weight="800" fill="${theme.text}" class="mono">${esc(String(cal.currentStreak))} days</text>
  `;

  return wrapSvg({
    width,
    height,
    title: 'Contribution Streak Calendar',
    css,
    body,
    theme,
  });
}

module.exports = { generateStreak };
