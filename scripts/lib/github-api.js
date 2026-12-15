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

function normalizeLanguagePercentages(langBytes) {
  const entries = Object.entries(langBytes)
    .filter(([, bytes]) => bytes > 0)
    .sort((a, b) => b[1] - a[1]);

  if (!entries.length) return null;

  const totalBytes = entries.reduce((s, [, b]) => s + b, 0);
  const top = entries.slice(0, 4);
  const restBytes = entries.slice(4).reduce((s, [, b]) => s + b, 0);
  if (restBytes > 0) top.push(['Other', restBytes]);

  // Largest-remainder rounding so percentages sum strictly to 100
  const raw = top.map(([name, bytes]) => {
    const exact = (bytes / totalBytes) * 100;
    return { name, floor: Math.floor(exact), rem: exact - Math.floor(exact) };
  });

  let remaining = 100 - raw.reduce((s, r) => s + r.floor, 0);
  const byRem = [...raw].sort((a, b) => b.rem - a.rem);
  for (let i = 0; i < remaining; i++) {
    byRem[i % byRem.length].floor += 1;
  }

  return raw
    .filter((r) => r.floor > 0)
    .map((r) => ({
      name: r.name,
      percent: r.floor,
      color: LANG_COLORS[r.name] || '#8b949e',
    }));
}

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'profile-readme-svg-generator',
      Accept: 'application/vnd.github+json',
      ...headers,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json();
}

