'use strict';

const { mulberry32, hashString } = require('./themes');

const LANG_COLORS = {
  TypeScript: '#3178c6',
  JavaScript: '#f1e05a',
  Python: '#3572a5',
  Go: '#00add8',
  Rust: '#dea584',
  Java: '#b07219',
  'C++': '#f34b7d',
  C: '#555555',
  'C#': '#178600',
  HTML: '#e34c26',
  CSS: '#563d7c',
  Shell: '#89e051',
  Dockerfile: '#384d54',
  Ruby: '#701516',
  Kotlin: '#a97bff',
  Swift: '#f05138',
  Dart: '#00b4ab',
  Other: '#8b949e',
};

function computeStreaks(days) {
  let longest = 0;
  let longestStart = -1;
  let longestEnd = -1;
  let cur = 0;
  let curStart = -1;

  for (let i = 0; i < days.length; i++) {
    if (days[i].count > 0) {
      if (cur === 0) curStart = i;
      cur++;
      if (cur >= longest) {
        longest = cur;
        longestStart = curStart;
        longestEnd = i;
      }
    } else {
      cur = 0;
    }
  }

  let currentStreak = 0;
  for (let i = days.length - 1; i >= 0; i--) {
    if (days[i].count > 0) {
      currentStreak++;
    } else if (i === days.length - 1) {
      // Allow today to have 0 contributions so far without breaking yesterday's streak
      continue;
    } else {
      break;
    }
  }

  return {
    longest,
    longestStart,
    longestEnd,
    currentStreak,
  };
}

function buildFallbackCalendar(username, fallbackStreak) {
  const rng = mulberry32(hashString(username || 'atharvadhakne'));
  const totalDays = 52 * 7; // 364 days
  const days = [];
  const now = new Date();
  const targetLongest = Math.min(80, Math.max(7, fallbackStreak?.longestStreak || 42));
  const streakStartIdx = 220;
  const streakEndIdx = streakStartIdx + targetLongest - 1;

  for (let i = 0; i < totalDays; i++) {
    const d = new Date(now.getTime() - (totalDays - 1 - i) * 86400000);
    const iso = d.toISOString().slice(0, 10);
    let count = 0;
    let level = 0;

    if (i >= streakStartIdx && i <= streakEndIdx) {
      level = 2 + Math.floor(rng() * 3); // 2..4
      count = level * 3 + Math.floor(rng() * 4);
    } else if (i >= totalDays - (fallbackStreak?.currentStreak || 10)) {
      level = 1 + Math.floor(rng() * 4);
      count = level * 2 + 1;
    } else {
      const r = rng();
      if (r > 0.72) { level = 4; count = 10 + Math.floor(rng() * 6); }
      else if (r > 0.56) { level = 3; count = 6 + Math.floor(rng() * 4); }
      else if (r > 0.40) { level = 2; count = 3 + Math.floor(rng() * 3); }
      else if (r > 0.25) { level = 1; count = 1 + Math.floor(rng() * 2); }
      // Break long accidental streaks outside the target streak
      if (i > 0 && i % 19 === 0 && (i < streakStartIdx || i > streakEndIdx) && i < totalDays - 20) {
        level = 0;
        count = 0;
      }
    }

    days.push({ date: iso, count, level });
  }

  const totalContributions =
    fallbackStreak?.totalContributions || days.reduce((s, d) => s + d.count, 0);
  const streakInfo = computeStreaks(days);

  return {
    days,
    totalContributions,
    longestStreak: streakInfo.longest,
    longestStart: streakInfo.longestStart,
    longestEnd: streakInfo.longestEnd,
    currentStreak: streakInfo.currentStreak,
  };
}

const LEVEL_MAP = {
  NONE: 0,
  FIRST_QUARTILE: 1,
  SECOND_QUARTILE: 2,
  THIRD_QUARTILE: 3,
  FOURTH_QUARTILE: 4,
};

function levelFromCount(count) {
  if (!count || count <= 0) return 0;
  if (count <= 3) return 1;
  if (count <= 6) return 2;
  if (count <= 9) return 3;
  return 4;
}

