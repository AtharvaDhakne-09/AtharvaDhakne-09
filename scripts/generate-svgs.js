'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { THEMES } = require('./lib/themes');
const { getAvatar40x40Grid } = require('./lib/png-avatar');
const { fetchGitHubData, buildFallbackCalendar } = require('./lib/github-api');

const { generateHeader } = require('./cards/header');
const { generateAbout } = require('./cards/about');
const { generateStack } = require('./cards/stack');
const { generateStats } = require('./cards/stats');
const { generateLanguages } = require('./cards/languages');
const { generateStreak } = require('./cards/streak');
const { generateProjects, generateSingleProject } = require('./cards/projects');
const { generateLinks, generateSingleLink } = require('./cards/links');
const { generateFooter } = require('./cards/footer');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'profile.config.json');
const OUT_DIR = path.join(ROOT_DIR, 'assets', 'svgs');

async function main() {
  const offline = process.argv.includes('--offline');
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));

  let ghData;
  if (offline) {
    ghData = {
      stats: { ...config.fallbackStats },
      languages: [...config.fallbackLanguages],
      calendar: buildFallbackCalendar(config.username, config.fallbackStreak),
      projects: [...config.projects],
      avatarBuffer: null,
      source: 'offline-config',
    };
  } else {
    ghData = await fetchGitHubData(config);
  }

  const avatarFullPath = config.avatarPath ? path.resolve(ROOT_DIR, config.avatarPath) : null;
  const { grid: avatarGrid, source: avatarSource } = getAvatar40x40Grid(avatarFullPath, ghData.avatarBuffer);

  const data = {
    config,
    stats: ghData.stats,
    languages: ghData.languages,
    calendar: ghData.calendar,
    projects: ghData.projects,
    avatarGrid,
  };

  fs.mkdirSync(OUT_DIR, { recursive: true });

  const written = [];
  const writeSvg = (filename, content) => {
    const outPath = path.join(OUT_DIR, filename);
    fs.writeFileSync(outPath, content, 'utf8');
    written.push(filename);
  };

  for (const themeName of ['dark', 'light']) {
    const theme = THEMES[themeName];

    writeSvg(`header-${themeName}.svg`, generateHeader(theme, data));
    writeSvg(`about-${themeName}.svg`, generateAbout(theme, data));
    writeSvg(`stack-${themeName}.svg`, generateStack(theme, data));
    writeSvg(`stats-${themeName}.svg`, generateStats(theme, data));
    writeSvg(`languages-${themeName}.svg`, generateLanguages(theme, data));
    writeSvg(`streak-${themeName}.svg`, generateStreak(theme, data));
    writeSvg(`projects-${themeName}.svg`, generateProjects(theme, data));
    writeSvg(`links-${themeName}.svg`, generateLinks(theme, data));
    writeSvg(`footer-${themeName}.svg`, generateFooter(theme, data));

    // Individual clickable cards for README <a href="..."><picture>...</picture></a>
    (data.projects || []).slice(0, 4).forEach((proj, idx) => {
      writeSvg(`project-${idx + 1}-${themeName}.svg`, generateSingleProject(theme, proj, idx));
    });

    const links = config.links || {};
    ['instagram', 'github', 'linkedin', 'email'].forEach((key, idx) => {
      if (links[key]) {
        writeSvg(`link-${key}-${themeName}.svg`, generateSingleLink(theme, key, links[key], idx));
      }
    });
  }

  console.log(`Generated ${written.length} SVG files in ${path.relative(ROOT_DIR, OUT_DIR)}`);
  console.log(`Data source: ${ghData.source} | Avatar source: ${avatarSource}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