async function fetchGitHubData(config) {
  const username = config.username;
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
  const headers = token ? { Authorization: `Bearer ${token}` } : {};

  let stats = { ...config.fallbackStats };
  let languages = [...config.fallbackLanguages];
  let calendar = buildFallbackCalendar(username, config.fallbackStreak);
  let projects = [...config.projects];
  let avatarBuffer = null;
  let source = 'fallback-config';

  if (!username) {
    return { stats, languages, calendar, projects, avatarBuffer, source };
  }

  // Try fetching avatar PNG (no token required)
  try {
    const avatarRes = await fetch(`https://github.com/${encodeURIComponent(username)}.png?size=80`, {
      headers: { 'User-Agent': 'profile-readme-svg-generator' },
      signal: AbortSignal.timeout(8000),
    });
    if (avatarRes.ok && (avatarRes.headers.get('content-type') || '').includes('png')) {
      avatarBuffer = Buffer.from(await avatarRes.arrayBuffer());
    }
  } catch (err) {
    console.warn(`[github] Avatar fetch skipped: ${err.message}`);
  }

  // Try GraphQL first if GITHUB_TOKEN is available (gives exact commits, PRs, issues, stars, repos, full year calendar)
  if (token) {
    try {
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
                languages(first: 8, orderBy: {field: SIZE, direction: DESC}) {
                  edges { size node { name color } }
                }
              }
            }
            pullRequests { totalCount }
            issues { totalCount }
            contributionsCollection {
              totalCommitContributions
              restrictedContributionsCount
              contributionCalendar {
                totalContributions
                weeks {
                  contributionDays {
                    date
                    contributionCount
                    contributionLevel
                  }
                }
              }
            }
          }
        }`;

      const gqlRes = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
          'User-Agent': 'profile-readme-svg-generator',
        },
        body: JSON.stringify({ query, variables: { login: username } }),
        signal: AbortSignal.timeout(10000),
      });

      if (gqlRes.ok) {
        const gqlJson = await gqlRes.json();
        const user = gqlJson?.data?.user;
        if (user) {
          const repos = user.repositories?.nodes || [];
          const stars = repos.reduce((s, r) => s + (r.stargazerCount || 0), 0);
          const cc = user.contributionsCollection;

          stats = {
            commits: (cc?.totalCommitContributions || 0) + (cc?.restrictedContributionsCount || 0),
            prs: user.pullRequests?.totalCount || 0,
            issues: user.issues?.totalCount || 0,
            stars,
            repos: user.repositories?.totalCount || repos.length,
          };

          const langTotals = {};
          for (const repo of repos) {
            for (const edge of repo.languages?.edges || []) {
              const name = edge.node?.name;
              if (name) {
                if (edge.node.color) LANG_COLORS[name] = edge.node.color;
                langTotals[name] = (langTotals[name] || 0) + (edge.size || 0);
              }
            }
          }
          const normalized = normalizeLanguagePercentages(langTotals);
          if (normalized) languages = normalized;

          const levelMap = {
            NONE: 0,
            FIRST_QUARTILE: 1,
            SECOND_QUARTILE: 2,
            THIRD_QUARTILE: 3,
            FOURTH_QUARTILE: 4,
          };
          const days = [];
          for (const week of cc?.contributionCalendar?.weeks || []) {
            for (const d of week.contributionDays || []) {
              days.push({
                date: d.date,
                count: d.contributionCount,
                level: levelMap[d.contributionLevel] ?? 0,
              });
            }
          }
          if (days.length > 0) {
            const trimmed = days.slice(-364);
            const streakInfo = computeStreaks(trimmed);
            calendar = {
              days: trimmed,
              totalContributions: cc.contributionCalendar.totalContributions,
              longestStreak: streakInfo.longest,
              longestStart: streakInfo.longestStart,
              longestEnd: streakInfo.longestEnd,
              currentStreak: streakInfo.currentStreak,
            };
          }

          if (repos.length >= 4 && config.useLiveTopRepos) {
            projects = repos.slice(0, 4).map((r) => ({
              name: r.name,
              description: r.description || 'Repository on GitHub',
              language: r.primaryLanguage?.name || 'Code',
              languageColor: r.primaryLanguage?.color || '#8b949e',
              stars: r.stargazerCount || 0,
              forks: r.forkCount || 0,
              url: r.url,
            }));
          }

          source = 'github-graphql';
          return { stats, languages, calendar, projects, avatarBuffer, source };
        }
      }
    } catch (err) {
      console.warn(`[github] GraphQL fetch failed, trying REST fallback: ${err.message}`);
    }
  }

  // Public REST fallback (works without token if user exists & network is online)
  try {
    const userJson = await fetchJson(`https://api.github.com/users/${encodeURIComponent(username)}`, headers);
    const reposJson = await fetchJson(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?per_page=100&type=owner&sort=updated`,
      headers
    );
    if (Array.isArray(reposJson)) {
      const nonForks = reposJson.filter((r) => !r.fork);
      const stars = nonForks.reduce((s, r) => s + (r.stargazers_count || 0), 0);
      stats.repos = userJson.public_repos ?? nonForks.length;
      stats.stars = stars;

      const langCounts = {};
      for (const r of nonForks) {
        if (r.language) {
          langCounts[r.language] = (langCounts[r.language] || 0) + Math.max(1, r.size || 1);
        }
      }
      const normalized = normalizeLanguagePercentages(langCounts);
      if (normalized) languages = normalized;

      if (nonForks.length >= 4 && config.useLiveTopRepos) {
        const topByStars = [...nonForks].sort((a, b) => (b.stargazers_count || 0) - (a.stargazers_count || 0));
        projects = topByStars.slice(0, 4).map((r) => ({
          name: r.name,
          description: r.description || 'Repository on GitHub',
          language: r.language || 'Code',
          languageColor: LANG_COLORS[r.language] || '#8b949e',
          stars: r.stargazers_count || 0,
          forks: r.forks_count || 0,
          url: r.html_url,
        }));
      }

      source = 'github-rest';
    }
  } catch (err) {
    console.warn(`[github] REST fetch skipped (${err.message}); using profile.config.json fallback data.`);
  }

  return { stats, languages, calendar, projects, avatarBuffer, source };
}

module.exports = {
  fetchGitHubData,
  buildFallbackCalendar,
  computeStreaks,
  LANG_COLORS,
};