// Build the calendar object (days, totals, streaks) from a live GraphQL
// contributionsCollection response. Returns null if no day data is present.
function buildCalendarFromGraphQL(contributionsCollection) {
  const cal = contributionsCollection?.contributionCalendar;
  if (!cal) return null;

  const days = [];
  for (const week of cal.weeks || []) {
    for (const d of week.contributionDays || []) {
      days.push({
        date: d.date,
        count: d.contributionCount || 0,
        // Prefer GitHub's own intensity level (matches the profile graph);
        // fall back to count quartiles when the level is absent.
        level: LEVEL_MAP[d.contributionLevel] ?? levelFromCount(d.contributionCount || 0),
      });
    }
  }
  if (!days.length) return null;

  const trimmed = days.slice(-364); // 52 weeks shown on the card
  const streakInfo = computeStreaks(trimmed);
  return {
    days: trimmed,
    totalContributions:
      cal.totalContributions ?? trimmed.reduce((sum, d) => sum + d.count, 0),
    longestStreak: streakInfo.longest,
    longestStart: streakInfo.longestStart,
    longestEnd: streakInfo.longestEnd,
    currentStreak: streakInfo.currentStreak,
  };
}

async function fetchGitHubData(config) {
  const username = config.username;
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

  if (!token) {
    throw new Error(
      '[github] GITHUB_TOKEN is not set. The contributions calendar uses live GitHub ' +
        'GraphQL data and requires an auth token. Set GITHUB_TOKEN locally, or ' +
        'secrets.GITHUB_TOKEN in GitHub Actions. (Use `node scripts/generate-svgs.js ' +
        '--offline` only for a synthetic preview.)'
    );
  }
  if (!username) {
    throw new Error('[github] profile.config.json is missing "username"; cannot query the GraphQL contributions calendar.');
  }

  const headers = { Authorization: `Bearer ${token}` };
  let avatarBuffer = null;
  let projects = [...(config.projects || [])];

  // Avatar is best-effort only; a failure never blocks the calendar.
  // GitHub serves the .png endpoint as JPEG, so keep the raw bytes and let
  // png-avatar.js decode PNG or JPEG (size=460 for a detailed 40x40 grid).
  try {
    const avatarRes = await fetch(`https://github.com/${encodeURIComponent(username)}.png?size=460`, {
      headers: { 'User-Agent': 'profile-readme-svg-generator', Accept: 'image/png,image/jpeg,*/*' },
      signal: AbortSignal.timeout(8000),
    });
    if (avatarRes.ok) {
      avatarBuffer = Buffer.from(await avatarRes.arrayBuffer());
    }
  } catch (err) {
    console.warn(`[github] Avatar fetch skipped: ${err.message}`);
  }

  const query = `
    query($login: String!) {
      user(login: $login) {
        repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
          totalCount
          nodes {
            name
            description
            url
            stargazerCount
            forkCount
            primaryLanguage { name color }
          }
        }
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                color
                contributionLevel
              }
            }
          }
        }
      }
    }`;

  let gqlRes;
  try {
    gqlRes = await fetch('https://api.github.com/graphql', {
      method: 'POST',
      headers: {
        ...headers,
        'Content-Type': 'application/json',
        'User-Agent': 'profile-readme-svg-generator',
      },
      body: JSON.stringify({ query, variables: { login: username } }),
      signal: AbortSignal.timeout(10000),
    });
  } catch (err) {
    throw new Error(`[github] GraphQL request to api.github.com failed (${err.message}). No contributions calendar was generated.`);
  }
  if (!gqlRes.ok) {
    throw new Error(
      `[github] GraphQL request failed with HTTP ${gqlRes.status}. Check that GITHUB_TOKEN is valid and has access to read contributions for ${username}; no calendar was generated.`
    );
  }

  const gqlJson = await gqlRes.json();
  if (gqlJson.errors?.length) {
    throw new Error(`[github] GraphQL errors: ${gqlJson.errors.map((e) => e.message).join('; ')}`);
  }
  const user = gqlJson?.data?.user;
  if (!user) {
    throw new Error(`[github] GraphQL returned no user for login "${username}".`);
  }

  const calendar = buildCalendarFromGraphQL(user.contributionsCollection);
  if (!calendar) {
    throw new Error('[github] GraphQL response contained no contributionCalendar day data; no calendar was generated.');
  }

  if (config.useLiveTopRepos) {
    const repos = user.repositories?.nodes || [];
    if (repos.length > 0) {
      projects = repos.map((r) => ({
        name: r.name,
        description: r.description || 'Repository on GitHub',
        language: r.primaryLanguage?.name || 'Code',
        languageColor: r.primaryLanguage?.color || '#8b949e',
        stars: r.stargazerCount || 0,
        forks: r.forkCount || 0,
        url: r.url,
      }));
    }
  }

  return { calendar, projects, avatarBuffer, source: 'github-graphql' };
}

module.exports = {
  fetchGitHubData,
  buildFallbackCalendar,
  buildCalendarFromGraphQL,
  computeStreaks,
  LANG_COLORS,
};
